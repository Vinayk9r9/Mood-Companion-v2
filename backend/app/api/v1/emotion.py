"""Emotion recognition endpoints for Mood Companion API."""
import base64
import binascii
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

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

router = APIRouter(prefix="/v1", tags=["emotion"])


class FacialAnalysisRequest(BaseModel):
    frame_data: str = Field(min_length=1, description="Base64-encoded JPEG frame")
    model: str = "default"


class VoiceAnalysisRequest(BaseModel):
    audio_data: str = Field(min_length=1, description="Base64-encoded audio segment")
    sample_rate: int = Field(default=16000, ge=8000, le=48000)


@router.post("/emotion/facial", response_model=FacialEmotionPrediction)
async def analyze_facial_emotion_endpoint(request: FacialAnalysisRequest) -> FacialEmotionPrediction:
    """Analyze a base64-encoded camera frame."""
    try:
        frame_bytes = base64.b64decode(request.frame_data, validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(status_code=400, detail="frame_data must be valid base64")
    if not frame_bytes:
        raise HTTPException(status_code=400, detail="frame_data cannot be empty")

    prediction = analyze_facial_emotion(frame_bytes, request.model)
    if prediction is None:
        raise HTTPException(
            status_code=503,
            detail="Facial analysis unavailable: model not loaded, invalid frame, or no usable face detected",
        )
    return prediction


@router.get("/emotion/facial/available")
async def facial_model_available() -> dict:
    available = facial_is_available()
    return {
        "model": "EmotiEffLib-ONNX",
        "available": available,
        "message": "Facial analysis model ready" if available else "Facial analysis model or dependencies unavailable",
    }


@router.post("/emotion/voice", response_model=VoiceEmotionPrediction)
async def analyze_voice_emotion_endpoint(request: VoiceAnalysisRequest) -> VoiceEmotionPrediction:
    """Analyze a base64-encoded audio segment."""
    try:
        audio_bytes = base64.b64decode(request.audio_data, validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(status_code=400, detail="audio_data must be valid base64")
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="audio_data cannot be empty")

    prediction = analyze_voice_emotion(audio_bytes, request.sample_rate)
    if prediction is None:
        raise HTTPException(status_code=503, detail="Voice emotion model unavailable")
    return prediction


@router.get("/emotion/voice/available")
async def voice_model_available() -> dict:
    available = voice_is_available()
    return {
        "model": "stub",
        "available": available,
        "message": "Voice analysis service ready" if available else "Voice emotion model not installed",
    }


@router.post("/emotion/fuse", response_model=MultimodalFusion)
async def fuse_emotions_endpoint(
    facial_prediction: Optional[FacialEmotionPrediction] = None,
    voice_prediction: Optional[VoiceEmotionPrediction] = None,
) -> MultimodalFusion:
    fusion_result = fuse_emotions(facial_prediction, voice_prediction)
    if fusion_result is not None:
        return fusion_result

    return MultimodalFusion(
        combined_emotion="unknown",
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


@router.get("/mood/current", response_model=MoodState)
async def get_current_mood() -> MoodState:
    """Return an uncertain state until real-time predictions are available."""
    return MoodState(
        emotion="unknown",
        confidence=0.0,
        uncertainty=True,
        source="pending",
    )
