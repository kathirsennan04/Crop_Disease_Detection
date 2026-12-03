import os
import sys
import json
import argparse
from pathlib import Path
from typing import Optional

import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader
from torchvision import datasets, transforms

from config import (
    BASE_DIR,
    WEIGHTS_PATH,
    CLASS_LABELS_PATH,
    IMAGE_SIZE,
    NORM_MEAN,
    NORM_STD,
)
from model import build_model

def get_data_transforms():
    train_transforms = transforms.Compose([
        transforms.RandomResizedCrop(IMAGE_SIZE),
        transforms.RandomHorizontalFlip(),
        transforms.ColorJitter(brightness=0.2, contrast=0.2),
        transforms.ToTensor(),
        transforms.Normalize(mean=NORM_MEAN, std=NORM_STD),
    ])

    val_transforms = transforms.Compose([
        transforms.Resize(256),
        transforms.CenterCrop(IMAGE_SIZE),
        transforms.ToTensor(),
        transforms.Normalize(mean=NORM_MEAN, std=NORM_STD),
    ])

    return train_transforms, val_transforms

def load_warm_start_weights(model: nn.Module, checkpoint_path: Path, target_class_names: list) -> bool:
    """
    Safely transfers feature extractor and compatible classification head weights
    from an existing checkpoint (e.g., 8-class backup) into the 10-class model,
    mapping classification head weights by exact class names to prevent index misalignment.
    """
    if not checkpoint_path.exists():
        print(f"[INFO] No warm-start checkpoint found at {checkpoint_path}. Training from ImageNet pretrained backbone.")
        return False

    print(f"\n[WARM-START] Loading plant disease feature weights from: {checkpoint_path}")
    source_sd = torch.load(checkpoint_path, map_location="cpu")
    target_sd = model.state_dict()

    # Locate source class labels to correctly map classification head classes
    source_labels = None
    possible_label_paths = [
        BASE_DIR.parent / "backup_8class_model_and_dataset" / "class_labels.json",
        checkpoint_path.parent / "class_labels.json",
        CLASS_LABELS_PATH,
    ]
    for p in possible_label_paths:
        if p.exists():
            try:
                with open(p, "r", encoding="utf-8") as f:
                    candidate = json.load(f)
                    if isinstance(candidate, list) and len(candidate) == 8:
                        source_labels = candidate
                        break
            except Exception:
                pass

    transferred = 0
    for k, v in source_sd.items():
        if k in target_sd:
            if v.shape == target_sd[k].shape:
                target_sd[k] = v
                transferred += 1
            elif "classifier.3.1.weight" in k and source_labels:
                aligned = 0
                for c_name in source_labels:
                    if c_name in target_class_names:
                        old_idx = source_labels.index(c_name)
                        new_idx = target_class_names.index(c_name)
                        target_sd[k][new_idx] = v[old_idx]
                        aligned += 1
                print(f"  -> Aligned head weights by class name for {aligned} classes: {k}")
            elif "classifier.3.1.bias" in k and source_labels:
                aligned = 0
                for c_name in source_labels:
                    if c_name in target_class_names:
                        old_idx = source_labels.index(c_name)
                        new_idx = target_class_names.index(c_name)
                        target_sd[k][new_idx] = v[old_idx]
                        aligned += 1
                print(f"  -> Aligned head biases by class name for {aligned} classes: {k}")

    model.load_state_dict(target_sd)
    print(f"[WARM-START] Successfully transferred {transferred} backbone layers and aligned classification head.")
    return True

