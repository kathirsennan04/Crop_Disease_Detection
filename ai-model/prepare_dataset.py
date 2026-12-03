import os
import sys
import re
import json
import shutil
import hashlib
import argparse
import random
from pathlib import Path
from typing import Dict, List, Tuple, Set, Optional, Any
from collections import defaultdict
from PIL import Image

# Add ai-model root to sys.path
BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from config import SUPPORTED_TOMATO_CLASSES

SUPPORTED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

def compute_file_sha256(filepath: Path, chunk_size: int = 1048576) -> str:
    """Computes SHA-256 hash of a file."""
    hasher = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(chunk_size):
            hasher.update(chunk)
    return hasher.hexdigest()

def validate_image_file(filepath: Path) -> Tuple[bool, Optional[str], Optional[Tuple[int, int]]]:
    """
    Validates that a file is an uncorrupted, readable image.
    Returns (is_valid, error_reason, (width, height)).
    """
    if filepath.stat().st_size == 0:
        return False, "Empty 0-byte file", None
    
    try:
        with Image.open(filepath) as img:
            dims = img.size
            if dims[0] < 10 or dims[1] < 10:
                return False, f"Image dimensions too small: {dims}", dims
            img.verify()
            return True, None, dims
    except Exception as e:
        return False, f"Corrupted or invalid image: {str(e)}", None

# Explicit, safe aliases mapping real-world folder names to canonical PlantVillage classes.
# Preserves disease semantics strictly; never maps one disease to another.
EXPLICIT_CLASS_ALIASES: Dict[str, str] = {
    # 1. Bacterial spot
    "tomato___bacterial_spot": "Tomato___Bacterial_spot",
    "tomato__bacterial_spot": "Tomato___Bacterial_spot",
    "tomato_bacterial_spot": "Tomato___Bacterial_spot",
    "tomato bacterial spot": "Tomato___Bacterial_spot",
    "tomato_bacterialspot": "Tomato___Bacterial_spot",

    # 2. Early blight
    "tomato___early_blight": "Tomato___Early_blight",
    "tomato__early_blight": "Tomato___Early_blight",
    "tomato_early_blight": "Tomato___Early_blight",
    "tomato early blight": "Tomato___Early_blight",
    "tomato_earlyblight": "Tomato___Early_blight",

    # 3. Late blight
    "tomato___late_blight": "Tomato___Late_blight",
    "tomato__late_blight": "Tomato___Late_blight",
    "tomato_late_blight": "Tomato___Late_blight",
    "tomato late blight": "Tomato___Late_blight",
    "tomato_lateblight": "Tomato___Late_blight",

    # 4. Leaf Mold
    "tomato___leaf_mold": "Tomato___Leaf_Mold",
    "tomato__leaf_mold": "Tomato___Leaf_Mold",
    "tomato_leaf_mold": "Tomato___Leaf_Mold",
    "tomato leaf mold": "Tomato___Leaf_Mold",
    "tomato_leafmold": "Tomato___Leaf_Mold",

    # 5. Septoria leaf spot
    "tomato___septoria_leaf_spot": "Tomato___Septoria_leaf_spot",
    "tomato__septoria_leaf_spot": "Tomato___Septoria_leaf_spot",
    "tomato_septoria_leaf_spot": "Tomato___Septoria_leaf_spot",
    "tomato septoria leaf spot": "Tomato___Septoria_leaf_spot",
    "tomato_septorialeafspot": "Tomato___Septoria_leaf_spot",

    # 6. Spider mites Two-spotted spider mite
    "tomato___spider_mites_two_spotted_spider_mite": "Tomato___Spider_mites_Two_spotted_spider_mite",
    "tomato___spider_mites_two-spotted_spider_mite": "Tomato___Spider_mites_Two_spotted_spider_mite",
    "tomato___spider_mites two-spotted_spider_mite": "Tomato___Spider_mites_Two_spotted_spider_mite",
    "tomato___spider_mites two_spotted_spider_mite": "Tomato___Spider_mites_Two_spotted_spider_mite",
    "tomato__spider_mites_two_spotted_spider_mite": "Tomato___Spider_mites_Two_spotted_spider_mite",
    "tomato_spider_mites_two_spotted_spider_mite": "Tomato___Spider_mites_Two_spotted_spider_mite",
    "tomato_spider_mites_two-spotted_spider_mite": "Tomato___Spider_mites_Two_spotted_spider_mite",
    "tomato spider mites two-spotted spider mite": "Tomato___Spider_mites_Two_spotted_spider_mite",
    "tomato spider mites two spotted spider mite": "Tomato___Spider_mites_Two_spotted_spider_mite",

    # 7. Target Spot
    "tomato___target_spot": "Tomato___Target_Spot",
    "tomato__target_spot": "Tomato___Target_Spot",
    "tomato_target_spot": "Tomato___Target_Spot",
    "tomato target spot": "Tomato___Target_Spot",
    "tomato_targetspot": "Tomato___Target_Spot",

    # 8. Tomato Yellow Leaf Curl Virus (handles extra 'Tomato_' prefix, YellowLeaf / Yellow_Leaf)
    "tomato___tomato_yellow_leaf_curl_virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato___tomato_yellowleaf_curl_virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato___tomato_yellowleaf__curl_virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato__tomato_yellowleaf__curl_virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato__tomato_yellowleaf_curl_virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato__tomato_yellow_leaf_curl_virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato_tomato_yellowleaf_curl_virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato_tomato_yellow_leaf_curl_virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato_yellowleaf_curl_virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato__yellowleaf_curl_virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato___yellowleaf_curl_virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato_yellow_leaf_curl_virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato__yellow_leaf_curl_virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato___yellow_leaf_curl_virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato yellow leaf curl virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato yellowleaf curl virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato tomato yellow leaf curl virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "tomato tomato yellowleaf curl virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",

    # 9. Tomato mosaic virus (handles extra 'Tomato_' prefix and variations)
    "tomato___tomato_mosaic_virus": "Tomato___Tomato_mosaic_virus",
    "tomato__tomato_mosaic_virus": "Tomato___Tomato_mosaic_virus",
    "tomato_tomato_mosaic_virus": "Tomato___Tomato_mosaic_virus",
    "tomato___mosaic_virus": "Tomato___Tomato_mosaic_virus",
    "tomato__mosaic_virus": "Tomato___Tomato_mosaic_virus",
    "tomato_mosaic_virus": "Tomato___Tomato_mosaic_virus",
    "tomato mosaic virus": "Tomato___Tomato_mosaic_virus",
    "tomato tomato mosaic virus": "Tomato___Tomato_mosaic_virus",

    # 10. Healthy
    "tomato___healthy": "Tomato___healthy",
    "tomato__healthy": "Tomato___healthy",
    "tomato_healthy": "Tomato___healthy",
    "tomato healthy": "Tomato___healthy",
}

