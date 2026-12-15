import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card } from "../components/common/Card";
import { Header } from "../components/layout/Header";
import { Button } from "../components/common/Button";
import { Input } from "../components/common/Input";
import { MoodIndicator } from "../components/common/MoodIndicator";
import {
  emotionApi,
  initializeLayout,
  getLayoutPreference,
  setLayoutPreference,
  saveLayoutPreference,
  type MoodStatus,
} from "../services/emotionService";
import {
  AIChatService,
  type ChatMood,
  type Message,
  conversationOpeners,
} from "../services/aiChatService";

interface AiCompanionState {
  mood: ChatMood | "pending";
  confidence: number;
  uncertainty: boolean;
  source: MoodStatus["source"];
  isListening: boolean;
  isProcessing: boolean;
  isSpeaking: boolean;
  chatHistory: Message[];
  inputValue: string;
  showTypingIndicator: boolean;
  layout: "side-by-side" | "floating";
  previewVisible: boolean;
  voiceAnalysisEnabled: boolean;
}

interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{
    0: { transcript: string };
    isFinal: boolean;
    length: number;
  }>;
}
interface RecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionConstructor = new () => RecognitionLike;

const initialState: AiCompanionState = {
  mood: "pending",
  confidence: 0,
  uncertainty: true,
  source: "pending",
  isListening: false,
  isProcessing: false,
  isSpeaking: false,
  chatHistory: [],
  inputValue: "",
  showTypingIndicator: false,
  layout: "side-by-side",
  previewVisible: true,
  voiceAnalysisEnabled: true,
};

