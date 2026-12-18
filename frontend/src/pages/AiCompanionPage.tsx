import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card } from "../components/common/Card";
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
  type FacialExpressionLabel,
} from "../services/emotionService";
import {
  AIChatService,
  type ChatMood,
  type Message,
  conversationOpeners,
} from "../services/aiChatService";

interface AiCompanionState {
  mood: FacialExpressionLabel | "pending";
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

  const moodCategory: ChatMood = state.mood === "joy" ? "positive"
    : state.mood === "anger" || state.mood === "contempt" || state.mood === "disgust" || state.mood === "fear" || state.mood === "sadness" ? "negative"
    : state.mood === "surprise" ? "mixed"
    : state.mood === "neutral" ? "neutral" : "unknown";

  const speakText = useCallback((text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = moodCategory === "positive" ? 1.05 : moodCategory === "negative" ? 0.95 : 1;
    utterance.onstart = () => setState((prev) => ({ ...prev, isSpeaking: true }));
    utterance.onend = () => setState((prev) => ({ ...prev, isSpeaking: false }));
    utterance.onerror = () => setState((prev) => ({ ...prev, isSpeaking: false }));
    window.speechSynthesis.speak(utterance);
  }, [moodCategory]);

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
      state.mood === "pending" || state.uncertainty || moodCategory === "unknown" ? undefined : moodCategory;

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
  }, [chatService, speakText, state.inputValue, state.isProcessing, state.mood, state.uncertainty, moodCategory]);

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
    () => conversationOpeners[state.mood === "pending" ? "unknown" : moodCategory],
    [state.mood, moodCategory]
  );

  const aiResponse = useMemo(() => {
    if (state.mood === "pending" || state.uncertainty) {
      return "I don't have a reliable mood estimate yet. You can tell me how you're feeling, or simply ask me for help.";
    }
    if (moodCategory === "positive") return "Your available signals look positive. What would you like to work on today?";
    if (moodCategory === "negative") return "Your available signals may suggest a difficult moment. I can listen, help with a task, or suggest a distraction.";
    if (moodCategory === "mixed") return "Your available signals look mixed. We can take things one step at a time.";
    return "I'm ready to help with a conversation, a task, or a recommendation.";
  }, [moodCategory, state.mood, state.uncertainty]);

  const handleInputChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setState((prev) => ({ ...prev, inputValue: event.target.value }));
  }, []);

  return (
    <main className="relative max-w-7xl mx-auto py-6 px-4 sm:px-6">
        <div className="pointer-events-none absolute -top-12 left-1/4 h-56 w-56 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="pointer-events-none absolute top-24 right-8 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl" />
        <div className="relative grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <section className="col-span-1 md:col-span-2 lg:col-span-2 space-y-3">
            <Card className="border border-cyan-400/20 bg-slate-950/80 p-4 shadow-[0_0_32px_rgba(34,211,238,0.08)]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-300/30 bg-cyan-400/10 text-cyan-200 shadow-[0_0_22px_rgba(34,211,238,0.16)]">
                    <span className="text-xl">✦</span>
                  </div>
                  <div>
                    <div className="font-semibold tracking-wide text-slate-100">Mood Companion</div>
                    <div className="text-xs text-cyan-300/80">PERSONAL AI INTERFACE</div>
                  </div>
                </div>
                <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-400">{state.chatHistory.length} messages</span>
              </div>
            </Card>

            <div className="space-y-3 max-h-[28rem] overflow-y-auto">
              {state.chatHistory.map((message) => (
                <div
                  key={message.id}
                  className={`rounded-2xl border p-4 shadow-lg backdrop-blur ${message.role === "user" ? "ml-auto border-violet-400/20 bg-violet-500/10 text-slate-100" : "border-cyan-400/15 bg-slate-950/75 text-slate-300"} max-w-[92%]`}
                >
                  <div className="text-sm font-medium">
                    {message.role === "user" ? "You" : "Mood Companion"}
                  </div>
                  <p className="mt-1 text-sm leading-6 whitespace-pre-wrap">{message.content}</p>
                  {message.recommendations && message.recommendations.length > 0 && (
                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      {message.recommendations.map((item, index) => (
                        <article key={`${item.type}-${item.title}-${index}`} className="rounded-xl border border-cyan-300/20 bg-slate-900/80 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan-300">{item.type === "movies" ? "Movie pick" : item.type === "music" ? "Music pick" : "Activity idea"}</div>
                          <h4 className="mt-1 font-semibold text-slate-100">{item.title}</h4>
                          <p className="mt-0.5 text-xs text-violet-200">{item.subtitle}</p>
                          <p className="mt-2 text-xs leading-5 text-slate-400">{item.reason}</p>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {state.chatHistory.length === 0 && (
                <div className="p-4 text-center text-slate-500 border rounded border-slate-700">
                  {openers[0]}
                </div>
              )}
            </div>

            <Card className="border border-violet-400/20 bg-slate-950/85 p-3 shadow-[0_0_28px_rgba(139,92,246,0.07)]">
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
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <Button onClick={() => void startVoiceListening()} disabled={state.isListening || state.isProcessing || !state.voiceAnalysisEnabled}>
                  {state.isListening ? "Listening..." : "Start voice input"}
                </Button>
                {state.isListening && <Button onClick={stopVoiceListening}>Stop listening</Button>}
                {state.isSpeaking && <Button onClick={() => window.speechSynthesis.cancel()}>Stop speech</Button>}
              </div>
              {state.isListening && <div className="mt-3 flex items-center gap-1.5 rounded-xl border border-cyan-400/20 bg-cyan-400/5 px-3 py-2 text-xs text-cyan-200"><span className="h-2 w-2 animate-pulse rounded-full bg-cyan-300" /> Listening for your voice</div>}
              {state.isSpeaking && <div className="mt-3 flex h-8 items-center gap-1 rounded-xl border border-violet-400/20 bg-violet-400/5 px-3">{[0,1,2,3,4,5,6,7,8,9,10,11].map((bar) => <span key={bar} className="h-3 w-1 rounded-full bg-violet-300/80 animate-pulse" style={{ animationDelay: `${bar * 70}ms`, height: `${10 + (bar % 4) * 4}px` }} />)}<span className="ml-2 text-xs text-violet-200">Speaking</span></div>}
              {state.showTypingIndicator && <p className="mt-2 text-xs text-cyan-200/80">Mood Companion is thinking...</p>}
            </Card>
          </section>

          <aside className="space-y-3">
            <Card className="border border-cyan-400/15 bg-slate-950/75 shadow-[0_0_24px_rgba(34,211,238,0.06)]">
              <h3 className="text-sm font-medium tracking-wide text-cyan-100 mb-2">Current Mood</h3>
              <MoodIndicator state={state.mood === "pending" ? "unknown" : state.mood} className="text-lg" />
              <p className="text-xs text-slate-400 mt-2">Confidence: {Math.round(state.confidence * 100)}%</p>
              {state.uncertainty && <p className="text-xs text-amber-400 mt-1">Uncertain estimate — mood is a contextual signal, not a definitive reading.</p>}
            </Card>

            <Card className="border border-violet-400/15 bg-slate-950/75">
              <h3 className="text-sm font-medium tracking-wide text-violet-100 mb-2">Companion Status</h3>
              <p className="text-slate-400">{aiResponse}</p>
              <p className="text-xs text-slate-500 mt-2">Mood source: {state.source}</p>
            </Card>

            <Card className="border border-slate-700/80 bg-slate-950/75">
              <h3 className="text-sm font-medium tracking-wide text-slate-200 mb-3">Controls</h3>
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
  );
};
