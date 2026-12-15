/**
 * Typed client and local history for Mood Companion conversations.
 */
import axios, { type AxiosInstance } from "axios";

const API_BASE = import.meta.env.VITE_API_BASE || "/api";
export const aiApi: AxiosInstance = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

export type ChatMood = "positive" | "negative" | "neutral" | "mixed" | "unknown";
export interface ResponseTone {
  warmth: "high" | "medium" | "low";
  formality: "casual" | "neutral" | "formal";
  focus: "user" | "task" | "balanced";
  emotionAcknowledgment: "explicit" | "subtle" | "none";
}
export interface RecommendationItem {
  title: string;
  subtitle: string;
  reason: string;
  confidence: number;
  type: "movies" | "music" | "activities";
}
export interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
  moodContext?: ChatMood;
  recommendations?: RecommendationItem[];
}
export interface ChatHistory {
  messages: Message[];
  lastUpdated: number;
  version: number;
}
export interface ChatRequest {
  message: string;
  mood?: ChatMood;
  conversationId?: string;
}
export interface ChatResponse {
  response: string;
  newMood?: ChatMood | null;
  conversationId: string;
  requiresFollowUp: boolean;
}
export interface SendMessageParams {
  content: string;
  isUser: boolean;
  moodContext?: ChatMood;
}

const CHAT_STORAGE_KEY = "mood_companion_chat_history";
const CONVERSATION_ID_KEY = "mood_companion_conversation_id";
const AUTO_SAVE_DELAY = 1000;

const toneMap: Record<ChatMood, ResponseTone> = {
  positive: { warmth: "high", formality: "casual", focus: "balanced", emotionAcknowledgment: "subtle" },
  negative: { warmth: "high", formality: "casual", focus: "user", emotionAcknowledgment: "explicit" },
  neutral: { warmth: "medium", formality: "neutral", focus: "balanced", emotionAcknowledgment: "subtle" },
  mixed: { warmth: "medium", formality: "casual", focus: "user", emotionAcknowledgment: "subtle" },
  unknown: { warmth: "medium", formality: "neutral", focus: "balanced", emotionAcknowledgment: "none" },
};
export const getResponseTone = (mood: ChatMood): ResponseTone => ({ ...toneMap[mood] });

interface BackendMood {
  emotion: string;
  confidence: number;
  uncertainty: boolean;
}
interface BackendChatResponse {
  response: string;
  newMood?: string | null;
  conversationId: string;
  requiresFollowUp: boolean;
  recommendations?: RecommendationItem[];
}
const normalizeMood = (mood?: string | null): ChatMood | undefined =>
  mood === "positive" || mood === "negative" || mood === "neutral" || mood === "mixed" || mood === "unknown"
    ? mood
    : undefined;

