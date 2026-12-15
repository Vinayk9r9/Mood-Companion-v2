"""Preference profile models for Mood Companion backend."""

from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class PreferenceProfile(BaseModel):
    """User preference profile for personalized recommendations."""

    # Favorite movie genres
    favorite_genres: List[str] = Field(
        default=["drama", "comedy", "documentary"],
        description="User's favorite movie genres",
        example=["action", "comedy", "drama"],
    )

    # Favorite music artists/genres
    favorite_artists: List[str] = Field(
        default=[],
        description="User's favorite music artists or styles",
        example=["Radiohead", "Brian Eno", "Kendrick Lamar"],
    )

    # Favorite activities
    favorite_activities: List[str] = Field(
        default=["reading", "walking", "meditating"],
        description="User's favorite activities",
        example=["reading", "hiking", "meditating", "cooking"],
    )

    # Dismissed items (IDs of movies, tracks, activities the user dismissed)
    dismissed_items: List[str] = Field(
        default=[],
        description="IDs of previously dismissed items",
        example=["movie_123", "track_456"],
    )

    # Saved items (IDs the user saved/bookmarked)
    saved_items: List[str] = Field(
        default=[],
        description="IDs of saved/bookmarked items",
        example=["movie_789", "track_012"],
    )

    # Last mood context (for trend analysis)
    last_mood: Optional[str] = Field(
        default=None,
        description="Last estimated mood context",
        example="positive",
    )

    # Last recommendation context
    last_recommendation_context: Optional[str] = Field(
        default=None,
        description="Context for last recommendation",
        example="after_work_relax",
    )

    # Version for cache invalidation
    version: int = Field(
        default=1,
        ge=1,
        description="Profile version for incremental updates",
    )

    # Timestamp
    last_updated: float = Field(
        default_factory=lambda: __import__("time").time(),
        description="Unix timestamp of last update",
    )

    def model_dump(self) -> dict:
        """Convert to dictionary for storage."""
        return {
            "favorite_genres": self.favorite_genres,
            "favorite_artists": self.favorite_artists,
            "favorite_activities": self.favorite_activities,
            "dismissed_items": self.dismissed_items,
            "saved_items": self.saved_items,
            "last_mood": self.last_mood,
            "last_recommendation_context": self.last_recommendation_context,
            "version": self.version,
        }

    @classmethod
    def model_validate_dict(cls, data: dict) -> "PreferenceProfile":
        """Create from dictionary storage."""
        return cls(
            favorite_genres=data.get("favorite_genres", ["drama", "comedy", "documentary"]),
            favorite_artists=data.get("favorite_artists", []),
            favorite_activities=data.get("favorite_activities", ["reading", "walking", "meditating"]),
            dismissed_items=data.get("dismissed_items", []),
            saved_items=data.get("saved_items", []),
            last_mood=data.get("last_mood"),
            last_recommendation_context=data.get("last_recommendation_context"),
            version=data.get("version", 1),
        )