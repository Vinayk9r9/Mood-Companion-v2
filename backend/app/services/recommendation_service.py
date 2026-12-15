"""Recommendation ranking engine for Mood Companion.

Pure Python ranking logic with no AI model dependencies.
Applies priority order: preferences > explicit requests > context > mood > feedback > variety.

Critical rule: Do not force recommendations when mood estimate is uncertain.
"""

from typing import List, Dict, Any, Optional, Tuple
from datetime import datetime

from app.models import PreferenceProfile, MovieRecommendation


# Sample catalog — in production would query a database
SAMPLE_MOVIES = [
    {"id": "m1", "title": "The Grand Budapest Hotel", "genre": "comedy", "mood_tags": ["positive", "whimsical"], "popularity": 0.85},
    {"id": "m2", "title": "Amélie", "genre": "drama", "mood_tags": ["positive", "heartwarming"], "popularity": 0.82},
    {"id": "m3", "title": "Inside Out", "genre": "animation", "mood_tags": ["positive", "emotional"], "popularity": 0.90},
    {"id": "m4", "title": "La La Land", "genre": "musical", "mood_tags": ["positive", "romantic"], "popularity": 0.78},
    {"id": "m5", "title": "The Secret Life of Walter Mitty", "genre": "adventure", "mood_tags": ["positive", "inspiring"], "popularity": 0.75},
    {"id": "m6", "title": "Her", "genre": "drama", "mood_tags": ["positive", "thoughtful"], "popularity": 0.88},
    {"id": "m7", "title": "Nightmare Alley", "genre": "drama", "mood_tags": ["negative", "dark"], "popularity": 0.60},
    {"id": "m8", "title": "Joker", "genre": "drama", "mood_tags": ["negative", "intense"], "popularity": 0.70},
    {"id": "m9", "title": "The Intouchables", "genre": "comedy", "mood_tags": ["positive", "uplifting"], "popularity": 0.87},
    {"id": "m10", "title": "La Vie en Rose", "genre": "drama", "mood_tags": ["positive", "romantic"], "popularity": 0.65},
    {"id": "m11", "title": "Whiplash", "genre": "drama", "mood_tags": ["negative", "intense"], "popularity": 0.68},
    {"id": "m12", "title": "Moonlight", "genre": "drama", "mood_tags": ["positive", "identity"], "popularity": 0.72},
    {"id": "m13", "title": "Parasite", "genre": "thriller", "mood_tags": ["mixed", "complex"], "popularity": 0.83},
    {"id": "m14", "title": "The Revenant", "genre": "action", "mood_tags": ["negative", "intense"], "popularity": 0.55},
    {"id": "m15", "title": "Arrival", "genre": "sci-fi", "mood_tags": ["positive", "thoughtful"], "popularity": 0.81},
    {"id": "m16", "title": "La La Land", "genre": "musical", "mood_tags": ["positive", "romantic"], "popularity": 0.78},
    {"id": "m17", "title": "Before Sunrise", "genre": "romance", "mood_tags": ["positive", "romantic"], "popularity": 0.75},
    {"id": "m18", "title": "Eternal Sunshine", "genre": "drama", "mood_tags": ["mixed", "complex"], "popularity": 0.80},
    {"id": "m19", "title": "The Shawshank Redemption", "genre": "drama", "mood_tags": ["positive", "hopeful"], "popularity": 0.92},
    {"id": "m20", "title": "Spirited Away", "genre": "animation", "mood_tags": ["positive", "magical"], "popularity": 0.88},
]


