import torch
import torch.nn as nn
from torchvision import models

def build_model(num_classes: int = 10, pretrained: bool = False) -> nn.Module:
    """
    Builds a lightweight, transfer-learning image classification model
    based on MobileNetV3-Small for plant disease detection.
    """
    weights = models.MobileNet_V3_Small_Weights.DEFAULT if pretrained else None
    model = models.mobilenet_v3_small(weights=weights)

    # Replace classifier head for AgriVision class labels
    in_features = model.classifier[3].in_features
    model.classifier[3] = nn.Sequential(
        nn.Dropout(p=0.2),
        nn.Linear(in_features, num_classes)
    )
    return model
