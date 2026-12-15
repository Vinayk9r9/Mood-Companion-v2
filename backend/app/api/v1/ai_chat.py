"""AI Chat endpoint for Mood Companion.

Processes conversational requests with mood context integration.

Features:
- Receives user message + optional mood context
- Generates context-aware response using backend logic
- Returns updated mood state if changed
- Supports conversation continuity via conversation ID
- Fallback to heuristic-based mood-adapted responses
"""

from fastapi import APIRouter, Body
from fastapi import HTTPException
from typing import Optional

from app.models import (
    ChatRequest,
    ChatResponse,
    MoodState,
    MovieRecommendation,
    HealthResponse,
)
from app.config import settings
import time


router = APIRouter(prefix="/v1", tags=["ai_chat"])


@router.post(
    "/ai/chat",
    response_model=ChatResponse,
    summary="Process conversational AI request with mood context",
)
async def ai_chat_endpoint(
    request: ChatRequest,
) -> ChatResponse:
    """Process a conversational AI request with mood context.

    Args:
        request: ChatRequest containing the user message, optional mood context,
                 and conversation ID.

    Returns:
        ChatResponse with the AI's response, potentially updated mood,
        new conversation ID, and whether a follow-up is required.
    """
    try:
        message = request.message.strip()
        if not message:
            raise HTTPException(
                status_code=400,
                detail="Empty message received",
            )

        # Extract mood from request or default to None (backend will fetch)
        mood_context = request.mood

        # --- Determine response based on message content and mood ---

        message_lower = message.lower()

        # --- Greeting handling ---

        if any(word in message_lower for word in ["hello", "hi", "hey", "hola"]):
            if mood_context == "positive":
                response = "Hello! Great to see you're feeling positive today! How can I help you?"
            elif mood_context == "negative":
                response = "Hello! I'm here if you want to talk or need support. What's on your mind?"
            elif mood_context == "neutral":
                response = "Hello! How are you doing? I'm here to help with whatever you need."
            elif mood_context == "mixed":
                response = "Hello! I'm picking up mixed signals — I'm here to help however suits you best."
            else:
                response = "Hello! I'm Mood Companion. How are you feeling today?"
            new_mood = mood_context  # Don't change mood on greeting
            requires_followup = True

        # --- Gratitude handling ---

        elif any(word in message_lower for word in ["thank", "thanks", "appreciate"]):
            if mood_context == "positive":
                response = "You're very welcome! I'm glad I could help. Is there anything else you need?"
            elif mood_context == "negative":
                response = "Of course! I'm here whenever you need support. Would you like to talk more about it?"
            elif mood_context == "neutral":
                response = "You're welcome! Let me know if there's anything I can help with."
            else:
                response = "You're welcome! I'm happy to help. What else can I do for you?"
            new_mood = mood_context
            requires_followup = True

        # --- How are you / check-in ---

        elif any(word in message_lower for word in ["how are you", "how are things", "how's it going"]):
            if mood_context == "positive":
                response = "I'm doing well, thanks for asking! It's great to hear you're in good spirits. What about you? Is there something I can help you with?"
            elif mood_context == "negative":
                response = "I'm functioning as always, but I'm here if you're having a tough time. Would you like to talk about it?"
            elif mood_context == "neutral":
                response = "I'm functioning well, thanks for asking! As an AI, I don't have emotions, but I'm here to support you. How are things going for you?"
            else:
                response = "I'm doing well, thanks for asking! I'm here to help whenever you need it. What's on your mind?"
            new_mood = mood_context
            requires_followup = True

        # --- Recommendations request ---

        elif any(word in message_lower for word in ["recommend", "suggest", "what should I"]):
            if mood_context == "positive" or mood_context == "mixed":
                response = "I'd recommend checking out some uplifting movies or music based on your positive mood! Would you like to see some recommendations?"
            elif mood_context == "negative":
                response = "I'd recommend some comforting content — perhaps some relaxing music or an uplifting movie. Would you like to see some suggestions?"
            else:
                response = "I can give you personalized recommendations based on your mood! Would you like to see some movie, music, or activity suggestions?"
            new_mood = mood_context
            requires_followup = True

        # --- Mood discussion ---

        elif any(word in message_lower for word in ["how do you feel", "do you know how i feel", "can you tell how i'm"]):
            if mood_context == "positive" or mood_context == "negative":
                response = f"I can see you're feeling {mood_context}, and that's okay! Your mood is a contextual signal for recommendations and conversation tone, but I don't claim to know exactly how you feel. I'm here to support you."
            else:
                response = "Your mood is a contextual signal for me — it helps tailor recommendations and conversation tone, but I always treat it as just that: a contextual signal, not a definitive reading of your feelings. I'm here to help however I can."
            new_mood = mood_context
            requires_followup = True

        # --- Farewell ---

        elif any(word in message_lower for word in ["goodbye", "bye", "see you", "farewell"]):
            if mood_context == "positive":
                response = "Goodbye! Have a wonderful day! Take care of yourself! 😊"
            elif mood_context == "negative":
                response = "Goodbye! I hope things look up for you soon. Don't hesitate to reach out if you need support. Take care."
            elif mood_context == "neutral":
                response = "Goodbye! Take care, and feel free to come back whenever you'd like to chat."
            else:
                response = "Goodbye! Take care and come back whenever you'd like to chat."
            new_mood = mood_context
            requires_followup = False

        # --- Default / general chat ---

        else:
            # Use mood-adapted response generation
            from services.aiChatService import generateMoodAdaptedResponse

            response = generateMoodAdaptedResponse(message, mood_context or "neutral")
            new_mood = mood_context

            # Simple keyword detection for follow-up
            followup_keywords = ["more", "then", "also", "what about", "tell me more"]
            requires_followup = any(word in message_lower for word in followup_keywords)

        # Build conversation history entries
        from datetime import datetime

        now = time.time()

        # Add user message to conceptual history (not stored persistently in this simple endpoint)
        # In a full implementation, this would be stored in a database

        # Build and return response
        return ChatResponse(
            response=response,
            newMood=new_mood,
            conversationId=request.conversationId or "default_conv",
            requiresFollowUp=requires_followup,
        )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Unexpected error in AI chat: {str(e)}",
        )