SAMPLE_MUSIC = [
    {"id": "t1", "title": "Here Comes the Sun", "artist": "The Beatles", "style": "pop-rock", "mood_tags": ["positive", "uplifting"], "popularity": 0.90},
    {"id": "t2", "title": "Good Vibrations", "artist": "The Beach Boys", "style": "pop", "mood_tags": ["positive", "feel-good"], "popularity": 0.88},
    {"id": "t3", "title": "Don't Stop Me Now", "artist": "Queen", "style": "rock", "mood_tags": ["positive", "energetic"], "popularity": 0.85},
    {"id": "t4", "title": "Hallelujah", "artist": "Leonard Cohen", "style": "folk", "mood_tags": ["neutral", "reflective"], "popularity": 0.82},
    {"id": "t5", "title": "Someone Like You", "artist": "Adele", "style": "pop-ballad", "mood_tags": ["negative", "melancholy"], "popularity": 0.80},
    {"id": "t6", "title": "Fix You", "artist": "Coldplay", "style": "rock-ballad", "mood_tags": ["negative", "hopeful"], "popularity": 0.78},
    {"id": "t7", "title": "Bohemian Rhapsody", "artist": "Queen", "style": "rock-opera", "mood_tags": ["mixed", "epic"], "popularity": 0.87},
    {"id": "t8", "title": "Sweet Dreams", "artist": "Eurythmics", "style": "synth-pop", "mood_tags": ["negative", "dreamy"], "popularity": 0.65},
    {"id": "t9", "title": "Happy", "artist": "Pharrell Williams", "style": "pop", "mood_tags": ["positive", "celebration"], "popularity": 0.92},
    {"id": "t10", "title": "Skinny Love", "artist": "Bon Iver", "style": "indie-folk", "mood_tags": ["negative", "raw"], "popularity": 0.55},
    {"id": "t11", "title": "River", "artist": "Lordes", "style": "pop-ballad", "mood_tags": ["negative", "melancholy"], "popularity": 0.75},
    {"id": "t12", "title": "Blinding Lights", "artist": "The Weeknd", "style": "synth-pop", "mood_tags": ["positive", "energetic"], "popularity": 0.90},
    {"id": "t13", "title": "Creep", "artist": "Radiohead", "style": "alternative", "mood_tags": ["negative", "introspective"], "popularity": 0.60},
    {"id": "t14", "title": "Breathe", "artist": "Pink Floyd", "style": "prog-rock", "mood_tags": ["neutral", "contemplative"], "popularity": 0.70},
    {"id": "t15", "title": "Yellow", "artist": "Coldplay", "style": "rock", "mood_tags": ["positive", "optimistic"], "popularity": 0.72},
    {"id": "t16", "title": "The Sound of Silence", "artist": "Simon & Garfunkel", "style": "folk", "mood_tags": ["neutral", "contemplative"], "popularity": 0.78},
]


SAMPLE_ACTIVITIES = [
    {"id": "a1", "title": "Take a walk", "category": "outdoor", "mood_tags": ["neutral", "positive"], "context": "fresh_air"},
    {"id": "a2", "title": "Read a book", "category": "indoor", "mood_tags": ["neutral", "positive"], "context": "relaxing"},
    {"id": "a3", "title": "Meditate", "category": "wellness", "mood_tags": ["neutral", "calm"], "context": "mindfulness"},
    {"id": "a4", "title": "Listen to music", "category": "entertainment", "mood_tags": ["all"], "context": "any"},
    {"id": "a5", "title": "Cook a meal", "category": "creative", "mood_tags": ["positive", "satisfying"], "context": "home"},
    {"id": "a6", "title": "Creative project", "category": "creative", "mood_tags": ["positive", "inspiring"], "context": "home"},
    {"id": "a7", "title": "Go for a run", "category": "outdoor", "mood_tags": ["positive", "energetic"], "context": "exercise"},
    {"id": "a8", "title": "Watch a movie", "category": "entertainment", "mood_tags": ["all"], "context": "home"},
    {"id": "a9", "title": "Mood-inspiring activity", "category": "creative", "mood_tags": ["positive", "inspiring"], "context": "home"},
    {"id": "a10", "title": "Learn something new", "category": "educational", "mood_tags": ["neutral", "curious"], "context": "any"},
]


def _genre_match(movie: dict, preferences: PreferenceProfile) -> float:
    """Calculate genre match score between 0.0 and 1.0."""
    if not preferences.favorite_genres:
        return 0.5  # Neutral if no preferences set

    movie_genres = [movie.get("genre", "").lower()] if movie.get("genre") else []
    matches = sum(1 for g in movie_genres if g in preferences.favorite_genres)

    return min(matches / len(preferences.favorite_genres), 1.0) if preferences.favorite_genres else 0.5


def _artist_match(music: dict, preferences: PreferenceProfile) -> float:
    """Calculate artist/style match score between 0.0 and 1.0."""
    if not preferences.favorite_artists:
        return 0.5  # Neutral if no preferences set

    music_style = music.get("style", "").lower()
    matches = sum(1 for a in preferences.favorite_artists if a.lower() in music_style)

    return min(matches / len(preferences.favorite_artists), 1.0) if preferences.favorite_artists else 0.5


def _activity_match(activity: dict, preferences: PreferenceProfile) -> float:
    """Calculate activity match score between 0.0 and 1.0."""
    if not preferences.favorite_activities:
        return 0.5  # Neutral if no preferences set

    activity_tags = activity.get("mood_tags", [])
    matches = sum(1 for tag in activity_tags if tag in preferences.favorite_activities)

    return min(matches / len(preferences.favorite_activities), 1.0) if preferences.favorite_activities else 0.5


