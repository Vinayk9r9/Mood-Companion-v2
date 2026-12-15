import React, { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { Card } from "../components/common/Card";
import { Header } from "../components/layout/Header";
import {
  emotionApi,
  type FusionResult,
  type MoodStatus,
  type CameraMicStatus,
  getCameraMicStatus,
  setCameraEnabled,
  setMicrophoneEnabled,
  setCameraActive,
  setMicrophoneActive,
  initializeLayout,
  saveLayoutPreference,
  getLayoutPreference,
} from "../services/emotionService";
import {
  AIChatService,
  type Message,
  type ChatHistory,
  generateMoodAdaptedResponse,
  conversationOpeners,
} from "../services/aiChatService";
import { Button } from "../components/common/Button";
import { Input } from "../components/common/Input";
import { MoodIndicator } from "../components/common/MoodIndicator";
import "./AiCompanionPage.backup.txt";

// --- Types for AI Companion page ---

interface AiCompanionState {
  // Mood state
  mood: "positive" | "negative" | "neutral" | "mixed" | "unknown" | "pending";
  confidence: number;
  uncertainty: boolean;
  source: "facial" | "voice" | "multimodal" | "pending";

  // Voice input
  isListening: boolean;
  isProcessing: boolean;
  isSpeaking: boolean;
  voiceEmotion: "positive" | "negative" | "neutral" | "mixed" | "unknown" | "pending";
  voiceConfidence: number;

  // Conversation
  chatHistory: Message[];
  inputValue: string;
  showTypingIndicator: boolean;

  // Camera/mic status
  cameraStatus: "active" | "inactive" | "disabled";
  micStatus: "active" | "inactive" | "disabled";

  // Layout
  layout: "side-by-side" | "floating";
  previewVisible: boolean;
  voiceAnalysisEnabled: boolean;
}

// Initial state
const initialState: AiCompanionState = {
  mood: "pending",
  confidence: 0,
  uncertainty: true,
  source: "pending",
  isListening: false,
  isProcessing: false,
  isSpeaking: false,
  voiceEmotion: "pending",
  voiceConfidence: 0,
  chatHistory: [],
  inputValue: "",
  showTypingIndicator: false,
  cameraStatus: "disabled",
  micStatus: "disabled",
  layout: "side-by-side",
  previewVisible: true,
  voiceAnalysisEnabled: true,
};

// --- AI Companion Page ---

export const AiCompanionPage: React.FC = () => {
  const [state, setState] = useState<AiCompanionState>(initialState);
  const [recognition, setRecognition] = useState<SpeechRecognition | null>(null);
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Initialize layout from saved preferences
  useEffect(() => {
    initializeLayout();
  }, []);

  // Initialize AI chat service
  const chatService = useMemo(() => new AIChatService(), []);

  // Get current mood from backend
  useEffect(() => {
    emotionApi.getCurrentMood().then((result) => {
      if (result.success && result.mood) {
        setState((prev) => ({
          ...prev,
          mood: result.mood,
          confidence: result.confidence,
          uncertainty: result.uncertainty,
          source: "multimodal",
        }));
      }
    });
  }, []);

  // Update voice emotion from periodic checks
  useEffect(() => {
    // Check voice model availability
    emotionApi.checkVoiceAvailability().then((avail) => {
      if (avail.available) {
        // Stub: set neutral voice emotion
        setState((prev) => ({
          ...prev,
          voiceEmotion: "neutral",
          voiceConfidence: 0.5,
        }));
      }
    });
  }, []);

  // Update camera/mic status display
  useEffect(() => {
    const status = getCameraMicStatus();
    setState((prev) => ({
      ...prev,
      cameraStatus:
        state.cameraStatus !== prev.cameraStatus
          ? status.cameraEnabled && !status.cameraActive
            ? "active"
            : status.cameraEnabled && status.cameraActive
              ? "active"
              : "disabled"
          : prev.cameraStatus,
      micStatus:
        state.micStatus !== prev.micStatus
          ? status.microphoneEnabled && !status.microphoneActive
            ? "active"
            : status.microphoneEnabled && status.microphoneActive
              ? "active"
              : "disabled"
          : prev.micStatus,
    }));
  }, [getCameraMicStatus()]);

  // Handle input change
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setState((prev) => ({ ...prev, inputValue: e.target.value }));
  }, []);

  // Send message to AI
  const sendMessage = useCallback(async () => {
    const { inputValue, ...rest } = state;
    if (!inputValue.trim()) return;

    setState((prev) => ({ ...prev, isProcessing: true, showTypingIndicator: true }));

    try {
      const result = await chatService.sendMessage(inputValue, state.mood);

      if (result.success) {
        // Add assistant response to chat
        setState((prev) => ({
          ...prev,
          chatHistory: [...prev.chatHistory, {
            id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            role: "assistant",
            content: result.response,
            timestamp: Date.now(),
            moodContext: result.newMood
              ? (result.newMood as "positive" | "negative" | "neutral" | "mixed" | "unknown")
              : prev.mood,
          }],
          inputValue: "",
          isProcessing: false,
          showTypingIndicator: false,
        }));

        // Update mood if changed
        if (result.newMood && result.newMood !== prev.mood) {
          setState((prev) => ({
            ...prev,
            mood: result.newMood,
            confidence: 0.6, // Default confidence when mood changes
            uncertainty: false,
            source: "multimodal",
          }));
        }

        // Play TTS response
        speakText(result.response);
      } else {
        // Error case
        setState((prev) => ({
          ...prev,
          chatHistory: [...prev.chatHistory, {
            id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            role: "assistant",
            content: result.error || "Sorry, I'm having trouble right now.",
            timestamp: Date.now(),
            moodContext: prev.mood,
          }],
          inputValue: "",
          isProcessing: false,
          showTypingIndicator: false,
        }));
      }
    } catch (err) {
      console.error("Send message error:", err);
      setState((prev) => ({
        ...prev,
        chatHistory: [...prev.chatHistory, {
          id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          role: "assistant",
          content:
            "I'm sorry, I'm having trouble connecting right now. Please try again.",
          timestamp: Date.now(),
          moodContext: prev.mood,
        }],
        inputValue: "",
        isProcessing: false,
        showTypingIndicator: false,
      }));
    }
  }, [state.mood, chatService]);

  // Speak text via Web Speech API
  const speakText = useCallback((text: string) => {
    if ("speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.volume = 1;

      // Adjust voice based on mood
      if (state.mood === "positive") {
        utterance.rate = 1.1;
        utterance.pitch = 1.05;
      } else if (state.mood === "negative") {
        utterance.rate = 0.9;
        utterance.pitch = 0.95;
      }

      utterance.onstart = () => {
        setState((prev) => ({ ...prev, isSpeaking: true }));
      };
      utterance.onend = () => {
        setState((prev) => ({ ...prev, isSpeaking: false }));
      };

      window.speechSynthesis.speak(utterance);
    }
  }, [state.mood]);

  // Start voice listening
  
  // Start voice listening
  const startVoiceListening = useCallback(() => {
    if (state.isListening) return;

    navigator.mediaDevices
      .getUserMedia({ audio: true, video: false })
      .then((stream) => {
        setMediaStream(stream);
        setState((prev) => ({ ...prev, isListening: true }));

        const SpeechRecognition =
          (window as any).SpeechRecognition ||
          (window as any).webkitSpeechRecognition;

        if (SpeechRecognition) {
          const recognitionInstance = new SpeechRecognition();
          recognitionInstance.continuous = false;
          recognitionInstance.interimResults = true;
          recognitionInstance.lang = "en-US";

          recognitionInstance.onstart = () => {
            setState((prev) => ({ ...prev, isListening: true }));
          };

          recognitionInstance.onresult = (event: any) => {
            const transcript =
              event.results[event.results.length - 1][0].transcript;

            setState((prev) => ({ ...prev, inputValue: transcript }));

            if (event.results[event.results.length - 1].isFinal) {
              setState((prev) => ({ ...prev, isProcessing: true }));

              sendMessage().finally(() => {
                setState((prev) => ({ ...prev, isProcessing: false }));
              });
            }
          };

          recognitionInstance.onerror = (event: any) => {
            console.error("Speech recognition error:", event.error);
            setState((prev) => ({ ...prev, isListening: false }));
          };

          recognitionInstance.onend = () => {
            setState((prev) => ({ ...prev, isListening: false }));

            stream.getTracks().forEach((track: MediaStreamTrack) => {
              track.stop();
            });

            setMediaStream(null);
          };

          recognitionInstance.start();
        } else {
          console.error("SpeechRecognition not supported");
          stream.getTracks().forEach((track: MediaStreamTrack) => {
            track.stop();
          });
          setMediaStream(null);
          setState((prev) => ({ ...prev, isListening: false }));
        }
      })
      .catch((err) => {
        console.error("Microphone access denied:", err);
        setState((prev) => ({ ...prev, isListening: false }));
      });
  }, [state.isListening, sendMessage]);

  // Stop voice listening
  const stopVoiceListening = useCallback(() => {
    setState((prev) => ({ ...prev, isListening: false }));
    if (mediaStream) {
      mediaStream.getTracks().forEach((track) => track.stop());
    }
    setMediaStream(null);
    if (recognition) {
      recognition.stop();
    }
  }, []);

  // Handle window blur/unload - cleanup
  useEffect(() => {
    return () => {
      stopVoiceListening();
      if (mediaStream) {
        mediaStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [stopVoiceListening]);

  // Auto-save chat history periodically
  useEffect(() => {
    const saveTimeout = setTimeout(() => {
      chatService.saveHistoryNow();
    }, 5000);

    return () => {
      clearTimeout(saveTimeout);
      chatService.saveHistoryNow();
    };
  }, [chatService]);

  // Typing indicator auto-hide
  useEffect(() => {
    if (state.showTypingIndicator && !state.isProcessing) {
      const hideTimeout = setTimeout(() => {
        setState((prev) => ({ ...prev, showTypingIndicator: false }));
      }, 3000);
      return () => clearTimeout(hideTimeout);
    }
  }, [state.showTypingIndicator, state.isProcessing]);

  // Conversation starters based on mood
  const openers = useMemo(() => {
    return conversationOpeners[state.mood as "positive" | "negative" | "neutral" | "mixed" | "unknown"] || conversationOpeners.unknown;
  }, [state.mood]);

  // AI response based on current mood
  const aiResponse = useMemo(() => {
    if (state.mood === "pending") {
      return "Hello! I'm Mood Companion. How are you feeling today?";
    }

    if (state.uncertainty) {
      return "I'm having trouble reading your emotional signals right now. Would you like to tell me how you're feeling?";
    }

    if (state.mood === "positive") {
      return "I'm picking up positive emotional signals! That's great to hear. How can I help you today?";
    }

    if (state.mood === "negative") {
      return "I'm noticing some negative emotional signals. I'm here if you want to talk or need support.";
    }

    if (state.mood === "neutral") {
      return "I'm reading a neutral emotional state. Is everything okay, or would you like to chat?";
    }

    return "Hello! I'm Mood Companion. How are you feeling today?";
  }, [state.mood, state.uncertainty]);

  // --- UI Rendering ---

  return (
    <div className="min-h-screen bg-bg-deep text-text-primary">
      <Header />

      <main className="max-w-7xl mx-auto py-6 px-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">

          {/* Left Column: Conversation History */}
          <div className="col-span-1 md:col-span-2 lg:col-span-2 space-y-3 max-h-80 overflow-y-auto">
            {/* Conversation Title/Status Area */}
            <Card className="p-3 mb-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Mood Companion</span>
                <small className="text-xs text-slate-500">
                  {state.chatHistory.length} messages
                </small>
              </div>
            </Card>

            {/* Conversation Messages */}
            {state.chatHistory.map((msg) => (
              <div
                key={msg.id}
                className={`p-3 rounded ${msg.role === "user" ? "bg-slate-800 text-white self-end" : "bg-bg-card text-slate-300 self-start max-w-70"}`}
              >
                <div className="flex items-start gap-2">
                  <span className="font-medium text-sm">
                    {msg.role === "user" ? "You" : "Mood Companion"}
                  </span>
                  {msg.moodContext && (
                    <span className="text-xs ml-2">
                      {getMoodLabel(msg.moodContext)}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm">{msg.content}</p>
              </div>
            ))}

            {/* Conversation Starter (when empty or at bottom) */}
            {state.chatHistory.length === 0 && (
              <div className="p-4 text-center text-slate-500 border rounded border-slate-700">
                {openers[Math.floor(Math.random() * openers.length)]}
              </div>
            )}

            {/* Send Message Area */}
            <Card className="p-3 border-t border-slate-700">
              <div className="flex gap-2">
                <Input
                  ref={inputRef}
                  placeholder="Type a message..."
                  value={state.inputValue}
                  onChange={handleInputChange}
                  disabled={state.isProcessing || state.isListening}
                />
                <Button
                  onClick={sendMessage}
                  disabled={state.isProcessing || state.isListening}
                  className="px-4 py-2"
                >
                  {state.isProcessing ? "Sending..." : "Send"}
                </Button>
              </div>
              {state.showTypingIndicator && (
                <p className="text-xs text-slate-400 mt-1">
                  Mood Companion is thinking...
                </p>
              )}
            </Card>
          </div>

          {/* Right Column: Mood & Controls */}
          <div className="col-span-1 lg:col-span-1 space-y-3">
            {/* Mood Status */}
            <Card>
              <h5 className="text-sm font-medium text-slate-400 mb-2">Current Mood</h5>
              <MoodIndicator
                className="text-lg"
                state={state.mood as "positive" | "negative" | "neutral" | "mixed" | "unknown"}
              />
              <p className="text-xs text-slate-400">
                Confidence: {Math.round(state.confidence * 100)}%
              </p>
              {state.uncertainty && (
                <p className="text-xs text-amber-400">
                  Uncertain state — mood is a contextual signal only
                </p>
              )}
            </Card>

            {/* Voice Emotion */}
            <Card>
              <h5 className="text-sm font-medium text-slate-400 mb-2">Voice Emotion</h5>
              <VoiceEmotionDisplay
                emotion={state.voiceEmotion}
                confidence={state.voiceConfidence}
              />
            </Card>

            {/* Mood-Aware AI Response */}
            <Card>
              <h5 className="text-sm font-medium text-slate-400 mb-3">AI Companion</h5>
              <p className="text-slate-400">{aiResponse}</p>
            </Card>

            {/* Controls */}
            <Card>
              <h5 className="text-sm font-medium text-slate-400 mb-3">Controls</h5>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={state.previewVisible}
                    onChange={(e) => setState((prev) => ({ ...prev, previewVisible: e.target.checked }))}
                    className="rounded bg-slate-800 text-teal-300 cursor-pointer"
                  />
                  <span className="text-slate-400">Camera preview</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={state.voiceAnalysisEnabled}
                    onChange={(e) => setState((prev) => ({ ...prev, voiceAnalysisEnabled: e.target.checked }))}
                    className="rounded bg-slate-800 text-teal-300 cursor-pointer"
                  />
                  <span className="text-slate-400">Voice analysis</span>
                </label>
              </div>

              {/* Microphone toggle */}
              <div className="mt-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={state.micStatus !== "disabled"}
                    onChange={toggleMic}
                    className="rounded bg-slate-800 text-teal-300 cursor-pointer"
                  />
                  <span className="text-slate-400">
                    {state.micStatus === "active" ? "Disable microphone" : "Enable microphone"}
                  </span>
                </label>
              </div>
            </Card>

            {/* Layout toggle */}
            <Card>
              <h5 className="text-sm font-medium text-slate-400 mb-2">Layout</h5>
              <div className="space-y-1">
                <label>
                  <input
                    type="radio"
                    name="layout"
                    value="side-by-side"
                    checked={state.layout === "side-by-side"}
                    onChange={() =>
                      setState((prev) => ({ ...prev, layout: "side-by-side" }))
                    }
                    className="rounded bg-slate-800 text-teal-300 cursor-pointer"
                  />
                  <span className="text-slate-400">Side-by-side (default)</span>
                </label>
                <label>
                  <input
                    type="radio"
                    name="layout"
                    value="floating"
                    checked={state.layout === "floating"}
                    onChange={() =>
                      setState((prev) => ({ ...prev, layout: "floating" }))
                    }
                    className="rounded bg-slate-800 text-teal-300 cursor-pointer"
                  />
                  <span className="text-slate-400">Floating camera</span>
                </label>
              </div>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
};

// --- Helper functions ---

function getMoodBorderColor(mood: "positive" | "negative" | "neutral" | "mixed" | "unknown"): string {
  const colors: Record<string, string> = {
    positive: "teal-500",
    negative: "red-500",
    neutral: "slate-500",
    mixed: "purple-500",
    unknown: "gray-500",
  };
  return colors[mood] || "gray-500";
}

function getMoodLabel(mood: "positive" | "negative" | "neutral" | "mixed" | "unknown"): string {
  const labels: Record<string, string> = {
    positive: "Positive",
    negative: "Negative",
    neutral: "Neutral",
    mixed: "Mixed",
    unknown: "Unknown",
  };
  return labels[mood] || "Unknown";
}

const toggleMic = () => {};
