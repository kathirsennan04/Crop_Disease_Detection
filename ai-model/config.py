import os
from pathlib import Path

# Base directories
BASE_DIR = Path(__file__).resolve().parent
WEIGHTS_DIR = BASE_DIR / "weights"
WEIGHTS_PATH = WEIGHTS_DIR / "best_model.pth"
CLASS_LABELS_PATH = BASE_DIR / "class_labels.json"

# Ensure weights directory exists
WEIGHTS_DIR.mkdir(parents=True, exist_ok=True)

# Image preprocessing parameters (Standard ImageNet / PyTorch Vision normalization)
IMAGE_SIZE = (224, 224)
NORM_MEAN = [0.485, 0.456, 0.406]
NORM_STD = [0.229, 0.224, 0.225]

# Supported 8 genuinely available tomato pathology classes from PlantVillage dataset
# 10 supported tomato classes
SUPPORTED_TOMATO_CLASSES = [
    "Tomato___Bacterial_spot",
    "Tomato___Early_blight",
    "Tomato___Late_blight",
    "Tomato___Leaf_Mold",
    "Tomato___Septoria_leaf_spot",
    "Tomato___Spider_mites_Two_spotted_spider_mite",
    "Tomato___Target_Spot",
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "Tomato___Tomato_mosaic_virus",
    "Tomato___healthy",
]

# No unsupported classes currently configured
UNSUPPORTED_TOMATO_CLASSES = []
# Verified plant disease treatments knowledge base (only from reliable agronomic sources)
# When a disease is not in this verified dictionary, the system explicitly returns "Unavailable"
VERIFIED_TREATMENTS = {
    "Tomato___Bacterial_spot": "Apply copper-mancozeb tank mixes preventatively before wet weather. Sanitize field stakes and practice crop rotation, avoiding solanaceous crops for 2 years. Avoid overhead sprinkler irrigation.",
    "Tomato___Early_blight": "Apply copper-based fungicides (e.g., copper hydroxide) at first sign of symptoms. Remove and destroy infected lower leaves. Ensure drip irrigation to avoid wet foliage.",
    "Tomato___Late_blight": "Apply protectant fungicides like chlorothalonil or mancozeb before disease spread. Prune diseased plants immediately and improve field drainage.",
    "Tomato___Leaf_Mold": "Improve greenhouse ventilation and maintain relative humidity below 85%. Prune dense lower foliage to enhance airflow. Apply chlorothalonil or copper soap upon early lesion emergence.",
    "Tomato___Septoria_leaf_spot": "Prune infected lower foliage immediately. Apply protectant fungicides (copper or mancozeb) every 7-10 days in wet conditions. Mulch plant base to prevent rain splash from soil.",
    "Tomato___Spider_mites_Two_spotted_spider_mite": "Introduce predatory mites (Phytoseiulus persimilis). Apply insecticidal soaps, horticultural oil, or neem extract to leaf undersides where colonies shelter. Keep surrounding field dust low.",
    "Tomato___Target_Spot": "Apply protectant or strobilurin fungicides (e.g., azoxystrobin or chlorothalonil). Ensure wider plant spacing for rapid foliage drying and promptly destroy infected crop residue post-harvest.",
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus": "Control silverleaf whitefly vectors using yellow sticky cards and systemic insecticides (imidacloprid or acetamiprid). Immediately rogue and bag infected plants. Use fine insect exclusion netting.",
    "Tomato___Tomato_mosaic_virus": "Sanitize pruning tools with 20% non-fat dry milk or disinfectant. Wash hands thoroughly before handling plants; TMV transmits readily via touch. Rogue and burn symptomatic plants; plant certified virus-free seed.",
    "Tomato___healthy": "Plant foliage is healthy and free of pathogenic lesions. No chemical treatment required. Maintain balanced fertigation, drip irrigation, and regular pest scouting.",
    "Potato___Early_blight": "Maintain balanced plant nutrition with adequate potassium. Apply mancozeb or azoxystrobin spray if lesions exceed threshold.",
    "Potato___Late_blight": "Destroy cull piles and eliminate volunteer potatoes. Apply systemic fungicides like metalaxyl or cymoxanil upon local disease forecast alerts.",
    "Corn_(maize)___Common_rust": "Foliar fungicide application (strobilurin or triazole) is recommended if rust pustules appear before silking stage.",
    "Rice___Brown_spot": "Treat seeds with hot water (53-54°C for 10 min) or fungicide. Ensure balanced fertilization, avoiding excessive nitrogen.",
}

