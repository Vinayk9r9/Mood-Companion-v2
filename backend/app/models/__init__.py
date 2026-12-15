"""Pydantic data models for Mood Companion backend."""

from typing import Optional, List
from pydantic import BaseModel, Field


# Emotion prediction models
class EmotionPrediction(BaseModel):
    """Single emotion prediction from a modality."""

    emotion: str = Field(
        description="Estimated emotion category",
        example="positive",
    )
    confidence: float = Field(
        description="Confidence score 0.0 - 1.0",
        ge=0.0,
        le=1.0,
        example=0.85,
    )
    modality: str = Field(
        description="Source modality",
        example="facial",
    )
    timestamp: float = Field(
        description="Unix timestamp of prediction",
        example=1702934567.892,
    )


class FacialEmotionPrediction(EmotionPrediction):
    """Facial emotion prediction with additional facial quality data."""

    face_quality: float = Field(
        description="Face detection quality 0.0 - 1.0",
        ge=0.0,
        le=1.0,
        example=0.92,
    )
    landmark_count: int = Field(
        description="Number of facial landmarks detected",
        ge=0,
        example=468,
    )


class VoiceEmotionPrediction(EmotionPrediction):
    """Voice emotion prediction with additional audio quality data."""

    audio_quality: float = Field(
        description="Audio segment quality 0.0 - 1.0",
        ge=0.0,
        le=1.0,
        example=0.88,
    )
    speech_duration: float = Field(
        description="Speech segment duration in seconds",
        ge=0,
        example=2.3,
    )


# Multimodal fusion models
class MultimodalFusion(BaseModel):
    """Result of multimodal emotion fusion."""

    combined_emotion: str = Field(
        description="Estimated combined emotion",
        example="positive",
    )
    combined_confidence: float = Field(
        description="Combined confidence 0.0 - 1.0",
        ge=0.0,
        le=1.0,
        example=0.78,
    )
    facial_prediction: EmotionPrediction
    voice_prediction: EmotionPrediction
    agreement_score: float = Field(
        description="How well facial and voice predictions agree 0.0 - 1.0",
        ge=0.0,
        le=1.0,
        example=0.82,
    )
    signal_quality: float = Field(
        description="Overall input quality 0.0 - 1.0",
        ge=0.0,
        le=1.0,
        example=0.88,
    )
    uncertainty: bool = Field(
        description="Whether the fusion result is uncertain",
        example=False,
    )


# Recommendation models
class RecommendationRequest(BaseModel):
    """Request for content recommendations."""

    content_type: str = Field(
        description="Type of content",
        example="movies",
    )
    mood: str = Field(
        description="Current mood context",
        example="positive",
        nullable=True,
    )
    limit: int = Field(
        description="Maximum number of recommendations",
        ge=1,
        le=50,
        example=5,
    )


class MovieRecommendation(BaseModel):
    """Single movie recommendation."""

    title: str = Field(description="Movie title", example="The Grand Budapest Hotel")
    genre: str = Field(description="Genre", example="Comedy")
    reason: str = Field(description="Why recommended", example="Uplifting for positive mood")
    confidence: float = Field(description="Recommendation confidence 0.0 - 1.0", ge=0.0, le=1.0, example=0.85)


class RecommendationResponse(BaseModel):
    """Response with content recommendations."""

    content_type: str = Field(description="Type of content requested")
    mood_context: str = Field(description="Mood used for recommendations", example="positive")
    recommendations: list[MovieRecommendation] = Field(description="List of recommendations", default=[])
    generated_at: float = Field(description="Timestamp of generation", example=1702934567.892)


# API response models
class HealthResponse(BaseModel):
    """Health check response."""

    status: str = Field(description="Service status", example="ok")
    service: str = Field(description="Service name", example="mood-companion-api")
    version: str = Field(description="API version", example="0.1.0")


class ErrorResponse(BaseModel):
    """Error response model."""

    detail: str = Field(description="Error description")


# Preference profile model (from preferences.py)
from .preferences import PreferenceProfile

# Chat models
class ChatRequest(BaseModel):
    """Request for AI chat."""

    message: str = Field(description="User message", example="Hello, how are you?")
    mood: Optional[str] = Field(
        description="Current mood context",
        example="positive",
        default=None,
    )
    conversationId: Optional[str] = Field(
        description="Conversation ID for continuity",
        example="conv_123",
        default=None,
    )


class ChatResponse(BaseModel):
    """Response from AI chat."""

    response: str = Field(description="AI response", example="I'm doing well!")
    newMood: Optional[str] = Field(
        description="Potentially updated mood state",
        example="positive",
        default=None,
    )
    conversationId: str = Field(description="Conversation ID", example="conv_123")
    requiresFollowUp: bool = Field(
        description="Whether AI asks a follow-up question",
        example=True,
    )
    recommendations: List[dict] = Field(
        default_factory=list,
        description="Optional ranked content recommendations returned with the reply",
    )


# Mood state models
class MoodState(BaseModel):
    """Current mood state estimation."""

    emotion: str = Field(description="Estimated emotion", example="positive")
    confidence: float = Field(description="Estimation confidence 0.0 - 1.0", ge=0.0, le=1.0)
    uncertainty: bool = Field(description="Whether mood estimate is uncertain", example=False)
    source: str = Field(description="Primary source of emotion data", example="multimodal")