def _mood_adjustment(
    mood: Optional[str],
    uncertainty: bool,
    item_mood_tags: List[str],
) -> float:
    """Adjust recommendation score based on mood.

    CRITICAL: Return 1.0 (no mood adjustment) when uncertainty is True.
    """
    # Rule: Do not force recommendations when mood estimate is uncertain
    if uncertainty:
        return 1.0  # No mood-based adjustment when uncertain

    if not mood:
        return 1.0  # No mood = no adjustment

    if mood not in item_mood_tags:
        # Mood doesn't match item - slight downweight
        return 0.85

    # Mood matches - boost
    if mood == "positive":
        return 1.15  # Small boost for positive items
    if mood == "negative":
        # For negative mood, avoid overly positive items, prefer matching
        return 0.95 if "negative" in item_mood_tags else 0.85
    if mood == "neutral":
        return 1.0  # Neutral mood: no strong adjustment
    if mood == "mixed":
        return 1.0  # Mixed: neutral adjustment

    return 1.0


def _feedback_penalty(item_id: str, preferences: PreferenceProfile) -> float:
    """Apply penalty for previously dismissed items."""
    if item_id in preferences.dismissed_items:
        return 0.3  # Strong penalty for dismissed items
    if item_id in preferences.saved_items:
        return 1.2  # Small boost for saved items
    return 1.0


def rank_movies(
    preferences: PreferenceProfile,
    mood: Optional[str] = None,
    mood_uncertainty: bool = False,
    limit: int = 5,
    context: Optional[str] = None,
) -> List[MovieRecommendation]:
    """Rank movies by preference + mood + context + feedback + variety.

    Priority order:
    1. User preferences (favorite genres)
    2. Mood (when not uncertain)
    3. Context
    4. Previous feedback (dismissed/saved)
    5. Variety (diversify genres)
    """

    scored = []

    for movie in SAMPLE_MOVIES:
        # Skip dismissed items
        if movie["id"] in preferences.dismissed_items:
            continue

        # Step 1: Genre preference score
        genre_score = _genre_match(movie, preferences)

        # Step 2: Mood adjustment (critical rule)
        mood_score = _mood_adjustment(
            mood, mood_uncertainty, movie.get("mood_tags", [])
        )

        # Step 3: Feedback penalty/reward
        feedback_score = _feedback_penalty(movie["id"], preferences)

        # Step 4: Popularity baseline
        popularity_score = movie.get("popularity", 0.5)

        # Step 5: Variety adjustment - diversify
        # Simple: if genre is common in already-recommended set, reduce
        # (In production, track already-shown items)
        variety_score = 1.0

        # Combined score (weighted average)
        total_score = (
            genre_score * 0.35 +
            mood_score * 0.30 +
            feedback_score * 0.15 +
            popularity_score * 0.20 +
            variety_score * 0.10 - 0.05  # Small diversity boost
        )

        # Cap at 1.0
        total_score = min(total_score, 1.0)

        # Generate reason
        reason_parts = []
        if genre_score > 0.5:
            reason_parts.append(f"matches your taste in {movie.get('genre', 'drama')}")
        if mood_score > 1.0 and mood:
            reason_parts.append(f"fits your {mood} mood")
        if feedback_score > 1.0:
            reason_parts.append("you've saved this before")
        if mood_uncertainty:
            reason_parts.append("(mood-based filtering disabled)")

        reason = ". ".join(reason_parts) or "recommended for you"

        scored.append(
            MovieRecommendation(
                title=movie["title"],
                genre=movie.get("genre", "unknown"),
                reason=reason,
                confidence=round(total_score, 3),
            )
        )

    # Sort by score descending
    scored.sort(key=lambda x: x.confidence, reverse=True)

    # Return top `limit`
    return scored[:limit]