def normalize_class_name(folder_name: str) -> Optional[str]:
    """
    Normalizes class folder name variations to canonical SUPPORTED_TOMATO_CLASSES.
    - Handles case-insensitivity, arbitrary underscores, hyphens, and spaces.
    - Resolves redundant 'Tomato_' prefixes (e.g., Tomato_Tomato_mosaic_virus).
    - Guarantees strict disease semantics preservation (no cross-disease mapping).
    - Rejects non-tomato classes (e.g. Pepper, Potato).
    - Detects ambiguous matches and raises ValueError instead of guessing.
    """
    cleaned = folder_name.strip()
    if cleaned in SUPPORTED_TOMATO_CLASSES:
        return cleaned

    key = cleaned.lower()
    if key in EXPLICIT_CLASS_ALIASES:
        return EXPLICIT_CLASS_ALIASES[key]

    # Rejection: Must strictly represent Tomato, never Pepper, Potato, etc.
    if not (key.startswith("tomato") or "tomato" in key):
        return None

    # Collapse sequential separators (spaces, underscores, hyphens) to a single underscore
    norm = re.sub(r'[\s_\-]+', '_', key).strip('_')
    if norm in EXPLICIT_CLASS_ALIASES:
        return EXPLICIT_CLASS_ALIASES[norm]

    # Handle redundant "tomato_tomato" prefix
    if norm.startswith("tomato_tomato_"):
        norm_single = "tomato_" + norm[len("tomato_tomato_"):]
        if norm_single in EXPLICIT_CLASS_ALIASES:
            return EXPLICIT_CLASS_ALIASES[norm_single]
        norm_single_yl = norm_single.replace("yellowleaf", "yellow_leaf")
        if norm_single_yl in EXPLICIT_CLASS_ALIASES:
            return EXPLICIT_CLASS_ALIASES[norm_single_yl]

    # Handle YellowLeaf -> Yellow_Leaf
    norm_yl = norm.replace("yellowleaf", "yellow_leaf")
    if norm_yl in EXPLICIT_CLASS_ALIASES:
        return EXPLICIT_CLASS_ALIASES[norm_yl]

    # Semantic keyword signature matching with strict disjoint signatures
    disease_signatures = [
        ("Tomato___Bacterial_spot", ["bacterial"]),
        ("Tomato___Early_blight", ["early", "blight"]),
        ("Tomato___Late_blight", ["late", "blight"]),
        ("Tomato___Leaf_Mold", ["mold"]),
        ("Tomato___Septoria_leaf_spot", ["septoria"]),
        ("Tomato___Spider_mites_Two_spotted_spider_mite", ["spider", "mite"]),
        ("Tomato___Target_Spot", ["target"]),
        ("Tomato___Tomato_Yellow_Leaf_Curl_Virus", ["yellow", "curl"]),
        ("Tomato___Tomato_mosaic_virus", ["mosaic"]),
        ("Tomato___healthy", ["healthy"]),
    ]

    matched_candidates = []
    for canonical, keywords in disease_signatures:
        if all(kw in norm for kw in keywords):
            matched_candidates.append(canonical)

    if len(matched_candidates) == 1:
        return matched_candidates[0]
    elif len(matched_candidates) > 1:
        raise ValueError(
            f"Ambiguous folder name '{folder_name}' matched multiple candidate classes: {matched_candidates}"
        )

    return None

