"""Recommendation endpoints for Mood Companion.

Handles movies, music, and activities recommendations with mood-aware ranking
and user preference integration.

Critical: Do not force recommendations when mood estimate is uncertain.
"""

from fastapi import APIRouter, Query
from typing import Optional, List

from app.models import PreferenceProfile, MovieRecommendation, RecommendationResponse
from app.services.recommendation_service import (
    rank_movies,
    rank_music,
    rank_activities,
    update_preferences_from_feedback,
)
from app.config import settings
import time


router = APIRouter(prefix="/v1", tags=["recommendations"])


def _get_preferences() -> PreferenceProfile:
    """Load preference profile from storage.

    In production, this would load from a database.
    For now, uses a simple in-memory approach with
    fallback to defaults.
    """
    # Try to load from... in a full implementation, a DB
    # For now, return default preferences
    return PreferenceProfile()


@router.get(
    "/recommendations/movies",
    response_model=RecommendationResponse,
    summary="Get movie recommendations",
)
async def get_movie_recommendations(
    mood: Optional[str] = Query(
        None,
        description="Current mood context for recommendations",
        example="positive",
    ),
    mood_uncertainty: bool = Query(
        False,
        description="Whether the mood estimate is uncertain",
        example=False,
    ),
    limit: int = Query(
        5,
        ge=1,
        le=20,
        description="Maximum number of recommendations",
    ),
    context: Optional[str] = Query(
        None,
        description="Recommendation context (e.g., 'after_work', 'weekend', 'study')",
    ),
) -> RecommendationResponse:
    """Get movie recommendations based on preferences, mood, and context.

    Critical rule: Do not force mood-based filtering when mood uncertainty is True.
    When uncertainty=True, only user preferences are used for filtering.
    """
    prefs = _get_preferences()

    # When mood uncertainty is True, disable mood-based filtering
    effective_mood = None if mood_uncertainty else mood

    recommendations = rank_movies(
        prefs,
        mood=effective_mood,
        mood_uncertainty=mood_uncertainty,
        limit=limit,
        context=context,
    )

    return RecommendationResponse(
        content_type="movies",
        mood_context=mood or "unspecified",
        recommendations=recommendations,
        generated_at=time.time(),
    )


@router.get(
    "/recommendations/music",
    summary="Get music recommendations",
)
async def get_music_recommendations(
    mood: Optional[str] = Query(
        None,
        description="Current mood context for recommendations",
        example="positive",
    ),
    mood_uncertainty: bool = Query(
        False,
        description="Whether the mood estimate is uncertain",
        example=False,
    ),
    limit: int = Query(
        5,
        ge=1,
        le=20,
        description="Maximum number of recommendations",
    ),
    context: Optional[str] = Query(
        None,
        description="Recommendation context (e.g., 'working', 'relaxing', 'exercise')",
    ),
) -> dict:
    """Get music recommendations based on preferences, mood, and context.

    Critical rule: Do not force mood-based filtering when mood uncertainty is True.
    When uncertainty=True, only user preferences are used for filtering.
    """
    prefs = _get_preferences()

    # When mood uncertainty is True, disable mood-based filtering
    effective_mood = None if mood_uncertainty else mood

    recommendations = rank_music(
        prefs,
        mood=effective_mood,
        mood_uncertainty=mood_uncertainty,
        limit=limit,
        context=context,
    )

    return {
        "content_type": "music",
        "mood_context": mood or "unspecified",
        "recommendations": recommendations,
        "generated_at": time.time(),
    }


@router.get(
    "/recommendations/activities",
    summary="Get activity recommendations",
)
async def get_activity_recommendations(
    mood: Optional[str] = Query(
        None,
        description="Current mood context for recommendations",
        example="positive",
    ),
    mood_uncertainty: bool = Query(
        False,
        description="Whether the mood estimate is uncertain",
        example=False,
    ),
    limit: int = Query(
        5,
        ge=1,
        le=20,
        description="Maximum number of recommendations",
    ),
    context: Optional[str] = Query(
        None,
        description="Activity context (e.g., 'after_work', 'weekend', 'study')",
    ),
) -> dict:
    """Get activity recommendations based on preferences, mood, and context.

    Critical rule: Do not force mood-based filtering when mood uncertainty is True.
    When uncertainty=True, only user preferences are used for filtering.
    """
    prefs = _get_preferences()

    # When mood uncertainty is True, disable mood-based filtering
    effective_mood = None if mood_uncertainty else mood

    recommendations = rank_activities(
        prefs,
        mood=effective_mood,
        mood_uncertainty=mood_uncertainty,
        limit=limit,
        context=context,
    )

    return {
        "content_type": "activities",
        "mood_context": mood or "unspecified",
        "recommendations": recommendations,
        "generated_at": time.time(),
    }


@router.post(
    "/feedback",
    summary="Save or dismiss recommendation feedback",
)
async def save_feedback(
    item_id: str = Query(..., description="ID of the recommended item"),
    feedback: str = Query(
        ...,
        description="Feedback type: 'save', 'dismiss', or 'neutral'",
    ),
    content_type: str = Query(
        ...,
        description="Type of content: 'movies', 'music', or 'activities'",
    ),
    mood: Optional[str] = Query(
        None,
        description="Mood context at time of recommendation",
    ),
) -> dict:
    """Save or dismiss a recommendation to update user preferences.

    - 'save': Add item to saved list (show again in future)
    - 'dismiss': Remove item from rotation (don't show again)
    - 'neutral': No change to preferences
    """
    prefs = _get_preferences()

    # Update preferences based on feedback
    new_prefs = update_preferences_from_feedback(prefs, item_id, feedback)

    # In a full implementation, would persist to database
    # For now, just return acknowledgment

    return {
        "status": "recorded",
        "item_id": item_id,
        "feedback": feedback,
        "content_type": content_type,
        "mood_context": mood,
        "message": f"Feedback '{feedback}' recorded for {content_type} item {item_id}",
        "timestamp": time.time(),
    }