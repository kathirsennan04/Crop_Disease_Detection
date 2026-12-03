import os
import shutil
import sys
from pathlib import Path

# Paths
ROOT_DIR = Path(r"c:\Users\obula\AgriVision")
DATASET_DIR = ROOT_DIR / "dataset"
AI_MODEL_DIR = ROOT_DIR / "ai-model"
WEIGHTS_DIR = AI_MODEL_DIR / "weights"

PV_SOURCE = Path(r"C:\Users\obula\Downloads\PlantVillage")
PV_FULL_SOURCE = Path(r"C:\Users\obula\Downloads\PlantVillage_Full")
COMBINED_TARGET = Path(r"C:\Users\obula\Downloads\PlantVillage_10Class")

BACKUP_DIR = ROOT_DIR / "backup_8class_model_and_dataset"

def step_backup_existing():
    print("=" * 60)
    print("STEP 1: Backing up existing 8-class dataset and weights")
    print("=" * 60)
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Back up weights
    weights_src = WEIGHTS_DIR / "best_model.pth"
    if weights_src.exists():
        weights_bak = BACKUP_DIR / "best_model.pth"
        weights_local_bak = WEIGHTS_DIR / "best_model_8class_backup.pth"
        shutil.copy2(weights_src, weights_bak)
        shutil.copy2(weights_src, weights_local_bak)
        print(f"  [OK] Saved model weights backup to: {weights_bak}")
        print(f"  [OK] Saved local weights backup to: {weights_local_bak}")

    # 2. Back up class_labels.json and evaluation_results.json
    for fname in ["class_labels.json", "evaluation_results.json"]:
        fpath = AI_MODEL_DIR / fname
        if fpath.exists():
            shutil.copy2(fpath, BACKUP_DIR / fname)
            print(f"  [OK] Saved {fname} backup to: {BACKUP_DIR / fname}")

    # 3. Back up dataset/train and dataset/val
    train_src = DATASET_DIR / "train"
    val_src = DATASET_DIR / "val"
    backup_train = BACKUP_DIR / "dataset" / "train"
    backup_val = BACKUP_DIR / "dataset" / "val"

    if train_src.exists() and not backup_train.exists():
        print(f"  Copying {train_src} -> {backup_train} ...")
        shutil.copytree(train_src, backup_train)
        print(f"  [OK] Backed up train dataset: {sum(1 for _ in backup_train.rglob('*') if _.is_file())} files.")
    elif backup_train.exists():
        print(f"  [OK] Train dataset backup already exists at {backup_train}")

    if val_src.exists() and not backup_val.exists():
        print(f"  Copying {val_src} -> {backup_val} ...")
        shutil.copytree(val_src, backup_val)
        print(f"  [OK] Backed up val dataset: {sum(1 for _ in backup_val.rglob('*') if _.is_file())} files.")
    elif backup_val.exists():
        print(f"  [OK] Val dataset backup already exists at {backup_val}")

def step_create_combined_source():
    print("\n" + "=" * 60)
    print("STEP 2: Creating combined source folder at:")
    print(f"  {COMBINED_TARGET}")
    print("=" * 60)

    if not PV_SOURCE.exists():
        raise FileNotFoundError(f"Source 1 not found: {PV_SOURCE}")
    if not PV_FULL_SOURCE.exists():
        raise FileNotFoundError(f"Source 2 not found: {PV_FULL_SOURCE}")

    COMBINED_TARGET.mkdir(parents=True, exist_ok=True)

    # Folders to copy from PlantVillage (only Tomato!)
    pv_tomato_folders = [
        "Tomato_Bacterial_spot",
        "Tomato_Early_blight",
        "Tomato_Late_blight",
        "Tomato_Leaf_Mold",
        "Tomato_Septoria_leaf_spot",
        "Tomato_Spider_mites_Two_spotted_spider_mite",
        "Tomato__Target_Spot",
        "Tomato__Tomato_YellowLeaf__Curl_Virus",
    ]

    # Folders to copy from PlantVillage_Full (2 new Tomato classes)
    pv_full_tomato_folders = [
        "Tomato_healthy",
        "Tomato__Tomato_mosaic_virus",
    ]

    print("\nCopying 8 tomato classes from PlantVillage (skipping Pepper and Potato)...")
    for fld in pv_tomato_folders:
        src = PV_SOURCE / fld
        dst = COMBINED_TARGET / fld
        if not src.exists():
            raise FileNotFoundError(f"Expected tomato folder not found in PlantVillage: {src}")
        
        file_count = sum(1 for f in src.iterdir() if f.is_file())
        print(f"  Copying '{fld}' ({file_count} files) ...")
        if dst.exists():
            existing_cnt = sum(1 for f in dst.iterdir() if f.is_file())
            if existing_cnt == file_count:
                print(f"    Already copied ({existing_cnt} files).")
                continue
            else:
                shutil.rmtree(dst)
        shutil.copytree(src, dst)
        print(f"    [OK] Successfully copied to {dst}")

    print("\nCopying 2 new tomato classes from PlantVillage_Full...")
    for fld in pv_full_tomato_folders:
        src = PV_FULL_SOURCE / fld
        dst = COMBINED_TARGET / fld
        if not src.exists():
            raise FileNotFoundError(f"Expected tomato folder not found in PlantVillage_Full: {src}")

        file_count = sum(1 for f in src.iterdir() if f.is_file())
        print(f"  Copying '{fld}' ({file_count} files) ...")
        if dst.exists():
            existing_cnt = sum(1 for f in dst.iterdir() if f.is_file())
            if existing_cnt == file_count:
                print(f"    Already copied ({existing_cnt} files).")
                continue
            else:
                shutil.rmtree(dst)
        shutil.copytree(src, dst)
        print(f"    [OK] Successfully copied to {dst}")

    # Audit the combined target
    print("\nAudit of combined source folder:")
    all_combined = [d for d in COMBINED_TARGET.iterdir() if d.is_dir()]
    print(f"Total directories in {COMBINED_TARGET}: {len(all_combined)}")
    for d in sorted(all_combined):
        cnt = sum(1 for f in d.iterdir() if f.is_file())
        print(f"  - {d.name}: {cnt} images")

    # Safety checks
    for d in all_combined:
        name_lower = d.name.lower()
        if "pepper" in name_lower or "potato" in name_lower:
            raise ValueError(f"SECURITY ALERT: Non-tomato folder found in combined target: {d.name}")
        if not name_lower.startswith("tomato"):
            raise ValueError(f"SECURITY ALERT: Non-tomato folder found in combined target: {d.name}")

    if len(all_combined) != 10:
        raise ValueError(f"Expected exactly 10 tomato class directories, found {len(all_combined)}")

    print("\n[SUCCESS] Combined 10-class source created and verified safely!")

if __name__ == "__main__":
    step_backup_existing()
    step_create_combined_source()