def inspect_dataset(dataset_dir: Path) -> Dict[str, Any]:
    """
    Inspects existing dataset directories (train and val).
    Checks class folders, validates image integrity, detects exact duplicates,
    checks for train/val data leakage, and reports coverage.
    """
    print(f"\n=======================================================")
    print(f" AgriVision Dataset Inspection & Integrity Audit")
    print(f"=======================================================")
    print(f"Target Dataset Root: {dataset_dir}")

    train_dir = dataset_dir / "train"
    val_dir = dataset_dir / "val"

    if not train_dir.exists() and not val_dir.exists():
        print(f"[ERROR] Neither 'train/' nor 'val/' found in {dataset_dir}.")
        return {"status": "not_found"}

    splits = {}
    if train_dir.exists():
        splits["train"] = train_dir
    if val_dir.exists():
        splits["val"] = val_dir

    split_hashes: Dict[str, Dict[str, List[Path]]] = defaultdict(lambda: defaultdict(list))
    split_stats: Dict[str, Dict[str, Any]] = {}
    corrupted_files: List[Tuple[Path, str]] = []

    for split_name, sdir in splits.items():
        print(f"\n--- Scanning Split: '{split_name}' ({sdir}) ---")
        class_folders = [d for d in sdir.iterdir() if d.is_dir()]
        total_files = 0
        valid_files = 0
        per_class_counts: Dict[str, int] = {}
        per_class_unique: Dict[str, int] = {}

        for c_dir in sorted(class_folders):
            c_name = c_dir.name
            c_files = [f for f in c_dir.iterdir() if f.is_file() and f.suffix.lower() in SUPPORTED_IMAGE_EXTENSIONS]
            total_files += len(c_files)

            class_unique_hashes = set()
            for f in c_files:
                is_valid, err, dims = validate_image_file(f)
                if not is_valid:
                    corrupted_files.append((f, err))
                    continue
                valid_files += 1
                f_hash = compute_file_sha256(f)
                split_hashes[split_name][f_hash].append(f)
                class_unique_hashes.add(f_hash)

            per_class_counts[c_name] = len(c_files)
            per_class_unique[c_name] = len(class_unique_hashes)

        split_stats[split_name] = {
            "total_files": total_files,
            "valid_files": valid_files,
            "unique_images": len(split_hashes[split_name]),
            "per_class_counts": per_class_counts,
            "per_class_unique": per_class_unique,
        }

    # Cross-split leakage check (Train vs Val identical files)
    leakage_hashes = set()
    if "train" in split_hashes and "val" in split_hashes:
        train_hashes = set(split_hashes["train"].keys())
        val_hashes = set(split_hashes["val"].keys())
        leakage_hashes = train_hashes.intersection(val_hashes)

    # Class coverage against all 10 supported classes
    present_classes = set()
    for s_name in splits:
        present_classes.update(split_stats[s_name]["per_class_counts"].keys())

    missing_classes = [c for c in SUPPORTED_TOMATO_CLASSES if c not in present_classes]

    print("\n-------------------------------------------------------")
    print("Class Coverage & Sample Count Summary:")
    print(f"{'Class Name':<46} | {'Train (Total/Uniq)':<18} | {'Val (Total/Uniq)':<18} | {'Status'}")
    print("-" * 105)

    for c in SUPPORTED_TOMATO_CLASSES:
        train_cnt = split_stats.get("train", {}).get("per_class_counts", {}).get(c, 0)
        train_u = split_stats.get("train", {}).get("per_class_unique", {}).get(c, 0)
        val_cnt = split_stats.get("val", {}).get("per_class_counts", {}).get(c, 0)
        val_u = split_stats.get("val", {}).get("per_class_unique", {}).get(c, 0)

        train_str = f"{train_cnt} ({train_u} uniq)" if train_cnt else "0"
        val_str = f"{val_cnt} ({val_u} uniq)" if val_cnt else "0"

        if train_cnt > 0 and val_cnt > 0:
            if train_u < 50:
                status = "[!] INSUFFICIENT DATA"
            else:
                status = "[OK] READY"
        elif train_cnt > 0 or val_cnt > 0:
            status = "[!] PARTIAL (MISSING SPLIT)"
        else:
            status = "[X] MISSING"

        print(f"{c:<46} | {train_str:<18} | {val_str:<18} | {status}")

    print("-" * 105)
    print(f"Supported Tomato Classes: {len(SUPPORTED_TOMATO_CLASSES)}")
    print(f"Present Classes:         {len(present_classes)}")
    print(f"Missing Classes:         {len(missing_classes)}")
    if missing_classes:
        print(f"Missing Class List:      {missing_classes}")

    print("\n-------------------------------------------------------")
    print("Duplicate Detection & Data Leakage Audit:")
    for s_name, s_data in split_stats.items():
        total = s_data["total_files"]
        unique = s_data["unique_images"]
        dups = total - unique
        print(f"- Split '{s_name}': {total} total files, {unique} unique images ({dups} duplicate instances)")

    if leakage_hashes:
        print(f"\n[CRITICAL WARNING] Data Leakage Detected!")
        print(f"  {len(leakage_hashes)} identical image hashes appear in BOTH train and val sets.")
        print("  Evaluating on this validation set will yield false inflated accuracy.")
    else:
        print("\n[OK] Zero cross-split data leakage detected between train and val.")

    if corrupted_files:
        print(f"\n[WARNING] Found {len(corrupted_files)} corrupted/unreadable image files:")
        for cf, reason in corrupted_files[:5]:
            print(f"  - {cf.name}: {reason}")
    else:
        print("[OK] All scanned image files successfully passed PIL format verification.")

    return {
        "split_stats": split_stats,
        "missing_classes": missing_classes,
        "leakage_count": len(leakage_hashes),
        "corrupted_count": len(corrupted_files),
        "is_ready_for_training": len(missing_classes) == 0 and len(leakage_hashes) == 0 and min([
            split_stats.get("train", {}).get("per_class_unique", {}).get(c, 0) for c in SUPPORTED_TOMATO_CLASSES
        ], default=0) >= 50
    }

