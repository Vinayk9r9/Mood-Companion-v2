"""Multimodal fusion engine.

Combines facial and voice emotion predictions into a combined mood estimate.
Implements late fusion architecture as specified in the project vision.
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
    """Combine facial and voice predictions into a multimodal mood estimate.

    Uses late fusion architecture considering:
    - Prediction probabilities and confidence scores
    - Input quality
    - Availability of each modality
    - Whether the signals agree or conflict
    - Whether signals are uncertain or insufficient

    Args:
        facial_pred: Facial emotion prediction, or None if unavailable
        voice_pred: Voice emotion prediction, or None if unavailable

    Returns:
        MultimodalFusion result if valid predictions exist, None if insufficient data
    """
    # Count available modalities
    available_modalities = 0
    facial_available = facial_pred is not None
    voice_available = voice_pred is not None

    if facial_available:
        available_modalities += 1
    if voice_available:
        available_modalities += 1

    # Handle cases based on available modalities
    if available_modalities == 0:
        # Both unavailable - return uncertain state
        return None

    if available_modalities == 1:
        # Only one modality available
        if facial_available:
            return _create_fusion_from_single(
                facial_pred,
                source="facial",
                agreement_score=0.5,  # Neutral agreement when only one source
            )
        else:
            return _create_fusion_from_single(
                voice_pred,
                source="voice",
                agreement_score=0.5,
            )

    # Both available - perform fusion
    # Determine primary emotion based on confidence
    facial_confidence = facial_pred.confidence if facial_available else 0.0
    voice_confidence = voice_pred.confidence if voice_available else 0.0

    # Weighted combination: give slight edge to higher confidence
    if facial_confidence > voice_confidence:
        primary_emotion = facial_pred.emotion
        primary_confidence = facial_confidence
        secondary_confidence = voice_confidence
    else:
        primary_emotion = voice_pred.emotion
        primary_confidence = voice_confidence
        secondary_confidence = facial_confidence

    # Calculate agreement: how close the two predictions are
    # Simple approach: if same emotion, full agreement; if different, reduced
    if facial_pred.emotion == voice_pred.emotion:
        agreement_score = 1.0
    else:
        # Check if they're in the same emotional category (positive/negative/neutral)
        primary_category = _get_emotion_category(facial_pred.emotion)
        secondary_category = _get_emotion_category(voice_pred.emotion)
        if primary_category == secondary_category:
            agreement_score = 0.7  # Same category, different specific emotion
        else:
            agreement_score = 0.3  # Different categories (conflict)

    # Calculate combined confidence
    # Base combined confidence on both inputs, reduced by disagreement
    combined_confidence = (facial_confidence + voice_confidence) / 2
    # Reduce by disagreement factor
    disagreement_factor = 1.0 - agreement_score
    combined_confidence = combined_confidence * (1.0 - 0.3 * disagreement_factor)
    # Ensure minimum reasonable confidence
    combined_confidence = max(combined_confidence, 0.1)

    # Determine uncertainty
    uncertainty = (
        available_modalities < 2
        or agreement_score < 0.4
        or combined_confidence < 0.3
    )

    signal_quality = (
        (facial_pred.face_quality if facial_available else 0.0)
        + (voice_pred.audio_quality if voice_available else 0.0)
    ) / (available_modalities * 1.0)
    signal_quality = min(signal_quality, 1.0)

    return MultimodalFusion(
        combined_emotion=primary_emotion,
        combined_confidence=round(combined_confidence, 3),
        facial_prediction=EmotionPrediction(
            emotion=facial_pred.emotion,
            confidence=facial_confidence,
            modality="facial",
            timestamp=facial_pred.timestamp,
        )
        if facial_available
        else EmotionPrediction(
            emotion="unknown",
            confidence=0.0,
            modality="facial",
            timestamp=0.0,
        ),
        voice_prediction=EmotionPrediction(
            emotion=voice_pred.emotion,
            confidence=voice_confidence,
            modality="voice",
            timestamp=voice_pred.timestamp,
        )
        if voice_available
        else EmotionPrediction(
            emotion="unknown",
            confidence=0.0,
            modality="voice",
            timestamp=0.0,
        ),
        agreement_score=round(agreement_score, 3),
        signal_quality=round(signal_quality, 3),
        uncertainty=uncertainty,
    )


def _create_fusion_from_single(
    pred,
    source: str,
    agreement_score: float,
) -> Optional[MultimodalFusion]:
    """Create a fusion result from a single modality."""
    from ..models.emotion import EmotionPrediction

    return MultimodalFusion(
        combined_emotion=pred.emotion,
        combined_confidence=round(pred.confidence, 3),
        facial_prediction=(
            EmotionPrediction(emotion=pred.emotion, confidence=pred.confidence, modality="facial", timestamp=pred.timestamp)
            if source == "facial"
            else EmotionPrediction(emotion="unknown", confidence=0.0, modality="facial", timestamp=0.0)
        ),
        voice_prediction=(
            EmotionPrediction(emotion=pred.emotion, confidence=pred.confidence, modality="voice", timestamp=pred.timestamp)
            if source == "voice"
            else EmotionPrediction(emotion="unknown", confidence=0.0, modality="voice", timestamp=0.0)
        ),
        agreement_score=round(agreement_score, 3),
        signal_quality=round(pred.face_quality if hasattr(pred, 'face_quality') else pred.audio_quality if hasattr(pred, 'audio_quality') else 0.5, 3),
        uncertainty=True,  # Single source is inherently uncertain
    )


def _get_emotion_category(emotion: str) -> str:
    """Categorize an emotion into broader groups."""
    positive_emotions = {"positive", "joy", "excitement", " happiness"}
    negative_emotions = {"negative", "sadness", "anger", "fear", "disgust"}
    neutral_emotions = {"neutral", "calm", "relaxed"}

    if emotion in positive_emotions or emotion in neutral_emotions:
        return "positive" if emotion in positive_emotions else "neutral"
    elif emotion in negative_emotions:
        return "negative"
    return "unknown"