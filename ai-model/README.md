# AgriVision - AI Disease Detection Pipeline

This module provides the deep learning pipeline for plant leaf disease classification built with **PyTorch** and exposed via a lightweight **FastAPI** microservice.

---

## 1. Directory Structure

```text
ai-model/
├── config.py             # Preprocessing, weights & 10 tomato classes config
├── model.py              # MobileNetV3 PyTorch architecture
├── infer.py              # Standalone inference engine with detailed telemetry logs
├── evaluate.py           # Evaluation benchmark (accuracy, precision, recall, F1, confusion matrix)
├── prepare_dataset.py    # Dataset audit, SHA-256 deduplication & reproducible train/val split
├── train.py              # Training script for PlantVillage dataset
├── api.py                # FastAPI inference service
├── requirements.txt      # Python dependencies
├── class_labels.json     # Generated class label mapping
└── weights/
    └── best_model.pth    # Trained PyTorch model weights (required for inference)
```

---

## 2. Supported Tomato Pathology Classes (PlantVillage Benchmark)

The AgriVision tomato diagnostic model supports 10 distinct pathology classes:

1. `Tomato___Bacterial_spot`
2. `Tomato___Early_blight`
3. `Tomato___Late_blight`
4. `Tomato___Leaf_Mold`
5. `Tomato___Septoria_leaf_spot`
6. `Tomato___Spider_mites_Two_spotted_spider_mite`
7. `Tomato___Target_Spot`
8. `Tomato___Tomato_Yellow_Leaf_Curl_Virus`
9. `Tomato___Tomato_mosaic_virus`
10. `Tomato___healthy`

---

## 3. Dataset Pipeline & Integrity Preparation

### Step A: Audit Current Dataset
Run the audit tool to inspect class coverage, detect exact file duplicates using SHA-256 hashes, verify image integrity, and check for train/val data leakage:

```powershell
cd C:\Users\obula\AgriVision\ai-model
python prepare_dataset.py --inspect
```

### Step B: Ingest & Split Downloaded Raw Dataset
Once the official PlantVillage tomato dataset folders are downloaded into a staging folder (e.g. `C:\Users\obula\Downloads\plantvillage_tomato`), run:

```powershell
cd C:\Users\obula\AgriVision\ai-model
# 1. Preview split plan (dry run)
python prepare_dataset.py --prepare-from "C:\Users\obula\Downloads\plantvillage_tomato" --dry-run

# 2. Safely deduplicate, validate, and split 80% train / 20% val
python prepare_dataset.py --prepare-from "C:\Users\obula\Downloads\plantvillage_tomato" --val-ratio 0.20 --seed 42
```

This ensures:
- All corrupted or unreadable images are skipped.
- Duplicate image files are filtered (only 1 unique image retained).
- Identical images are strictly prevented from appearing in both train and validation sets (zero leakage).
- Existing files are never deleted without explicit action.

---

## 4. Training the Model

Run the training script in PowerShell:

```powershell
cd C:\Users\obula\AgriVision\ai-model
python train.py --epochs 15 --batch-size 32 --lr 0.001
```

This will:
1. Scan all class subfolders in `dataset/train/`.
2. Generate `class_labels.json`.
3. Train MobileNetV3 with cross-entropy loss and data augmentation.
4. Save the best checkpoint to `ai-model/weights/best_model.pth`.

---

## 5. Evaluating the Model

Run the evaluation script against any labeled validation or test dataset:

```powershell
cd C:\Users\obula\AgriVision\ai-model
python evaluate.py --data-dir "C:\Users\obula\AgriVision\dataset\val" --batch-size 16
```

This outputs:
- Sample-level prediction verdicts and Softmax probabilities
- Per-class metrics: **Precision**, **Recall**, **F1-Score**, and **Support**
- Aggregate metrics: **Overall Accuracy**, **Macro Average**, and **Weighted Average**
- A formatted **Confusion Matrix** (actual vs. predicted classes)

---

## 6. Running the FastAPI Inference Service

Start the FastAPI microservice on port **8000**:

```powershell
cd C:\Users\obula\AgriVision\ai-model
python -m uvicorn api:app --host 127.0.0.1 --port 8000 --reload
```

### Endpoints:
- `GET http://127.0.0.1:8000/health`: Service & model weights status.
- `POST http://127.0.0.1:8000/predict`: Run inference on a local image path (`{"imagePath": "..."}`).
- `POST http://127.0.0.1:8000/predict/file`: Multipart image file inference.
- `GET http://127.0.0.1:8000/docs`: Interactive Swagger API documentation.

---

## 7. Standalone CLI Inference

```powershell
cd C:\Users\obula\AgriVision\ai-model
python infer.py "C:\Users\obula\AgriVision\backend\uploads\leaf-sample.jpg"
```