def train(
    data_dir: str,
    epochs: int = 5,
    batch_size: int = 64,
    lr: float = 0.001,
    warm_start_path: Optional[str] = None
):
    # Optimize CPU multi-threading
    num_threads = min(8, os.cpu_count() or 4)
    torch.set_num_threads(num_threads)
    print(f"Configured PyTorch CPU threads: {num_threads}")

    data_path = Path(data_dir)
    train_dir = data_path / "train"
    val_dir = data_path / "val"

    if not train_dir.exists() or not any(train_dir.iterdir()):
        print(f"Error: Training dataset not found at '{train_dir}'.")
        sys.exit(1)

    train_tf, val_tf = get_data_transforms()
    train_dataset = datasets.ImageFolder(str(train_dir), transform=train_tf)
    val_dataset = datasets.ImageFolder(str(val_dir), transform=val_tf) if val_dir.exists() else None

    class_names = train_dataset.classes
    num_classes = len(class_names)
    print(f"\nFound {num_classes} classes: {class_names}")

    # Inspect class sample distribution
    targets = [s[1] for s in train_dataset.samples]
    class_counts = torch.bincount(torch.tensor(targets), minlength=num_classes).float()
    print("\nClass Sample Counts (Train):")
    for i, c in enumerate(class_names):
        print(f"  [{i}] {c:<46}: {int(class_counts[i].item())} images")

    # Save class labels JSON
    with open(CLASS_LABELS_PATH, "w", encoding="utf-8") as f:
        json.dump(class_names, f, indent=2)
    print(f"\nSaved class labels to: {CLASS_LABELS_PATH}")

    # Calculate class-balanced loss weights to protect minority classes (Healthy, Mosaic Virus)
    total_samples = class_counts.sum()
    class_weights = total_samples / (num_classes * class_counts)
    class_weights = class_weights / class_weights.mean()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Training on device: {device}")

    # Build 10-class model
    model = build_model(num_classes=num_classes, pretrained=True)

    # Inspect classification layer dimensions
    final_linear = model.classifier[3][1]
    print(f"Classification head dimensions: in_features={final_linear.in_features}, out_features={final_linear.out_features} (matches {num_classes} classes)")

    # Warm-start weights if available
    ws_file = Path(warm_start_path) if warm_start_path else (WEIGHTS_PATH.parent / "best_model_8class_backup.pth")
    warm_started = load_warm_start_weights(model, ws_file, class_names)

    # Ensure backup exists before any training/saving
    backup_file = WEIGHTS_PATH.parent / "best_model_8class_backup.pth"
    if not backup_file.exists() and WEIGHTS_PATH.exists():
        import shutil
        shutil.copy2(WEIGHTS_PATH, backup_file)
        print(f"[BACKUP] Created backup checkpoint at: {backup_file}")

    model.to(device)

    criterion = nn.CrossEntropyLoss(weight=class_weights.to(device))

    train_loader = DataLoader(train_dataset, batch_size=batch_size, shuffle=True, num_workers=0)
    val_loader = DataLoader(val_dataset, batch_size=batch_size, shuffle=False, num_workers=0) if val_dataset else None

    best_acc = 0.0

    # Phased training: Warmup head first if warm-started, then fine-tune full network
    for epoch in range(epochs):
        if warm_started and epoch == 0:
            print(f"\n--- Epoch 1/{epochs}: Head Warmup (Backbone Frozen) ---")
            for param in model.features.parameters():
                param.requires_grad = False
            for param in model.classifier.parameters():
                param.requires_grad = True
            optimizer = optim.Adam(filter(lambda p: p.requires_grad, model.parameters()), lr=lr)
        else:
            if warm_started and epoch == 1:
                print(f"\n--- Epoch 2/{epochs}: Full Network Fine-Tuning (All Layers Unfrozen) ---")
                for param in model.parameters():
                    param.requires_grad = True
                optimizer = optim.Adam(model.parameters(), lr=lr * 0.3)
            elif not warm_started and epoch == 0:
                print(f"\n--- Epoch 1/{epochs}: Full Network Training ---")
                optimizer = optim.Adam(model.parameters(), lr=lr)

        model.train()
        running_loss = 0.0
        correct = 0
        total = 0

        for batch_idx, (images, labels) in enumerate(train_loader):
            images, labels = images.to(device), labels.to(device)

            optimizer.zero_grad()
            outputs = model(images)
            loss = criterion(outputs, labels)
            loss.backward()
            optimizer.step()

            running_loss += loss.item() * images.size(0)
            _, preds = torch.max(outputs, 1)
            correct += torch.sum(preds == labels.data).item()
            total += labels.size(0)

            if (batch_idx + 1) % 30 == 0 or (batch_idx + 1) == len(train_loader):
                batch_acc = (correct / total) * 100
                print(f"  [Epoch {epoch + 1}/{epochs}] Step [{batch_idx + 1}/{len(train_loader)}] Loss: {loss.item():.4f} Running Acc: {batch_acc:.2f}%", flush=True)

        epoch_loss = running_loss / total
        epoch_acc = (correct / total) * 100
        print(f"Epoch {epoch + 1}/{epochs} Complete - Avg Loss: {epoch_loss:.4f} - Train Acc: {epoch_acc:.2f}%", flush=True)

        if val_loader:
            model.eval()
            val_correct = 0
            val_total = 0
            with torch.no_grad():
                for v_images, v_labels in val_loader:
                    v_images, v_labels = v_images.to(device), v_labels.to(device)
                    v_outputs = model(v_images)
                    _, v_preds = torch.max(v_outputs, 1)
                    val_correct += torch.sum(v_preds == v_labels.data).item()
                    val_total += v_labels.size(0)

            val_acc = (val_correct / val_total) * 100
            print(f"  Validation Accuracy: {val_acc:.2f}% (Best so far: {best_acc:.2f}%)", flush=True)
            if val_acc > best_acc:
                best_acc = val_acc
                torch.save(model.state_dict(), WEIGHTS_PATH)
                print(f"  [*] Best model checkpoint saved to: {WEIGHTS_PATH}", flush=True)
        else:
            torch.save(model.state_dict(), WEIGHTS_PATH)

    print(f"\nTraining complete. Best checkpoint saved to: {WEIGHTS_PATH} (Best Val Acc: {best_acc:.2f}%)", flush=True)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train AgriVision PyTorch Leaf Disease Classifier")
    parser.add_argument("--data-dir", type=str, default=str(BASE_DIR.parent / "dataset"), help="Path to dataset directory")
    parser.add_argument("--epochs", type=int, default=5, help="Number of training epochs")
    parser.add_argument("--batch-size", type=int, default=64, help="Batch size")
    parser.add_argument("--lr", type=float, default=0.001, help="Learning rate")
    parser.add_argument("--warm-start", type=str, default=None, help="Path to checkpoint for warm-start")
    args = parser.parse_args()

    train(data_dir=args.data_dir, epochs=args.epochs, batch_size=args.batch_size, lr=args.lr, warm_start_path=args.warm_start)