def prepare_split_from_source(
    source_dir: Path,
    target_dir: Path,
    val_ratio: float = 0.20,
    seed: int = 42,
    dry_run: bool = False,
    discovery_only: bool = False,
) -> Dict[str, Any]:
    """
    Safely organizes raw downloaded tomato folders into train/ and val/ sets.
    - Matches and normalizes against the 10 canonical classes.
    - Validates image files.
    - Removes duplicate images via SHA-256 (only 1 unique image retained).
    - Splits deterministically with fixed seed.
    - Guarantees ZERO train/val leakage.
    - Non-destructive: copies files, never deletes unselected originals.
    """
    print(f"\n=======================================================", flush=True)
    print(f" AgriVision Dataset Pipeline: Train/Val Split & Ingestion", flush=True)
    print(f"=======================================================", flush=True)
    print(f"Source Directory:      {source_dir}", flush=True)
    print(f"Target Directory:      {target_dir}", flush=True)
    print(f"Validation Ratio:      {val_ratio:.2f} ({int((1-val_ratio)*100)}% Train / {int(val_ratio*100)}% Val)", flush=True)
    print(f"Deterministic Seed:    {seed}", flush=True)
    print(f"Dry-run Mode:          {dry_run}", flush=True)
    if discovery_only:
        print(f"Discovery-only Mode:   True", flush=True)
    print("", flush=True)

    if not source_dir.exists():
        # Fallback check if user moved or referenced Downloads vs User home
        fallback_dirs = [
            Path(r"C:\Users\obula\PlantVillage"),
            Path(r"C:\Users\obula\Downloads\PlantVillage"),
        ]
        resolved = False
        for cand in fallback_dirs:
            if cand.exists():
                print(f"[INFO] '{source_dir}' not found. Resolved to available dataset location: '{cand}'", flush=True)
                source_dir = cand
                resolved = True
                break
        if not resolved:
            raise FileNotFoundError(f"Source directory does not exist: {source_dir}")

    random.seed(seed)

    # 1. Discover class directories in source (support direct or single-nested folder)
    source_subdirs = [d for d in source_dir.iterdir() if d.is_dir()]
    if not any(normalize_class_name(d.name) for d in source_subdirs):
        nested_dirs = [sub for d in source_subdirs for sub in d.iterdir() if sub.is_dir()]
        if any(normalize_class_name(d.name) for d in nested_dirs):
            source_subdirs = nested_dirs

    class_to_sources: Dict[str, List[Path]] = defaultdict(list)
    for sdir in source_subdirs:
        norm = normalize_class_name(sdir.name)
        if norm:
            class_to_sources[norm].append(sdir)

    # Detect ambiguous matches (multiple source directories mapping to same canonical class)
    ambiguities = {c: paths for c, paths in class_to_sources.items() if len(paths) > 1}
    if ambiguities:
        print("\n[ERROR] Ambiguous match detected! Multiple source directories map to the same canonical class:", flush=True)
        for c, paths in ambiguities.items():
            print(f"  Canonical Class: '{c}'", flush=True)
            for p in paths:
                print(f"    - {p.resolve()}", flush=True)
        raise ValueError(f"Ambiguous class mapping detected for: {list(ambiguities.keys())}")

    matched_classes: Dict[str, Path] = {c: paths[0] for c, paths in class_to_sources.items()}

    print(f"Discovered {len(matched_classes)} of {len(SUPPORTED_TOMATO_CLASSES)} supported classes:", flush=True)
    print("-" * 105, flush=True)
    for c in SUPPORTED_TOMATO_CLASSES:
        if c in matched_classes:
            print(f"  [FOUND]   {c:<46} -> {matched_classes[c]}", flush=True)
        else:
            print(f"  [MISSING] {c:<46}", flush=True)
    print("-" * 105, flush=True)

    if not matched_classes:
        print("\n[ERROR] No matching tomato class folders found in source directory.", flush=True)
        print("Please ensure your source folder contains the downloaded PlantVillage tomato classes.", flush=True)
        return {"status": "no_matched_classes"}

    if discovery_only:
        print("\n[DISCOVERY-ONLY] Class discovery and matching check complete.", flush=True)
        return {"status": "discovery_complete", "matched_classes": matched_classes}

    # 2. Process each class: validate, deduplicate, and split
    print("\nAuditing image integrity and deduplicating...", flush=True)
    global_hash_registry: Dict[str, str] = {}  # hash -> class_name to prevent cross-class contamination
    split_manifest: Dict[str, Dict[str, List[Path]]] = {
        "train": defaultdict(list),
        "val": defaultdict(list),
    }
    stats = {
        "total_source_files": 0,
        "corrupted_skipped": 0,
        "internal_duplicates_skipped": 0,
        "cross_class_duplicates_skipped": 0,
        "unique_valid_images": 0,
    }

    for c_name in SUPPORTED_TOMATO_CLASSES:
        if c_name not in matched_classes:
            continue

        c_dir = matched_classes[c_name]
        raw_files = [f for f in c_dir.iterdir() if f.is_file() and f.suffix.lower() in SUPPORTED_IMAGE_EXTENSIONS]
        stats["total_source_files"] += len(raw_files)
        print(f"  Processing [{c_name}] ({len(raw_files)} images)...", flush=True)

        class_unique_files: List[Path] = []
        seen_class_hashes = set()

        for f in raw_files:
            is_valid, err, _ = validate_image_file(f)
            if not is_valid:
                stats["corrupted_skipped"] += 1
                continue

            f_hash = compute_file_sha256(f)
            if f_hash in seen_class_hashes:
                stats["internal_duplicates_skipped"] += 1
                continue

            if f_hash in global_hash_registry:
                # Contamination across classes
                stats["cross_class_duplicates_skipped"] += 1
                continue

            seen_class_hashes.add(f_hash)
            global_hash_registry[f_hash] = c_name
            class_unique_files.append(f)

        stats["unique_valid_images"] += len(class_unique_files)

        # Deterministic shuffle
        random.shuffle(class_unique_files)

        # Split into train and val
        val_count = int(len(class_unique_files) * val_ratio)
        if len(class_unique_files) > 1 and val_count == 0:
            val_count = 1  # ensure at least 1 validation sample if available

        val_files = class_unique_files[:val_count]
        train_files = class_unique_files[val_count:]

        split_manifest["train"][c_name] = train_files
        split_manifest["val"][c_name] = val_files

    # 3. Report proposed or executed split
    print("\n-------------------------------------------------------", flush=True)
    print("Split Plan Summary (Unique, Validated Images Only):", flush=True)
    print(f"{'Class Name':<46} | {'Train':<8} | {'Val':<8} | {'Total'}", flush=True)
    print("-" * 75, flush=True)

    total_train = 0
    total_val = 0
    for c_name in SUPPORTED_TOMATO_CLASSES:
        if c_name in matched_classes:
            tr_cnt = len(split_manifest["train"][c_name])
            va_cnt = len(split_manifest["val"][c_name])
            tot = tr_cnt + va_cnt
            total_train += tr_cnt
            total_val += va_cnt
            print(f"{c_name:<46} | {tr_cnt:<8} | {va_cnt:<8} | {tot}", flush=True)
        else:
            print(f"{c_name:<46} | {'0 (MISS)':<8} | {'0 (MISS)':<8} | 0 (MISSING)", flush=True)

    print("-" * 75, flush=True)
    print(f"{'Grand Total':<46} | {total_train:<8} | {total_val:<8} | {total_train + total_val}", flush=True)
    print(f"Filtered {stats['corrupted_skipped']} corrupted files and {stats['internal_duplicates_skipped']} exact duplicates.", flush=True)

    if dry_run:
        print("\n[DRY-RUN] No files were copied. Pass without --dry-run to apply.")
        return {"status": "dry_run", "stats": stats}

    # 4. Safely copy to target directory
    print(f"\nWriting split to: {target_dir}...")
    for split_name in ["train", "val"]:
        for c_name, files in split_manifest[split_name].items():
            dest_dir = target_dir / split_name / c_name
            if dest_dir.exists():
                shutil.rmtree(dest_dir)
            dest_dir.mkdir(parents=True, exist_ok=True)
            for idx, src_file in enumerate(files):
                # Standardized naming to avoid path collision
                dest_file = dest_dir / f"{c_name}_{idx:05d}{src_file.suffix.lower()}"
                shutil.copy2(src_file, dest_file)

    print(f"[SUCCESS] Dataset successfully written to '{target_dir}'.")
    print("All duplicates removed. Zero data leakage between train and val.")
    return {"status": "success", "total_train": total_train, "total_val": total_val}

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="AgriVision Dataset Preparation & Audit Utility")
    parser.add_argument(
        "--inspect",
        action="store_true",
        help="Audit existing dataset directory (default mode)",
    )
    parser.add_argument(
        "--dataset-dir",
        type=str,
        default=str(BASE_DIR.parent / "dataset"),
        help="Path to dataset directory for inspection",
    )
    parser.add_argument(
        "--prepare-from",
        type=str,
        default=None,
        help="Path to raw source folder of downloaded classes to split into dataset/",
    )
    parser.add_argument(
        "--target-dir",
        type=str,
        default=str(BASE_DIR.parent / "dataset"),
        help="Target dataset directory for the prepared split (default: dataset/)",
    )
    parser.add_argument(
        "--val-ratio",
        type=float,
        default=0.20,
        help="Fraction of unique images to allocate to validation (default: 0.20)",
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=42,
        help="Random seed for reproducible train/val split (default: 42)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Simulate the split and report statistics without copying files",
    )
    parser.add_argument(
        "--discovery-only",
        action="store_true",
        help="Quickly verify class folder discovery and mapping without hashing all images",
    )

    args = parser.parse_args()

    if args.prepare_from:
        prepare_split_from_source(
            source_dir=Path(args.prepare_from),
            target_dir=Path(args.target_dir),
            val_ratio=args.val_ratio,
            seed=args.seed,
            dry_run=args.dry_run,
            discovery_only=args.discovery_only,
        )
    else:
        inspect_dataset(dataset_dir=Path(args.dataset_dir))