def rank_music(
    preferences: PreferenceProfile,
    mood: Optional[str] = None,
    mood_uncertainty: bool = False,
    limit: int = 5,
    context: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Rank music tracks by preference + mood + context + feedback + variety.

    Returns list of dicts (not MovieRecommendation, since music model differs).
    """

    scored = []

    for track in SAMPLE_MUSIC:
        # Skip dismissed items
        if track["id"] in preferences.dismissed_items:
            continue

        # Step 1: Artist/style match
        artist_score = _artist_match(track, preferences)

        # Step 2: Mood adjustment (critical rule)
        mood_score = _mood_adjustment(
            mood, mood_uncertainty, track.get("mood_tags", [])
        )

        # Step 3: Feedback penalty/reward
        feedback_score = _feedback_penalty(track["id"], preferences)

        # Step 3: Popularity baseline
        popularity_score = track.get("popularity", 0.5)

        # Step 4: Variety
        variety_score = 1.0

        # Combined score
        total_score = (
            artist_score * 0.35 +
            mood_score * 0.30 +
            feedback_score * 0.15 +
            popularity_score * 0.20 +
            variety_score * 0.10 - 0.05
        )

        total_score = min(total_score, 1.0)

        # Generate reason
        reason_parts = []
        if artist_score > 0.5:
            artist = track.get("artist", "favorite artist")
            reason_parts.append(f"by {artist}")
        if mood_score > 1.0 and mood:
            reason_parts.append(f"fits your {mood} mood")
        if feedback_score > 1.0:
            reason_parts.append("you've saved this before")
        if mood_uncertainty:
            reason_parts.append("(mood-based filtering disabled)")

        reason = ". ".join(reason_parts) or "recommended for you"

        scored.append(
            {
                "id": track["id"],
                "title": track["title"],
                "artist": track["artist"],
                "style": track.get("style", "music"),
                "reason": reason,
                "confidence": round(total_score, 3),
            }
        )

    # Sort by score descending
    scored.sort(key=lambda x: x["confidence"], reverse=True)

    # Return top `limit`
    return scored[:limit]


def rank_activities(
    preferences: PreferenceProfile,
    mood: Optional[str] = None,
    mood_uncertainty: bool = False,
    limit: int = 5,
    context: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Rank activities by preference + mood + context + feedback + variety.

    Returns list of dicts.
    """

    scored = []

    for activity in SAMPLE_ACTIVITIES:
        # Skip dismissed items
        if activity["id"] in preferences.dismissed_items:
            continue

        # Step 1: Activity match
        activity_score = _activity_match(activity, preferences)

        # Step 2: Mood adjustment (critical rule)
        mood_score = _mood_adjustment(
            mood, mood_uncertainty, activity.get("mood_tags", [])
        )

        # Step 3: Feedback penalty/reward
        feedback_score = _feedback_penalty(activity["id"], preferences)

        # Step 4: Context match
        context_match = 1.0
        if context:
            activity_ctx = activity.get("context", "")
            if activity_ctx == context or activity_ctx == "any":
                context_match = 1.1  # Small boost for matching context

        # Step 5: Variety
        variety_score = 1.0

        # Combined score
        total_score = (
            activity_score * 0.30 +
            mood_score * 0.35 +
            feedback_score * 0.15 +
            context_match * 0.15 +
            variety_score * 0.10 - 0.05
        )

        total_score = min(total_score, 1.0)

        # Generate reason
        reason_parts = []
        if activity_score > 0.5:
            activity_name = activity["title"]
            reason_parts.append(f"'{activity_name}'")
        if mood_score > 1.0 and mood:
            reason_parts.append(f"fits your {mood} mood")
        if feedback_score > 1.0:
            reason_parts.append("you've saved this before")
        if mood_uncertainty:
            reason_parts.append("(mood-based filtering disabled)")
        if context:
            reason_parts.append(f"for {context}")

        reason = ". ".join(reason_parts) or "recommended activity"

        scored.append(
            {
                "id": activity["id"],
                "title": activity["title"],
                "category": activity.get("category", "activity"),
                "mood_tags": activity.get("mood_tags", []),
                "reason": reason,
                "context": activity.get("context", "general"),
                "confidence": round(total_score, 3),
            }
        )

    # Sort by score descending
    scored.sort(key=lambda x: x["confidence"], reverse=True)

    # Return top `limit`
    return scored[:limit]


def update_preferences_from_feedback(
    preferences: PreferenceProfile,
    item_id: str,
    feedback: str,  # "save", "dismiss", "neutral"
) -> PreferenceProfile:
    """Update preference profile based on user feedback on a recommendation."""

    new_prefs = preferences.model_copy()

    if feedback == "save":
        if item_id not in new_prefs.saved_items:
            new_prefs.saved_items.append(item_id)
    elif feedback == "dismiss":
        if item_id in new_prefs.dismissed_items:
            new_prefs.dismissed_items.remove(item_id)
        # Also add to saved? No, dismiss means don't show again
        # But we could add to a "hidden" list - keeping it simple
    elif feedback == "neutral":
        # No change, just update last updated
        pass

    new_prefs.last_updated = __import__("time").time()
    return new_prefs