export class AIChatService {
  private conversationId: string;
  private chatHistory: ChatHistory;
  private autoSaveTimeout: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    const storedId = localStorage.getItem(CONVERSATION_ID_KEY);
    this.conversationId = storedId || `conv_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem(CONVERSATION_ID_KEY, this.conversationId);
    try {
      const stored = localStorage.getItem(CHAT_STORAGE_KEY);
      const parsed: unknown = stored ? JSON.parse(stored) : null;
      if (parsed && typeof parsed === "object" && "messages" in parsed && Array.isArray(parsed.messages)) {
        const candidate = parsed as ChatHistory;
        this.chatHistory = {
          messages: candidate.messages,
          lastUpdated: candidate.lastUpdated ?? Date.now(),
          version: candidate.version ?? 1,
        };
      } else {
        this.chatHistory = { messages: [], lastUpdated: Date.now(), version: 1 };
      }
    } catch {
      this.chatHistory = { messages: [], lastUpdated: Date.now(), version: 1 };
    }
  }

  getConversationId() { return this.conversationId; }
  getChatHistory() { return [...this.chatHistory.messages]; }

  async getCurrentMood(): Promise<{
    success: boolean;
    mood: ChatMood | null;
    confidence: number;
    uncertainty: boolean;
  }> {
    try {
      const { data } = await aiApi.get<BackendMood>("/v1/mood/current");
      return {
        success: true,
        mood: normalizeMood(data.emotion) ?? null,
        confidence: data.confidence,
        uncertainty: data.uncertainty,
      };
    } catch (error) {
      console.error("Failed to get mood state:", error);
      return { success: false, mood: null, confidence: 0, uncertainty: true };
    }
  }

  async sendMessage(
    content: string,
    moodContext?: ChatMood
  ): Promise<{
    success: boolean;
    response: string;
    newMood?: ChatMood;
    conversationId: string;
    recommendations?: RecommendationItem[];
    error?: string;
  }> {
    const trimmed = content.trim();
    if (!trimmed) {
      return { success: false, response: "", conversationId: this.conversationId, error: "Message cannot be empty" };
    }
    try {
      const moodState = moodContext ? null : await this.getCurrentMood();
      const mood = moodContext ?? (moodState?.success && !moodState.uncertainty ? moodState.mood ?? undefined : undefined);
      const request: ChatRequest = {
        message: trimmed,
        ...(mood ? { mood } : {}),
        conversationId: this.conversationId,
      };
      const { data } = await aiApi.post<BackendChatResponse>("/v1/ai/chat", request);
      const responseMood = normalizeMood(data.newMood);
      this.addMessage("user", trimmed, mood);
      this.addMessage("assistant", data.response, responseMood ?? mood, data.recommendations);
      this.autoSaveHistory();
      this.conversationId = data.conversationId || this.conversationId;
      return {
        success: true,
        response: data.response,
        newMood: responseMood,
        conversationId: this.conversationId,
        recommendations: data.recommendations ?? [],
      };
    } catch (error) {
      console.error("AI chat error:", error);
      this.addMessage("user", trimmed, moodContext);
      return {
        success: false,
        response: "I'm having trouble connecting to the chat service right now. Please try again shortly.",
        conversationId: this.conversationId,
        error: axios.isAxiosError(error)
          ? String(error.response?.data?.detail ?? error.message)
          : "Unknown AI service error",
      };
    }
  }

  private addMessage(role: Message["role"], content: string, moodContext?: ChatMood, recommendations?: RecommendationItem[]) {
    this.chatHistory.messages.push({
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      role,
      content,
      timestamp: Date.now(),
      ...(moodContext ? { moodContext } : {}),
      ...(recommendations?.length ? { recommendations } : {}),
    });
    this.chatHistory.lastUpdated = Date.now();
    this.chatHistory.version += 1;
  }

  private autoSaveHistory() {
    if (this.autoSaveTimeout) clearTimeout(this.autoSaveTimeout);
    this.autoSaveTimeout = setTimeout(() => {
      try { localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(this.chatHistory)); }
      catch (error) { console.error("Failed to save chat history:", error); }
    }, AUTO_SAVE_DELAY);
  }

  saveHistoryNow() {
    if (this.autoSaveTimeout) clearTimeout(this.autoSaveTimeout);
    try { localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(this.chatHistory)); }
    catch (error) { console.error("Failed to save chat history:", error); }
  }

  clearHistory() {
    if (this.autoSaveTimeout) clearTimeout(this.autoSaveTimeout);
    this.chatHistory = { messages: [], lastUpdated: Date.now(), version: 1 };
    this.conversationId = `conv_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    localStorage.removeItem(CHAT_STORAGE_KEY);
    localStorage.setItem(CONVERSATION_ID_KEY, this.conversationId);
  }
}

export function generateMoodAdaptedResponse(userMessage: string, mood: ChatMood): string {
  const lower = userMessage.toLowerCase();
  if (/\b(hello|hi|hey)\b/.test(lower)) return "Hello! I'm Mood Companion. What would you like to work on or talk about?";
  if (/\b(thank you|thanks)\b/.test(lower)) return "You're welcome! What else can I help with?";
  if (mood === "negative") return "I'm here to listen or help you find a useful distraction. What would be most helpful right now?";
  if (mood === "positive") return "That's great to hear! What would you like to explore next?";
  return "I'm here to help with a conversation, a task, or a recommendation. What's on your mind?";
}

export const conversationOpeners: Record<ChatMood, string[]> = {
  positive: ["What's been going well today?", "What would you like to explore next?"],
  negative: ["Would talking something through help?", "Would you prefer a light distraction?"],
  neutral: ["What would you like to work on?", "Anything you'd like to discuss?"],
  mixed: ["Would you like to talk through what's on your mind?", "What would be useful right now?"],
  unknown: ["Hello! What would you like to do today?", "We can chat, plan, or work on a task."],
};