export const AiCompanionPage: React.FC = () => {
  const [state, setState] = useState<AiCompanionState>(initialState);
  const chatService = useMemo(() => new AIChatService(), []);
  const recognitionRef = useRef<RecognitionLike | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    initializeLayout();
    const savedLayout = getLayoutPreference();
    setState((prev) => ({
      ...prev,
      layout: savedLayout.type,
      chatHistory: chatService.getChatHistory(),
    }));
    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
      chatService.saveHistoryNow();
    };
  }, [chatService]);

  useEffect(() => {
    let active = true;
    emotionApi.getCurrentMood().then((result) => {
      if (!active || !result.success || !result.mood) return;
      setState((prev) => ({
        ...prev,
        mood: result.mood?.emotion ?? "unknown",
        confidence: result.mood?.confidence ?? 0,
        uncertainty: result.mood?.uncertainty ?? true,
        source: result.mood?.source ?? "pending",
      }));
    });
    return () => { active = false; };
  }, []);

  const speakText = useCallback((text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = state.mood === "positive" ? 1.05 : state.mood === "negative" ? 0.95 : 1;
    utterance.onstart = () => setState((prev) => ({ ...prev, isSpeaking: true }));
    utterance.onend = () => setState((prev) => ({ ...prev, isSpeaking: false }));
    utterance.onerror = () => setState((prev) => ({ ...prev, isSpeaking: false }));
    window.speechSynthesis.speak(utterance);
  }, [state.mood]);

  const sendMessage = useCallback(async (messageOverride?: string) => {
    const message = (messageOverride ?? state.inputValue).trim();
    if (!message || state.isProcessing) return;

    setState((prev) => ({
      ...prev,
      isProcessing: true,
      showTypingIndicator: true,
      inputValue: messageOverride ?? prev.inputValue,
    }));

    const moodContext: ChatMood | undefined =
      state.mood === "pending" || state.uncertainty ? undefined : state.mood;

    const result = await chatService.sendMessage(message, moodContext);
    const history = chatService.getChatHistory();

    setState((prev) => ({
      ...prev,
      chatHistory: history,
      inputValue: "",
      isProcessing: false,
      showTypingIndicator: false,
    }));

    if (result.success) speakText(result.response);
  }, [chatService, speakText, state.inputValue, state.isProcessing, state.mood, state.uncertainty]);

  const startVoiceListening = useCallback(async () => {
    if (state.isListening || !state.voiceAnalysisEnabled) return;
    const speechWindow = window as Window & {
      SpeechRecognition?: RecognitionConstructor;
      webkitSpeechRecognition?: RecognitionConstructor;
    };
    const SpeechRecognitionClass = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognitionClass) {
      console.error("Speech recognition is not supported by this browser.");
      return;
    }

    try {
      // Request permission explicitly before starting speech recognition.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      const recognition = new SpeechRecognitionClass();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = "en-US";
      recognition.onresult = (event) => {
        const result = event.results[event.results.length - 1];
        const transcript = result?.[0]?.transcript ?? "";
        setState((prev) => ({ ...prev, inputValue: transcript }));
        if (result?.isFinal && transcript.trim()) {
          void sendMessage(transcript);
        }
      };
      recognition.onerror = (event) => {
        console.error("Speech recognition error:", event.error);
        setState((prev) => ({ ...prev, isListening: false }));
      };
      recognition.onend = () => {
        stream.getTracks().forEach((track) => track.stop());
        recognitionRef.current = null;
        setState((prev) => ({ ...prev, isListening: false }));
      };
      recognitionRef.current = recognition;
      setState((prev) => ({ ...prev, isListening: true }));
      recognition.start();
    } catch (error) {
      console.error("Microphone permission or startup failed:", error);
      setState((prev) => ({ ...prev, isListening: false }));
    }
  }, [sendMessage, state.isListening, state.voiceAnalysisEnabled]);

  const stopVoiceListening = useCallback(() => {
    recognitionRef.current?.stop();
    setState((prev) => ({ ...prev, isListening: false }));
  }, []);

  const changeLayout = useCallback((layout: "side-by-side" | "floating") => {
    const current = getLayoutPreference();
    const next = { ...current, type: layout };
    setLayoutPreference(next);
    saveLayoutPreference();
    setState((prev) => ({ ...prev, layout }));
  }, []);

  const openers = useMemo(
    () => conversationOpeners[state.mood === "pending" ? "unknown" : state.mood],
    [state.mood]
  );

  const aiResponse = useMemo(() => {
    if (state.mood === "pending" || state.uncertainty) {
      return "I don't have a reliable mood estimate yet. You can tell me how you're feeling, or simply ask me for help.";
    }
    if (state.mood === "positive") return "Your available signals look positive. What would you like to work on today?";
    if (state.mood === "negative") return "Your available signals may suggest a difficult moment. I can listen, help with a task, or suggest a distraction.";
    if (state.mood === "mixed") return "Your available signals look mixed. We can take things one step at a time.";
    return "I'm ready to help with a conversation, a task, or a recommendation.";
  }, [state.mood, state.uncertainty]);

  const handleInputChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setState((prev) => ({ ...prev, inputValue: event.target.value }));
  }, []);

  return (
    <div className="min-h-screen bg-bg-deep text-text-primary">
      <Header />
      <main className="max-w-7xl mx-auto py-6 px-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <section className="col-span-1 md:col-span-2 lg:col-span-2 space-y-3">
            <Card className="p-3">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Mood Companion</span>
                <span className="text-xs text-slate-500">{state.chatHistory.length} messages</span>
              </div>
            </Card>

            <div className="space-y-3 max-h-[28rem] overflow-y-auto">
              {state.chatHistory.map((message) => (
                <div
                  key={message.id}
                  className={`p-3 rounded ${message.role === "user" ? "bg-slate-800 text-white ml-auto" : "bg-bg-card text-slate-300"} max-w-[85%]`}
                >
                  <div className="text-sm font-medium">
                    {message.role === "user" ? "You" : "Mood Companion"}
                  </div>
                  <p className="mt-1 text-sm whitespace-pre-wrap">{message.content}</p>
                </div>
              ))}
              {state.chatHistory.length === 0 && (
                <div className="p-4 text-center text-slate-500 border rounded border-slate-700">
                  {openers[0]}
                </div>
              )}
            </div>

            <Card className="p-3">
              <div className="flex gap-2">
                <Input
                  ref={inputRef}
                  placeholder="Type a message..."
                  value={state.inputValue}
                  onChange={handleInputChange}
                  disabled={state.isProcessing || state.isListening}
                />
                <Button onClick={() => void sendMessage()} disabled={state.isProcessing || !state.inputValue.trim()}>
                  {state.isProcessing ? "Sending..." : "Send"}
                </Button>
              </div>
              <div className="flex gap-2 mt-3">
                <Button onClick={() => void startVoiceListening()} disabled={state.isListening || state.isProcessing || !state.voiceAnalysisEnabled}>
                  {state.isListening ? "Listening..." : "Start voice input"}
                </Button>
                {state.isListening && <Button onClick={stopVoiceListening}>Stop listening</Button>}
                {state.isSpeaking && <Button onClick={() => window.speechSynthesis.cancel()}>Stop speech</Button>}
              </div>
              {state.showTypingIndicator && <p className="text-xs text-slate-400 mt-2">Mood Companion is thinking...</p>}
            </Card>
          </section>

          <aside className="space-y-3">
            <Card>
              <h3 className="text-sm font-medium text-slate-400 mb-2">Current Mood</h3>
              <MoodIndicator state={state.mood === "pending" ? "unknown" : state.mood} className="text-lg" />
              <p className="text-xs text-slate-400 mt-2">Confidence: {Math.round(state.confidence * 100)}%</p>
              {state.uncertainty && <p className="text-xs text-amber-400 mt-1">Uncertain estimate — mood is a contextual signal, not a definitive reading.</p>}
            </Card>

            <Card>
              <h3 className="text-sm font-medium text-slate-400 mb-2">AI Companion</h3>
              <p className="text-slate-400">{aiResponse}</p>
              <p className="text-xs text-slate-500 mt-2">Mood source: {state.source}</p>
            </Card>

            <Card>
              <h3 className="text-sm font-medium text-slate-400 mb-3">Controls</h3>
              <label className="flex items-center gap-2 cursor-pointer mb-2">
                <input
                  type="checkbox"
                  checked={state.voiceAnalysisEnabled}
                  onChange={(event) => {
                    if (!event.target.checked) stopVoiceListening();
                    setState((prev) => ({ ...prev, voiceAnalysisEnabled: event.target.checked }));
                  }}
                />
                <span className="text-slate-400">Enable voice input</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer mb-3">
                <input
                  type="checkbox"
                  checked={state.previewVisible}
                  onChange={(event) => setState((prev) => ({ ...prev, previewVisible: event.target.checked }))}
                />
                <span className="text-slate-400">Show camera preview on monitor page</span>
              </label>
              <div className="text-xs text-slate-500 mb-2">Camera layout</div>
              <label className="flex items-center gap-2">
                <input type="radio" name="companion-layout" checked={state.layout === "side-by-side"} onChange={() => changeLayout("side-by-side")} />
                <span className="text-slate-400">Side-by-side (default)</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="companion-layout" checked={state.layout === "floating"} onChange={() => changeLayout("floating")} />
                <span className="text-slate-400">Floating camera</span>
              </label>
            </Card>
          </aside>
        </div>
      </main>
    </div>
  );
};
