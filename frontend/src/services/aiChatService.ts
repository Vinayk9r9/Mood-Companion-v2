/**
 * AI Chat Service Layer
 * Wraps backend API calls for conversational AI with mood context.
 *
 * Integrates with:
 * - GET /api/v1/mood/current — Current mood state
 * - POST /api/v1/ai/chat (to be implemented) — Process conversational request
 * - Uses mood context to guide response tone and content
 */

import axios, { AxiosInstance } from "axios";

// API base URL - uses Vite proxy in dev, direct in prod
const API_BASE = import.meta.env.VITE_API_BASE || "/api";

// HTTP client instance
export const aiApi: AxiosInstance = axios.create({
  baseURL: API_BASE,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

// --- Response Tone Types ---

export interface ResponseTone {
  warmth: "high" | "medium" | "low";
  formality: " casual" | "neutral" | "formal";
  focus: "user" | "task" | "balanced";
  emotionAcknowledgment: "explicit" | "subtle" | "none";
}

// --- Message Types ---

export interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
  moodContext?: "positive" | "negative" | "neutral" | "mixed" | "unknown";
}

export interface ChatHistory {
  messages: Message[];
  lastUpdated: number;
  version: number;
}

const CHAT_STORAGE_KEY = "mood_companion_chat_history";
const AUTO_SAVE_DELAY = 1000; // ms before auto-saving to localStorage

// --- Default Tone Based on Mood ---

const toneMap: Record<
  "positive" | "negative" | "neutral" | "mixed" | "unknown",
  ResponseTone
> = {
  positive: {
    warmth: "high",
    formality: " casual",
    focus: "balanced",
    emotionAcknowledgment: "subtle",
  },
  negative: {
    warmth: "high",
    formality: " casual",
    focus: "empathetic",
    emotionAcknowledgment: "subtle",
  },
  neutral: {
    warmth: "medium",
    formality: " neutral",
    focus: "check-in",
    emotionAcknowledgment: "explicit",
  },
  mixed: {
    warmth: "medium",
    formality: " casual",
    focus: "exploratory",
    emotionAcknowledgment: "subtle",
  },
  unknown: {
    warmth: "medium",
    formality: " neutral",
    focus: "balanced",
    emotionAcknowledgment: "none",
  },
};

// --- AI Chat Service ---

export interface ChatRequest {
  message: string;
  mood?: "positive" | "negative" | "neutral" | "mixed" | "unknown";
  conversationId?: string;
}

export interface ChatResponse {
  response: string;
  newMood?: "positive" | "negative" | "neutral" | "mixed" | "unknown";
  conversationId: string;
  requiresFollowUp: boolean;
}

export interface SendMessageParams {
  content: string;
  isUser: boolean;
  moodContext?: "positive" | "negative" | "neutral" | "mixed" | "unknown";
}

export class AIChatService {
  private conversationId: string;
  private chatHistory: ChatHistory;
  private autoSaveTimeout: NodeJS.Timeout | null = null;

  constructor() {
    // Generate or retrieve conversation ID
    const storedId = localStorage.getItem("mood_companion_conversation_id");
    this.conversationId = storedId || `conv_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem("mood_companion_conversation_id", this.conversationId);

    // Load or initialize chat history
    const storedHistory = localStorage.getItem(CHAT_STORAGE_KEY);
    if (storedHistory) {
      this.chatHistory = JSON.parse(storedHistory);
      // Ensure version is set
      if (!this.chatHistory.version) {
        this.chatHistory.version = 1;
      }
    } else {
      this.chatHistory = {
        messages: [],
        lastUpdated: Date.now(),
        version: 1,
      };
    }
  }

  /** Get the current conversation ID */
  getConversationId(): string {
    return this.conversationId;
  }

  /** Get the current chat history */
  getChatHistory(): Message[] {
    return this.chatHistory.messages;
  }

  /** Get the current mood state from backend */
  async getCurrentMood(): Promise<{
    success: boolean;
    mood:
      | "positive"
      | "negative"
      | "neutral"
      | "mixed"
      | "unknown"
      | null;
    confidence: number;
    uncertainty: boolean;
  }> {
    try {
      const response = await aiApi.get("/api/v1/mood/current");
      const data = response.data;

      return {
        success: true,
        mood: data.emotion as
          | "positive"
          | "negative"
          | "neutral"
          | "mixed"
          | "unknown"
          | null,
        confidence: data.confidence,
        uncertainty: data.uncertainty,
      };
    } catch (error: any) {
      console.error("Failed to get mood state:", error);
      return {
        success: false,
        mood: null,
        confidence: 0,
        uncertainty: true,
      };
    }
  }

  /** Send a message and get AI response with mood context */
  async sendMessage(
    content: string,
    moodContext?:
      | "positive"
      | "negative"
      | "neutral"
      | "mixed"
      | "unknown"
  ): Promise<{
    success: boolean;
    response: string;
    newMood?: "positive" | "negative" | "neutral" | "mixed" | "unknown";
    conversationId: string;
    error?: string;
  }> {
    try {
      // Get current mood state if no mood context provided
      const moodState = moodContext
        ? { mood: moodContext }
        : await this.getCurrentMood();

      if (!moodState.success) {
        // Fall back to neutral if mood unavailable
        moodState.mood = "neutral";
      }

      // Build request payload
      const request: ChatRequest = {
        message: content,
        mood: moodState.mood,
        conversationId: this.conversationId,
      };

      // Send to backend
      const response = await aiApi.post<ChatResponse>(
        "/api/v1/ai/chat",
        request
      );

      // Add user message to history
      this.addMessage("user", content, moodState.mood);

      // Add assistant response to history
      this.addMessage("assistant", response.response, response.newMood);

      // Auto-save history
      this.autoSaveHistory();

      return {
        success: true,
        response: response.response,
        newMood: response.newMood,
        conversationId: this.conversationId,
      };
    } catch (error: any) {
      console.error("AI chat error:", error);

      // Add user message even on error (for history completeness)
      this.addMessage("user", content, moodContext || "neutral");

      // Return error response
      return {
        success: false,
        response:
          "I'm sorry, I'm having trouble connecting to the AI service right now. Please try again later.",
        conversationId: this.conversationId,
        error: error.message || "Unknown AI service error",
      };
    }
  }

  /** Add a message to the chat history */
  private addMessage(
    role: "user" | "assistant" | "system",
    content: string,
    moodContext?:
      | "positive"
      | "negative"
      | "neutral"
      | "mixed"
      | "unknown"
  ) {
    const newMessage: Message = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      role,
      content,
      timestamp: Date.now(),
      moodContext,
    };

    // Add to history
    this.chatHistory.messages.push(newMessage);
    this.chatHistory.lastUpdated = Date.now();
    this.chatHistory.version += 1;

    // Auto-save with delay
    this.autoSaveHistory();
  }

  /** Auto-save chat history to localStorage */
  private autoSaveHistory() {
    // Clear any existing timeout
    if (this.autoSaveTimeout) {
      clearTimeout(this.autoSaveTimeout);
    }

    this.autoSaveTimeout = setTimeout(() => {
      try {
        localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(this.chatHistory));
      } catch (e) {
        console.error("Failed to save chat history:", e);
      }
    }, AUTO_SAVE_DELAY);
  }

  /** Save chat history immediately */
  saveHistoryNow() {
    this.autoSaveHistory();
  }

  /** Clear conversation history */
  clearHistory() {
    this.chatHistory = {
      messages: [],
      lastUpdated: Date.now(),
      version: 1,
    };
    localStorage.removeItem(CHAT_STORAGE_KEY);
    localStorage.removeItem("mood_companion_conversation_id");
    this.autoSaveHistory();
  }
}

// --- Tone-Adapted Response Generation (fallback when backend unavailable) ---

/** Generate a mood-adapted response when backend AI is unavailable */
export function generateMoodAdaptedResponse(
  userMessage: string,
  mood: "positive" | "negative" | "neutral" | "mixed" | "unknown"
): string {
  const tones: Record<
    "positive" | "negative" | "neutral" | "mixed" | "unknown",
    (message: string) => string
  > = {
    positive: (msg) => {
      const lower = msg.toLowerCase();
      if (/thank you|thanks|great|good|awesome|fantastic/.test(lower)) {
        return "You're welcome! I'm glad you're feeling positive today 😊 How can I help you further?";
      }
      if (/how are you|how are things/.test(lower)) {
        return "I'm doing well, thanks for asking! It's great to hear you're in good spirits. What can I do for you?";
      }
      if (/what can you do|help|what do you know/.test(lower)) {
        return "I'm Mood Companion, your emotional support assistant! I can chat with you, help with tasks, give recommendations, and track your mood over time. What would you like to do?";
      }
      return "That's wonderful to hear! 😊 I'm here if you want to chat, need help with something, or just want some recommendations based on your mood. What's on your mind?";
    },

    negative: (msg) => {
      const lower = msg.toLowerCase();
      if (/sorry|apologize/.test(lower)) {
        return "No need to apologize at all. Tough moments happen to everyone. I'm here if you want to talk about what's on your mind.";
      }
      if (/sad|down|depressed|hopeless/.test(lower)) {
        return "I'm sorry you're going through this. Would you like to talk about what's bothering you, or would you prefer a distraction like music or activity suggestions?";
      }
      if (/thank you|thanks|appreciate/.test(lower)) {
        return "Of course. I'm here whenever you need support. Even small conversations can help. What else is on your mind?";
      }
      return "I'm sorry you're feeling down. I'm here to listen if you want to talk, or I can help distract you with some upbeat music or activities. What would feel most helpful right now?";
    },

    neutral: (msg) => {
      const lower = msg.toLowerCase();
      if (/what.can.you.do|help|capabilities/.test(lower)) {
        return "I'm Mood Companion! I can chat with you, help with tasks, give personalized recommendations based on your mood, track your mood over time, and assist with all sorts of things. What would you like to know or do?";
      }
      if (/how are you|how are things/.test(lower)) {
        return "I'm functioning well, thanks for asking! As an AI, I don't have emotions, but I'm here to support you. How are things going for you?";
      }
      return "I'm here and ready to help with whatever you need — whether that's a chat, task assistance, recommendations, or just passing the time. What's on your mind?";
    },

    mixed: (msg) => {
      return "I'm picking up mixed signals here. Some days are like that! I'm here to help however suits you — whether that's a listening ear, help with a task, or just some distraction. What would be most useful right now?";
    },

    unknown: (msg) => {
      return "I'm having trouble reading the situation right now. I'm here to help whenever you're ready — we can chat, work on something together, or I can just be here. What would you like to do?";
    },
  };

  return tones[mood](userMessage);
}

// --- Conversation Starters Based on Mood ---

export const conversationOpeners: Record<
  "positive" | "negative" | "neutral" | "mixed" | "unknown",
  string[]
> = {
  positive: [
    "I'm noticing positive energy today! 😊 What's great about your day?",
    "Having a good mood day — what would you like to make of it?",
    "Positive vibes! What's something you're looking forward to?",
  ],
  negative: [
    "Rough mood day — do you want to talk about what's on your mind, or would you prefer a distraction?",
    "Not your best mood day — I'm here if you need support or would like some uplifting suggestions.",
    "Hard day emotionally — would a listening ear or some distraction help more right now?",
  ],
  neutral: [
    "Nice neutral day — anything you'd like to chat about, or would you prefer some light activity suggestions?",
    "Neutral state — I'm here if you want to talk about your day or need help with something.",
    "Steady state — what would make today more interesting or productive for you?",
  ],
  mixed: [
    "Mixed signals today — would you like to talk about what's going on, or would you prefer some distraction?",
    "Up and down emotionally — I'm here to help however suits you best right now.",
    "Emotionally mixed — distraction, support, or just company — what do you need?",
  ],
  unknown: [
    "Hello! I'm Mood Companion. How are you feeling today, or would you like to start something new?",
    "Ready when you are! What would you like to do — chat, work on something, or explore recommendations?",
    "Starting fresh! What's on your mind, or how can I help you today?",
  ],
};

// --- Export Types ---

export type { ChatRequest, ChatResponse, SendMessageParams, Message, ChatHistory, ResponseTone };