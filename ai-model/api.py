import os
import shutil
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, UploadFile, File, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import json
import torch
from config import WEIGHTS_PATH, CLASS_LABELS_PATH
from infer import run_inference, check_model_availability

app = FastAPI(
    title="AgriVision AI Inference Service",
    description="PyTorch plant disease detection microservice for AgriVision project",
    version="1.0.0",
)

# Enable CORS for local dev communication
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class PredictRequest(BaseModel):
    image_path: str = Field(..., alias="imagePath", description="Local file path to the plant leaf image")

    class Config:
        populate_by_name = True

@app.get("/")
def root():
    return {
        "service": "AgriVision AI Inference Service",
        "status": "online",
        "documentation": "/docs",
        "health": "/health",
        "predictEndpoint": "/predict",
    }

@app.get("/health")
def health_check():
    """
    Returns AI microservice health, PyTorch environment, and model weights status.
    """
    availability = check_model_availability()
    labels = []
    if availability["labels_exist"]:
        try:
            with open(CLASS_LABELS_PATH, "r", encoding="utf-8") as f:
                labels = json.load(f)
        except Exception:
            pass

    return {
        "status": "healthy",
        "service": "AgriVision AI Engine",
        "model_loaded": availability["is_ready"],
        "device": "cuda" if torch.cuda.is_available() else "cpu",
        "num_classes": len(labels),
        "classes": labels,
        "modelStatus": {
            "isReady": availability["is_ready"],
            "weightsExist": availability["weights_exist"],
            "labelsExist": availability["labels_exist"],
            "weightsPath": availability["weights_path"],
            "labelsPath": availability["labels_path"],
        },
    }

@app.post("/predict")
def predict_from_path(payload: PredictRequest):
    """
    Runs actual PyTorch inference on an image file path.
    Never fabricates a prediction if model weights are missing.
    """
    result = run_inference(payload.image_path)

    if not result.get("success"):
        error_code = result.get("error_code")
        if error_code == "model_not_trained":
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=result,
            )
        elif error_code == "image_not_found":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=result,
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=result,
            )

    return result

@app.post("/predict/file")
async def predict_from_file(image: UploadFile = File(...)):
    """
    Directly upload an image file to the AI service for inference.
    """
    temp_dir = Path(__file__).resolve().parent / "temp_inference"
    temp_dir.mkdir(parents=True, exist_ok=True)
    temp_file = temp_dir / image.filename

    try:
        with open(temp_file, "wb") as buffer:
            shutil.copyfileobj(image.file, buffer)

        result = run_inference(str(temp_file))

        if not result.get("success"):
            error_code = result.get("error_code")
            if error_code == "model_not_trained":
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail=result,
                )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=result,
            )

        return result
    finally:
        if temp_file.exists():
            try:
                temp_file.unlink()
            except Exception:
                pass
