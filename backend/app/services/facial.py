"""Facial emotion inference using EmotiEffLib with ONNX Runtime.

The camera frame is decoded and a frontal face crop is selected before emotion
classification. The recognizer is initialized lazily and reused between frames.
"""

from functools import lru_cache
import time
from typing import Optional

import cv2
import numpy as np

from ..models import FacialEmotionPrediction

MODEL_NAME = "enet_b0_8_best_vgaf"
SUPPORTED_MODEL_NAMES = {"default", MODEL_NAME}

# EmotiEffLib expects an RGB face crop; face detection is handled separately.
EMOTION_LABELS = {
    "anger": "anger",
    "contempt": "contempt",
    "disgust": "disgust",
    "fear": "fear",
    "happiness": "joy",
    "neutral": "neutral",
    "sadness": "sadness",
    "surprise": "surprise",
}


@lru_cache(maxsize=1)
def _get_recognizer():
    """Load the ONNX recognizer once per backend process."""
    from emotiefflib.facial_analysis import EmotiEffLibRecognizer

    return EmotiEffLibRecognizer(
        engine="onnx",
        model_name=MODEL_NAME,
    )


@lru_cache(maxsize=1)
def _get_face_detector():
    """Create OpenCV's bundled frontal-face detector once."""
    cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    detector = cv2.CascadeClassifier(cascade_path)
    if detector.empty():
        raise RuntimeError("OpenCV frontal-face detector could not be loaded")
    return detector


def analyze_facial_emotion(
    frame_data: bytes,
    model_name: str = "default",
) -> Optional[FacialEmotionPrediction]:
    """Estimate facial expression from an encoded camera frame.

    Returns None when the model cannot be loaded, the image is invalid, or no
    usable frontal face is detected. It never fabricates a neutral prediction.
    """
    if model_name not in SUPPORTED_MODEL_NAMES or not frame_data:
        return None

    try:
        encoded = np.frombuffer(frame_data, dtype=np.uint8)
        frame = cv2.imdecode(encoded, cv2.IMREAD_COLOR)
        if frame is None or frame.size == 0:
            return None

        height, width = frame.shape[:2]
        if height < 80 or width < 80:
            return None

        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        faces = _get_face_detector().detectMultiScale(
            gray,
            scaleFactor=1.1,
            minNeighbors=5,
            minSize=(60, 60),
        )
        if len(faces) == 0:
            return None

        # Use the largest detected face to avoid classifying background faces.
        x, y, face_width, face_height = max(
            faces,
            key=lambda face: int(face[2]) * int(face[3]),
        )
        face_bgr = frame[y : y + face_height, x : x + face_width]
        if face_bgr.size == 0:
            return None

        face_rgb = cv2.cvtColor(face_bgr, cv2.COLOR_BGR2RGB)
        recognizer = _get_recognizer()
        labels, probabilities = recognizer.predict_emotions(
            face_rgb,
            logits=False,
        )

        if not labels or probabilities is None or len(probabilities) == 0:
            return None

        scores = np.asarray(probabilities[0], dtype=np.float64).reshape(-1)
        if scores.size == 0 or not np.all(np.isfinite(scores)):
            return None

        best_index = int(np.argmax(scores))
        raw_label = str(labels[0]).strip().lower()
        emotion = EMOTION_LABELS.get(raw_label)
        if emotion is None:
            return None

        confidence = float(np.clip(scores[best_index], 0.0, 1.0))

        # This is a coarse input-quality indicator, not a calibrated confidence:
        # larger, sharper face crops generally provide more usable image detail.
        face_area_ratio = (face_width * face_height) / float(width * height)
        face_size_quality = min(1.0, face_area_ratio / 0.15)
        sharpness = float(cv2.Laplacian(gray[y : y + face_height, x : x + face_width], cv2.CV_64F).var())
        sharpness_quality = min(1.0, sharpness / 100.0)
        face_quality = float(np.sqrt(face_size_quality * sharpness_quality))

        return FacialEmotionPrediction(
            emotion=emotion,
            confidence=confidence,
            modality="facial",
            timestamp=time.time(),
            face_quality=face_quality,
            # Haar face detection does not calculate facial landmarks.
            landmark_count=0,
        )
    except (ImportError, OSError, RuntimeError, ValueError, cv2.error):
        return None


def is_model_available(model_name: str = "default") -> bool:
    """Return whether the configured ONNX model can be initialized."""
    if model_name not in SUPPORTED_MODEL_NAMES:
        return False
    try:
        _get_face_detector()
        _get_recognizer()
        return True
    except (ImportError, OSError, RuntimeError, ValueError):
        return False
