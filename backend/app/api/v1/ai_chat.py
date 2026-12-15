"""AI chat endpoint with simple deterministic mood-aware fallbacks."""
from fastapi import APIRouter, HTTPException

from app.models import ChatRequest, ChatResponse

router = APIRouter(prefix="/v1", tags=["ai_chat"])


def _fallback_response(message: str, mood: str | None) -> str:
    lowered = message.lower()
    if any(term in lowered for term in ("hello", "hi", "hey")):
        return "Hello! I'm Mood Companion. What would you like to work on or talk about?"
    if any(term in lowered for term in ("thank", "thanks")):
        return "You're welcome! What else can I help with?"
    if any(term in lowered for term in ("recommend", "suggest", "movie", "music")):
        if mood == "negative":
            return "I can suggest something comforting or a light distraction. What kind of content do you enjoy?"
        return "I can help with movie, music, or activity recommendations. What are you in the mood for?"
    if mood == "negative":
        return "I'm here to listen or help you find a useful distraction. What would be most helpful right now?"
    if mood == "positive":
        return "That's great to hear! What would you like to explore next?"
    return "I'm here to help with a conversation, a task, or a recommendation. What's on your mind?"


@router.post("/ai/chat", response_model=ChatResponse)
async def ai_chat_endpoint(request: ChatRequest) -> ChatResponse:
    message = request.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Empty message received")

    lowered = message.lower()
    is_farewell = any(term in lowered for term in ("goodbye", "bye", "see you", "farewell"))
    response = (
        "Goodbye! Take care, and have a good day."
        if is_farewell
        else _fallback_response(message, request.mood)
    )
    return ChatResponse(
        response=response,
        newMood=request.mood,
        conversationId=request.conversationId or "default_conv",
        requiresFollowUp=not is_farewell,
    )
