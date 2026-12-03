import os
import sys
import json
import argparse
from pathlib import Path
from typing import Dict, Any, List

import torch
import torch.nn as nn
from torchvision import datasets

# Ensure ai-model is in python path
current_dir = Path(__file__).resolve().parent
if str(current_dir) not in sys.path:
    sys.path.insert(0, str(current_dir))

from config import (
    BASE_DIR,
    WEIGHTS_PATH,
    CLASS_LABELS_PATH,
    IMAGE_SIZE,
    NORM_MEAN,
    NORM_STD,
)
from infer import load_inference_artifacts, preprocess

def evaluate_model(data_dir: str, batch_size: int = 16) -> Dict[str, Any]:
    """
    Evaluates the trained model against a labeled dataset folder (val/ or test/).
    Calculates accuracy, per-class precision, recall, F1-score, and confusion matrix.
    Pure PyTorch/Python implementation without requiring external dependencies.
    """
    val_path = Path(data_dir)
    if not val_path.exists():
        raise FileNotFoundError(f"Validation dataset path does not exist: {val_path}")

    # Load model and class labels
    model, class_labels = load_inference_artifacts()
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model.to(device)
    model.eval()

    val_dataset = datasets.ImageFolder(str(val_path), transform=preprocess)
    num_classes = len(class_labels)
    dataset_classes = val_dataset.classes

    print(f"\n=======================================================")
    print(f" Agrivision Model Validation & Benchmark Evaluation")
    print(f"=======================================================")
    print(f"Validation Directory: {val_path}")
    print(f"Total validation samples: {len(val_dataset)}")
    print(f"Model supported classes ({num_classes}): {class_labels}")
    print(f"Dataset folder classes ({len(dataset_classes)}): {dataset_classes}")
    print(f"ImageFolder class_to_idx: {val_dataset.class_to_idx}")
    print(f"Inference device: {device}\n")

    val_loader = torch.utils.data.DataLoader(
        val_dataset,
        batch_size=batch_size,
        shuffle=False,
        num_workers=0
    )

    all_targets: List[int] = []
    all_preds: List[int] = []
    all_probabilities: List[List[float]] = []

    # Confusion matrix: rows = actual class, cols = predicted class
    conf_matrix = [[0 for _ in range(num_classes)] for _ in range(num_classes)]

    with torch.no_grad():
        for images, targets in val_loader:
            images = images.to(device)
            outputs = model(images)
            probs = torch.softmax(outputs, dim=1)
            _, preds = torch.max(outputs, 1)

            all_targets.extend(targets.tolist())
            all_preds.extend(preds.cpu().tolist())
            all_probabilities.extend(probs.cpu().tolist())

    total_samples = len(all_targets)
    if total_samples == 0:
        print("Warning: No validation images found.")
        return {}

    # Populate confusion matrix
    for t, p in zip(all_targets, all_preds):
        conf_matrix[t][p] += 1

    # Print sample predictions breakdown (first 5 samples)
    print(f"Sample-level Predictions (showing first 5 of {total_samples} validation samples):")
    print("-------------------------------------------------------")
    for idx in range(min(5, total_samples)):
        img_path, target_idx = val_dataset.imgs[idx]
        pred_idx = all_preds[idx]
        probs = all_probabilities[idx]
        filename = Path(img_path).name
        target_name = class_labels[target_idx] if target_idx < num_classes else f"idx_{target_idx}"
        pred_name = class_labels[pred_idx] if pred_idx < num_classes else f"idx_{pred_idx}"
        status = "CORRECT" if target_idx == pred_idx else "INCORRECT"
        prob_str = ", ".join([f"{class_labels[i]}: {probs[i]*100:.2f}%" for i in range(num_classes)])
        print(f"[{idx+1}/{total_samples}] {filename} ({target_name})")
        print(f"       -> Predicted: {pred_name} [{status}] | Probs: [{prob_str}]")

    # Compute metrics
    correct_count = sum(1 for t, p in zip(all_targets, all_preds) if t == p)
    accuracy = correct_count / total_samples

    per_class_metrics = {}
    macro_precision = 0.0
    macro_recall = 0.0
    macro_f1 = 0.0
    weighted_precision = 0.0
    weighted_recall = 0.0
    weighted_f1 = 0.0

    print("\n-------------------------------------------------------")
    print(f"Per-Class Performance Report (Total Support: {total_samples}):")
    print(f"{'Class Name':<28} | {'Precision':<9} | {'Recall':<9} | {'F1-Score':<9} | {'Support':<7}")
    print("-" * 72)

    for c_idx in range(num_classes):
        tp = conf_matrix[c_idx][c_idx]
        fp = sum(conf_matrix[r][c_idx] for r in range(num_classes) if r != c_idx)
        fn = sum(conf_matrix[c_idx][c] for c in range(num_classes) if c != c_idx)
        support = sum(conf_matrix[c_idx])

        precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = (2 * precision * recall) / (precision + recall) if (precision + recall) > 0 else 0.0

        c_name = class_labels[c_idx]
        per_class_metrics[c_name] = {
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1_score": round(f1, 4),
            "support": support,
        }

        macro_precision += precision
        macro_recall += recall
        macro_f1 += f1

        weighted_precision += precision * support
        weighted_recall += recall * support
        weighted_f1 += f1 * support

        print(f"{c_name:<28} | {precision:<9.4f} | {recall:<9.4f} | {f1:<9.4f} | {support:<7}")

    macro_precision /= num_classes
    macro_recall /= num_classes
    macro_f1 /= num_classes

    weighted_precision /= total_samples
    weighted_recall /= total_samples
    weighted_f1 /= total_samples

    print("-" * 72)
    print(f"{'Overall Accuracy':<28} | {accuracy:<9.4f} | {'':<9} | {'':<9} | {total_samples:<7}")
    print(f"{'Macro Average':<28} | {macro_precision:<9.4f} | {macro_recall:<9.4f} | {macro_f1:<9.4f} | {total_samples:<7}")
    print(f"{'Weighted Average':<28} | {weighted_precision:<9.4f} | {weighted_recall:<9.4f} | {weighted_f1:<9.4f} | {total_samples:<7}")
    print("-------------------------------------------------------")

    print("\nConfusion Matrix (Rows: Actual, Columns: Predicted):")
    header_cols = " ".join([f"{f'[{class_labels[i][:8]}]':>10}" for i in range(num_classes)])
    col_label = "Actual / Pred"
    print(f"{col_label:<18} {header_cols}")
    for r in range(num_classes):
        row_str = " ".join([f"{conf_matrix[r][c]:>10}" for c in range(num_classes)])
        print(f"{class_labels[r]:<18} {row_str}")

    results_summary = {
        "accuracy": round(accuracy, 4),
        "total_samples": total_samples,
        "confusion_matrix": conf_matrix,
        "class_labels": class_labels,
        "per_class": per_class_metrics,
        "macro_avg": {
            "precision": round(macro_precision, 4),
            "recall": round(macro_recall, 4),
            "f1_score": round(macro_f1, 4),
        },
        "weighted_avg": {
            "precision": round(weighted_precision, 4),
            "recall": round(weighted_recall, 4),
            "f1_score": round(weighted_f1, 4),
        },
    }

    # Save evaluation summary to json
    results_path = BASE_DIR / "evaluation_results.json"
    with open(results_path, "w", encoding="utf-8") as f:
        json.dump(results_summary, f, indent=2)
    print(f"\nEvaluation metrics successfully written to: {results_path}")

    return results_summary

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Evaluate AgriVision Leaf Disease Model")
    parser.add_argument(
        "--data-dir",
        type=str,
        default=str(BASE_DIR.parent / "dataset" / "val"),
        help="Path to labeled validation dataset folder"
    )
    parser.add_argument("--batch-size", type=int, default=16, help="Batch size")
    args = parser.parse_args()

    evaluate_model(data_dir=args.data_dir, batch_size=args.batch_size)
