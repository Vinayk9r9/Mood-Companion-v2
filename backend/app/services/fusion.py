"""Multimodal fusion engine.

Combines facial and voice emotion predictions into a combined mood estimate.
"""

from typing import Optional

from ..models import (
    EmotionPrediction,
    FacialEmotionPrediction,
    VoiceEmotionPrediction,
    MultimodalFusion,
)


def fuse_emotions(
    facial_pred: Optional[FacialEmotionPrediction],
    voice_pred: Optional[VoiceEmotionPrediction],
) -> Optional[MultimodalFusion]:
    """Combine available facial and voice predictions using late fusion."""
    facial_available = facial_pred is not None
    voice_available = voice_pred is not None
    available_modalities = int(facial_available) + int(voice_available)

    if available_modalities == 0:
        return None

    if available_modalities == 1:
        if facial_available:
            return _create_fusion_from_single(facial_pred, "facial")
        return _create_fusion_from_single(voice_pred, "voice")

    facial_confidence = facial_pred.confidence
    voice_confidence = voice_pred.confidence
    primary_emotion = (
        facial_pred.emotion
        if facial_confidence > voice_confidence
        else voice_pred.emotion
    )

    if facial_pred.emotion == voice_pred.emotion:
        agreement_score = 1.0
    elif _get_emotion_category(facial_pred.emotion) == _get_emotion_category(voice_pred.emotion):
        agreement_score = 0.7
    else:
        agreement_score = 0.3

    combined_confidence = (facial_confidence + voice_confidence) / 2
    combined_confidence *= 1.0 - 0.3 * (1.0 - agreement_score)
    combined_confidence = max(combined_confidence, 0.1)

    signal_quality = (facial_pred.face_quality + voice_pred.audio_quality) / 2
    signal_quality = min(signal_quality, 1.0)

    return MultimodalFusion(
        combined_emotion=primary_emotion,
        combined_confidence=round(combined_confidence, 3),
        facial_prediction=EmotionPrediction(
            emotion=facial_pred.emotion,
            confidence=facial_confidence,
            modality="facial",
            timestamp=facial_pred.timestamp,
        ),
        voice_prediction=EmotionPrediction(
            emotion=voice_pred.emotion,
            confidence=voice_confidence,
            modality="voice",
            timestamp=voice_pred.timestamp,
        ),
        agreement_score=round(agreement_score, 3),
        signal_quality=round(signal_quality, 3),
        uncertainty=agreement_score < 0.4 or combined_confidence < 0.3,
    )


def _create_fusion_from_single(pred, source: str) -> MultimodalFusion:
    """Create an explicitly uncertain result from one available modality."""
    facial_prediction = (
        EmotionPrediction(
            emotion=pred.emotion,
            confidence=pred.confidence,
            modality="facial",
            timestamp=pred.timestamp,
        )
        if source == "facial"
        else EmotionPrediction(
            emotion="unknown",
            confidence=0.0,
            modality="facial",
            timestamp=0.0,
        )
    )
    voice_prediction = (
        EmotionPrediction(
            emotion=pred.emotion,
            confidence=pred.confidence,
            modality="voice",
            timestamp=pred.timestamp,
        )
        if source == "voice"
        else EmotionPrediction(
            emotion="unknown",
            confidence=0.0,
            modality="voice",
            timestamp=0.0,
        )
    )
    quality = (
        pred.face_quality
        if source == "facial"
        else pred.audio_quality
    )

    return MultimodalFusion(
        combined_emotion=pred.emotion,
        combined_confidence=round(pred.confidence, 3),
        facial_prediction=facial_prediction,
        voice_prediction=voice_prediction,
        agreement_score=0.5,
        signal_quality=round(min(quality, 1.0), 3),
        uncertainty=True,
    )


def _get_emotion_category(emotion: str) -> str:
    """Map detailed model labels to broad categories for cross-modal comparison."""
    normalized = emotion.strip().lower()
    positive_emotions = {"positive", "joy", "happiness", "happy", "excitement"}
    negative_emotions = {
        "negative", "sadness", "anger", "fear", "disgust", "contempt"
    }
    neutral_emotions = {"neutral", "calm", "relaxed"}

    if normalized in positive_emotions:
        return "positive"
    if normalized in negative_emotions:
        return "negative"
    if normalized in neutral_emotions:
        return "neutral"
    return "unknown"
