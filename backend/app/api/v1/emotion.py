"""Emotion recognition endpoints for Mood Companion API."""

from fastapi import APIRouter, Body, HTTPException
from typing import Optional
from app.models import (
    EmotionPrediction,
    FacialEmotionPrediction,
    VoiceEmotionPrediction,
    MultimodalFusion,
    MoodState,
)
from app.services.facial import analyze_facial_emotion, is_model_available as facial_is_available
from app.services.voice import analyze_voice_emotion, is_model_available as voice_is_available
from app.services.fusion import fuse_emotions
from app.config import settings

router = APIRouter(prefix="/v1", tags=["emotion"])


@router.post(
    "/emotion/facial",
    response_model=FacialEmotionPrediction,
    summary="Analyze facial emotion from frame data",
)
async def analyze_facial_emotion_endpoint(
    frame_data: bytes = Body(
        ...,
        media_type="application/json",
        description="Raw camera frame bytes",
    ),
) -> FacialEmotionPrediction:
    """Analyze facial emotion from camera frame data.

    Uses the installed facial emotion recognition model.
    Returns emotion prediction with confidence and quality metrics.
    """
    prediction = analyze_facial_emotion(frame_data)
    if prediction is None:
        raise HTTPException(
            status_code=503,
            detail="Facial emotion model unavailable",
        )
    return prediction


@router.get(
    "/emotion/facial/available",
    summary="Check if facial emotion model is available",
)
async def facial_model_available() -> dict:
    """Check if the facial emotion recognition model is available."""
    available = facial_is_available()
    return {
        "model": "libreface",
        "available": available,
        "message": "Facial emotion model ready" if available else "Facial emotion model not installed",
    }


@router.post(
    "/emotion/voice",
    response_model=VoiceEmotionPrediction,
    summary="Analyze voice emotion from audio data",
)
async def analyze_voice_emotion_endpoint(
    audio_data: bytes = Body(
        ...,
        media_type="application/json",
        description="Raw audio bytes from microphone",
    ),
    sample_rate: int = Body(
        16000,
        ge=8000,
        le=48000,
        description="Audio sampling rate in Hz",
    ),
) -> VoiceEmotionPrediction:
    """Analyze voice emotion from microphone audio data.

    Uses the installed voice emotion recognition model.
    Returns emotion prediction with confidence and audio quality metrics.
    """
    prediction = analyze_voice_emotion(audio_data, sample_rate)
    if prediction is None:
        raise HTTPException(
            status_code=503,
            detail="Voice emotion model unavailable",
        )
    return prediction


@router.get(
    "/emotion/voice/available",
    summary="Check if voice emotion model is available",
)
async def voice_model_available() -> dict:
    """Check if the voice emotion recognition model is available."""
    available = voice_is_available()
    return {
        "model": "wav2vec2-emotion-recognition",
        "available": available,
        "message": "Voice emotion model ready" if available else "Voice emotion model not installed",
    }


@router.post(
    "/emotion/fuse",
    response_model=MultimodalFusion,
    summary="Multimodal emotion fusion",
)
async def fuse_emotions_endpoint(
    facial_prediction: Optional[FacialEmotionPrediction] = Body(
        None,
        description="Facial emotion prediction from client or previous analysis",
    ),
    voice_prediction: Optional[VoiceEmotionPrediction] = Body(
        None,
        description="Voice emotion prediction from client or previous analysis",
    ),
) -> MultimodalFusion:
    """Combine facial and voice predictions into a multimodal mood estimate.

    Uses late fusion architecture considering:
    - Prediction probabilities and confidence scores
    - Input quality and availability
    - Whether signals agree or conflict
    - Uncertainty handling for insufficient or conflicting data
    """
    fusion_result = fuse_emotions(facial_prediction, voice_prediction)
    if fusion_result is None:
        # Return uncertain state rather than error
        from app.models import MultimodalFusion as FusionModel

        return FusionModel(
            combined_emotion="uncertain",
            combined_confidence=0.0,
            facial_prediction=EmotionPrediction(
                emotion="unknown", confidence=0.0, modality="facial", timestamp=0.0
            ),
            voice_prediction=EmotionPrediction(
                emotion="unknown", confidence=0.0, modality="voice", timestamp=0.0
            ),
            agreement_score=0.0,
            signal_quality=0.0,
            uncertainty=True,
        )
    return fusion_result


@router.get("/mood/current", response_model=MoodState, summary="Get current mood state")
async def get_current_mood() -> MoodState:
    """Get the current estimated mood state.

    Combines available facial and voice emotion predictions
    through the multimodal fusion engine.
    """
    # In a full implementation, would pull from latest analysis
    # For now, return a default uncertain state
    from app.models import MoodState as MoodModel

    return MoodModel(
        emotion="uncertain",
        confidence=0.0,
        uncertainty=True,
        source="pending",
    )