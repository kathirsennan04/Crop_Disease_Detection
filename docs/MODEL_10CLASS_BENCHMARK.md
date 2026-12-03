# AgriVision 10-Class Disease Detection Benchmark Report

## 1. Executive Summary

The deep learning pipeline for plant leaf disease diagnosis has been upgraded from the preliminary 8-class model to the complete **10-class PlantVillage tomato benchmark**. 

By employing **exact class-name head alignment** with **phased warmup fine-tuning** and **class-balanced loss reweighting**, the model achieved:
- **Overall Validation Accuracy**: **98.14%** (improved from 93.94% on the prior 8-class model)
- **Macro Average F1-Score**: **0.9789**
- **Weighted Average F1-Score**: **0.9813**
- **Validation Dataset Size**: 2,907 verified images (zero data leakage from the 11,649 training images)

---

## 2. Supported Pathology Classes

| Class Index | Class Name | Common Name | Agronomic Actionability |
| :---: | :--- | :--- | :--- |
| **0** | `Tomato___Bacterial_spot` | Bacterial Spot | Copper-mancozeb sprays, sanitize stakes, avoid overhead irrigation |
| **1** | `Tomato___Early_blight` | Early Blight | Copper hydroxide fungicide, prune lower infected leaves |
| **2** | `Tomato___Late_blight` | Late Blight | Protectant chlorothalonil / mancozeb, cull symptomatic plants |
| **3** | `Tomato___Leaf_Mold` | Leaf Mold | Improve greenhouse ventilation (<85% RH), apply chlorothalonil |
| **4** | `Tomato___Septoria_leaf_spot` | Septoria Leaf Spot | Prune lower foliage, apply protectant fungicide, mulch soil |
| **5** | `Tomato___Spider_mites_Two_spotted_spider_mite` | Spider Mites | Horticultural oil, insecticidal soap, predatory mites |
| **6** | `Tomato___Target_Spot` | Target Spot | Strobilurin / azoxystrobin fungicide, increase plant spacing |
| **7** | `Tomato___Tomato_Yellow_Leaf_Curl_Virus` | Yellow Leaf Curl Virus | Vector control (whitefly sticky cards), rogue infected plants |
| **8** | `Tomato___Tomato_mosaic_virus` | Mosaic Virus *(New)* | Sanitize pruning tools with milk solution, rogue & burn |
| **9** | `Tomato___healthy` | Healthy Foliage *(New)* | Balanced fertigation, regular scouting, zero chemical fungicide |

---

## 3. Per-Class Benchmark Performance

Evaluated strictly on the 2,907 independent validation samples:

| Pathology Class | Precision | Recall | F1-Score | Support (Samples) |
| :--- | :---: | :---: | :---: | :---: |
| `Tomato___Bacterial_spot` | 96.79% | 99.29% | 0.9803 | 425 |
| `Tomato___Early_blight` | 97.30% | 90.00% | 0.9351 | 200 |
| `Tomato___Late_blight` | 97.64% | 98.16% | 0.9790 | 380 |
| `Tomato___Leaf_Mold` | 98.43% | 98.95% | 0.9869 | 190 |
| `Tomato___Septoria_leaf_spot` | **100.00%** | 97.74% | 0.9886 | 354 |
| `Tomato___Spider_mites_Two_spotted_spider_mite` | 97.10% | **100.00%** | 0.9853 | 335 |
| `Tomato___Target_Spot` | 97.48% | 96.79% | 0.9713 | 280 |
| `Tomato___Tomato_Yellow_Leaf_Curl_Virus` | 99.38% | 99.38% | 0.9938 | 641 |
| `Tomato___Tomato_mosaic_virus` *(Minority)* | 98.65% | 98.65% | 0.9865 | 74 |
| `Tomato___healthy` *(Minority)* | 96.55% | **100.00%** | 0.9825 | 28 |
| **Overall Model Benchmark** | **98.15% (Weighted)** | **98.14%** | **0.9813 (Weighted)** | **2,907** |

---

## 4. Confusion Matrix

Rows represent ground-truth classes; columns represent predicted classes:

```text
Actual \ Predicted                [0]   [1]   [2]   [3]   [4]   [5]   [6]   [7]   [8]   [9]
Tomato___Bacterial_spot           422     0     0     0     0     0     0     3     0     0
Tomato___Early_blight               4   180     8     0     0     1     7     0     0     0
Tomato___Late_blight                0     5   373     1     0     0     0     0     0     1
Tomato___Leaf_Mold                  0     0     0   188     0     1     0     1     0     0
Tomato___Septoria_leaf_spot         4     0     0     2   346     1     0     0     1     0
Tomato___Spider_mites               0     0     0     0     0   335     0     0     0     0
Tomato___Target_Spot                5     0     0     0     0     4   271     0     0     0
Tomato___Tomato_Yellow_Leaf_Curl    1     0     1     0     0     2     0   637     0     0
Tomato___Tomato_mosaic_virus        0     0     0     0     0     1     0     0    73     0
Tomato___healthy                    0     0     0     0     0     0     0     0     0    28
```

---

## 5. System Architecture & End-to-End Status

- **AI Microservice**: FastAPI running at `http://127.0.0.1:8000` with live health monitoring and auto-reload.
- **Backend API**: Node.js / Express running at `http://localhost:5000` connected to MongoDB Atlas.
- **Frontend Web App**: React / Vite running at `http://localhost:5173` with real-time health telemetry and responsive UI.
