import os
import sys
import json
import logging
from pathlib import Path
from typing import Dict, Any, Optional

import torch
from torchvision import transforms
from PIL import Image, UnidentifiedImageError

from config import (
    WEIGHTS_PATH,
    CLASS_LABELS_PATH,
    IMAGE_SIZE,
    NORM_MEAN,
    NORM_STD,
    VERIFIED_TREATMENTS,
    UNSUPPORTED_TOMATO_CLASSES,
)
from model import build_model

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("AgriVision-Infer")

# Standard evaluation preprocessing pipeline
preprocess = transforms.Compose([
    transforms.Resize(256),
    transforms.CenterCrop(IMAGE_SIZE),
    transforms.ToTensor(),
    transforms.Normalize(mean=NORM_MEAN, std=NORM_STD),
])

_cached_model: Optional[torch.nn.Module] = None
_cached_labels: Optional[list] = None
_device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

def check_model_availability() -> Dict[str, Any]:
    """
    Verifies if trained weights and label definitions exist on disk.
    """
    weights_exist = WEIGHTS_PATH.exists()
    labels_exist = CLASS_LABELS_PATH.exists()

    return {
        "weights_path": str(WEIGHTS_PATH),
        "weights_exist": weights_exist,
        "labels_path": str(CLASS_LABELS_PATH),
        "labels_exist": labels_exist,
        "is_ready": weights_exist and labels_exist,
    }

def load_inference_artifacts():
    """
    Loads model weights and class labels into memory if available.
    """
    global _cached_model, _cached_labels

    if _cached_model is not None and _cached_labels is not None:
        return _cached_model, _cached_labels

    status = check_model_availability()
    if not status["is_ready"]:
        missing = []
        if not status["weights_exist"]:
            missing.append(f"Model weights file '{WEIGHTS_PATH.name}' (train first or supply weights)")
        if not status["labels_exist"]:
            missing.append(f"Class labels file '{CLASS_LABELS_PATH.name}'")
        raise FileNotFoundError(
            f"Model artifacts not found: {', '.join(missing)}."
        )

    with open(CLASS_LABELS_PATH, "r", encoding="utf-8") as f:
        _cached_labels = json.load(f)

    model = build_model(num_classes=len(_cached_labels), pretrained=False)
    state_dict = torch.load(WEIGHTS_PATH, map_location=_device)
    model.load_state_dict(state_dict)
    model.to(_device)
    model.eval()

    _cached_model = model
    logger.info("Successfully loaded trained model with %d classes on %s", len(_cached_labels), _device)
    return _cached_model, _cached_labels

def parse_class_label(raw_label: str) -> Dict[str, str]:
    """
    Parses standard dataset class names like 'Tomato___Early_blight' into
    human-readable crop name and disease name.
    """
    if "___" in raw_label:
        parts = raw_label.split("___")
        crop = parts[0].replace("_", " ").strip()
        disease = parts[1].replace("_", " ").strip()
        return {"cropName": crop, "predictedDisease": disease}
    elif "__" in raw_label:
        parts = raw_label.split("__")
        return {"cropName": parts[0].replace("_", " ").strip(), "predictedDisease": parts[1].replace("_", " ").strip()}
    else:
        return {"cropName": "Unknown Crop", "predictedDisease": raw_label.replace("_", " ").strip()}

def run_inference(image_path: str) -> Dict[str, Any]:
    """
    Executes actual PyTorch model inference on a plant leaf image.
    Never fabricates prediction or confidence values.
    """
    # 1. Validate image file existence
    img_file = Path(image_path)
    if not img_file.exists() or not img_file.is_file():
        return {
            "success": False,
            "error_code": "image_not_found",
            "message": f"Input image does not exist at path: '{image_path}'",
        }

    # 2. Check if trained model is available
    status = check_model_availability()
    if not status["is_ready"]:
        return {
            "success": False,
            "error_code": "model_not_trained",
            "message": (
                f"Model weights file '{WEIGHTS_PATH}' not found. "
                "No trained weights exist yet. Please train the model using train.py "
                "or place trained weights in the ai-model/weights directory before attempting inference."
            ),
            "model_loaded": False,
            "artifacts_status": status,
        }

    # 3. Load model and labels
    try:
        model, class_labels = load_inference_artifacts()
    except Exception as e:
        return {
            "success": False,
            "error_code": "model_load_failure",
            "message": f"Failed loading model weights: {str(e)}",
            "model_loaded": False,
        }

    # 4. Open and preprocess image
    try:
        image = Image.open(img_file).convert("RGB")
    except UnidentifiedImageError:
        return {
            "success": False,
            "error_code": "invalid_image_format",
            "message": "The file is not a valid or readable image.",
        }
    except Exception as e:
        return {
            "success": False,
            "error_code": "image_read_error",
            "message": f"Error reading image: {str(e)}",
        }

    # 5. Execute forward pass with PyTorch
    try:
        input_tensor = preprocess(image).unsqueeze(0).to(_device)
        with torch.no_grad():
            outputs = model(input_tensor)
            probabilities = torch.softmax(outputs, dim=1)[0]
            top_prob, top_idx = torch.topk(probabilities, k=1)

            predicted_idx = top_idx.item()
            confidence_pct = round(top_prob.item() * 100, 2)
            raw_class_label = class_labels[predicted_idx]

        # Log detailed diagnostic telemetry (Requirement 5)
        raw_logits_list = [round(x, 4) for x in outputs[0].tolist()]
        probs_dict = {
            class_labels[i]: round(probabilities[i].item() * 100, 2)
            for i in range(len(class_labels))
        }
        logger.info("--- PyTorch Inference Log ---")
        logger.info("Image: %s | Dimensions: %s | Mode: %s", img_file.name, image.size, image.mode)
        logger.info("Raw model logits (shape %s): %s", list(outputs.shape), raw_logits_list)
        logger.info("Softmax probabilities: %s", probs_dict)
        logger.info(
            "Selected prediction: index=%d, label='%s', confidence=%.2f%%",
            predicted_idx,
            raw_class_label,
            confidence_pct
        )
        logger.info("-----------------------------")

        parsed = parse_class_label(raw_class_label)
        treatment = VERIFIED_TREATMENTS.get(
            raw_class_label,
            "Unavailable (Consult local agricultural extension officer for verified field treatment)"
        )

        is_uncertain = confidence_pct < 60.0

        return {
            "success": True,
            "model_loaded": True,
            "rawClass": raw_class_label,
            "cropName": parsed["cropName"],
            "predictedDisease": parsed["predictedDisease"],
            "confidence": confidence_pct,
            "isUncertain": is_uncertain,
            "severity": "unknown",  # Model does not predict severity; unassessed
            "treatmentRecommendation": treatment,
            "source": "ai_model",
            "isTestRecord": False,
            "diagnostics": {
                "predictedIndex": predicted_idx,
                "rawLogits": raw_logits_list,
                "classProbabilities": probs_dict,
                "supportedClasses": class_labels,
                "unsupportedClasses": UNSUPPORTED_TOMATO_CLASSES,
                "uncertaintyThreshold": 60.0,
            },
        }
    except Exception as e:
        return {
            "success": False,
            "error_code": "inference_error",
            "message": f"Error during model computation: {str(e)}",
        }

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({
            "success": False,
            "message": "Usage: python infer.py <path_to_leaf_image>"
        }, indent=2))
        sys.exit(1)

    result = run_inference(sys.argv[1])
    print(json.dumps(result, indent=2))
