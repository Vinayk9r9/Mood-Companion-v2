import React, { useEffect, useRef, useState, useCallback } from "react";
import { Card } from "../components/common/Card";
import { MoodIndicator } from "../components/common/MoodIndicator";
import { Header } from "../components/layout/Header";
import { emotionApi, type FusionResult, type MoodStatus, type CameraMicStatus, type LayoutPreference, getLayoutPreference, setCameraEnabled, setMicrophoneEnabled, setCameraActive, setMicrophoneActive, initializeLayout, saveLayoutPreference } from "../services/emotionService";
import { Button } from "../components/common/Button";
import { Input } from "../components/common/Input";

// --- Types for page state ---

interface LiveMonitorState {
  facialEmotion: "positive" | "negative" | "neutral" | "mixed" | "unknown" | "pending";
  facialConfidence: number;
  voiceEmotion: "positive" | "negative" | "neutral" | "mixed" | "unknown" | "pending";
  voiceConfidence: number;
  combinedEmotion: "positive" | "negative" | "neutral" | "mixed" | "unknown" | "pending";
  combinedConfidence: number;
  agreementScore: number;
  signalQuality: number;
  uncertainty: boolean;
  mood: "positive" | "negative" | "neutral" | "mixed" | "unknown" | "pending";
  confidence: number;
  uncertaintyFlag: boolean;
  source: "facial" | "voice" | "multimodal" | "pending";
  cameraStatus: "active" | "inactive" | "disabled";
  micStatus: "active" | "inactive" | "disabled";
  layout: LayoutPreference;
  cameraPreviewVisible: boolean;
  voiceAnalysisEnabled: boolean;
  frameTimeout: NodeJS.Timeout | null;
  audioStream: MediaStream | null;
  isProcessing: boolean;
}

const initialState: LiveMonitorState = {
  facialEmotion: "pending",
  facialConfidence: 0,
  voiceEmotion: "pending",
  voiceConfidence: 0,
  combinedEmotion: "pending",
  combinedConfidence: 0,
  agreementScore: 0,
  signalQuality: 0,
  uncertainty: true,
  mood: "pending",
  confidence: 0,
  uncertaintyFlag: true,
  source: "pending",
  cameraStatus: "disabled",
  micStatus: "disabled",
  layout: getLayoutPreference(),
  cameraPreviewVisible: true,
  voiceAnalysisEnabled: true,
  frameTimeout: null,
  audioStream: null,
  isProcessing: false,
};

// --- Camera Preview Component ---

const CameraPreview: React.FC = ({
  videoRef,
  showPreview,
  onFrameProcessed,
}: {
  videoRef: React.RefObject<HTMLVideoElement>;
  showPreview: boolean;
  onFrameProcessed?: (frameBase64: string | null) => void;
}) => {
  const [isStreaming, setIsStreaming] = useState(false);

  useEffect(() => {
    if (!showPreview) {
      setIsStreaming(false);
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      return;
    }

    const startStream = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
          audio: false,
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setIsStreaming(true);
        cameraMicStatus.cameraActive = true;

        // Process video frames periodically
        const processFrame = () => {
          if (!videoRef.current?.srcObject || !showPreview) return;

          const canvas = document.createElement("canvas");
          canvas.width = videoRef.current.videoWidth;
          canvas.height = videoRef.current.videoHeight;
          const ctx = canvas.getContext("2d");
          if (!ctx) return;

          ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);

          // Convert to base64 for backend transmission
          const dataURL = canvas.toDataURL("image/jpeg", 0.8);
          const base64Data = dataURL.split(",")[1];

          if (onFrameProcessed) {
            onFrameProcessed(base64Data);
          }
        };

        // Process every 1500ms (1.5 seconds, ~6-7 FPS target)
        const frameId = setInterval(processFrame, 1500);

        return () => {
          clearInterval(frameId);
          if (stream) {
            stream.getTracks().forEach((track) => track.stop());
          }
          setIsStreaming(false);
          cameraMicStatus.cameraActive = false;
        };
      } catch (err) {
        console.error("Camera access denied or failed:", err);
        setIsStreaming(false);
        cameraMicStatus.cameraActive = false;
        cameraMicStatus.cameraEnabled = false;
      }
    };

    startStream();

    return () => {
      // Cleanup on unmount
    }
  }, [showPreview]);

  return null;
};

// --- Face Emotion Display Component ---

const FaceEmotionDisplay: React.FC = ({
  emotion,
  confidence,
}: {
  emotion: "positive" | "negative" | "neutral" | "mixed" | "unknown" | "pending";
  confidence: number;
}) => {
  const emotionLabels: Record<string, { label: string; color: string; bgColor: string }> = {
    positive: { label: "Positive", color: "white", bgColor: "rgba(16, 185, 129, 0.2)" },
    negative: { label: "Negative", color: "white", bgColor: "rgba(239, 68, 68, 0.2)" },
    neutral: { label: "Neutral", color: "white", bgColor: "rgba(107, 114, 128, 0.2)" },
    mixed: { label: "Mixed", color: "white", bgColor: "rgba(139, 92, 246, 0.2)" },
    unknown: { label: "Unknown", color: "white", bgColor: "rgba(169, 169, 169, 0.2)" },
    pending: { label: "Pending", color: "slate-400", bgColor: "rgba(0, 0, 0, 0.3)" },
  };

  const labelInfo = emotionLabels[emotion] || emotionLabels["unknown"];

  return (
    <Card>
      <h4 className="text-sm font-medium text-slate-400 mb-3">Facial Expression</h4>
      <div className="flex items-center gap-3">
        <span className="text-xl font-bold" style={{ color: labelInfo.color }}>
          {labelInfo.label}
        </span>
        <div
          style={{
            width: "80px",
            height: "8px",
            background: labelInfo.bgColor,
            borderRadius: "4px",
            marginLeft: "10px",
            flexGrow: 1,
          }}
        />
      </div>
      <p className="text-xs text-slate-500 mt-1">
        Confidence: {Math.round(confidence * 100)}%
      </p>
    </Card>
  );
};

// --- Voice Emotion Display Component ---

const VoiceEmotionDisplay: React.FC = ({
  emotion,
  confidence,
}: {
  emotion: "positive" | "negative" | "neutral" | "mixed" | "unknown" | "pending";
  confidence: number;
}) => {
  const emotionLabels: Record<string, { label: string; color: string; bgColor: string }> = {
    positive: { label: "Upbeat", color: "white", bgColor: "rgba(16, 185, 129, 0.2)" },
    negative: { label: "Somber", color: "white", bgColor: "rgba(239, 68, 68, 0.2)" },
    neutral: { label: "Neutral", color: "white", bgColor: "rgba(107, 114, 128, 0.2)" },
    mixed: { label: "Mixed", color: "white", bgColor: "rgba(139, 92, 246, 0.2)" },
    unknown: { label: "Unknown", color: "white", bgColor: "rgba(169, 169, 169, 0.2)" },
    pending: { label: "Pending", color: "slate-400", bgColor: "rgba(0, 0, 0, 0.3)" },
  };

  const labelInfo = emotionLabels[emotion] || emotionLabels["unknown"];

  return (
    <Card>
      <h4 className="text-sm font-medium text-slate-400 mb-3">Voice Emotion</h4>
      <div className="flex items-center gap-3">
        <span className="text-xl font-bold" style={{ color: labelInfo.color }}>
          {labelInfo.label}
        </span>
        <div
          style={{
            width: "80px",
            height: "8px",
            background: labelInfo.bgColor,
            borderRadius: "4px",
            marginLeft: "10px",
            flexGrow: 1,
          }}
        />
      </div>
      <p className="text-xs text-slate-500 mt-1">
        Confidence: {Math.round(confidence * 100)}%
      </p>
    </Card>
  );
};

// --- Fusion Result Display Component ---

const FusionDisplay: React.FC = ({
  combinedEmotion,
  combinedConfidence,
  agreementScore,
  signalQuality,
  uncertainty,
}: {
  combinedEmotion: "positive" | "negative" | "neutral" | "mixed" | "unknown" | "pending";
  combinedConfidence: number;
  agreementScore: number;
  signalQuality: number;
  uncertainty: boolean;
}) => {
  const emotionLabels: Record<string, { label: string; color: string; bgColor: string }> = {
    positive: { label: "Positive", color: "white", bgColor: "rgba(16, 185, 129, 0.2)" },
    negative: { label: "Negative", color: "white", bgColor: "rgba(239, 68, 68, 0.2)" },
    neutral: { label: "Neutral", color: "white", bgColor: "rgba(107, 114, 128, 0.2)" },
    mixed: { label: "Mixed", color: "white", bgColor: "rgba(139, 92, 246, 0.2)" },
    unknown: { label: "Uncertain", color: "white", bgColor: "rgba(169, 169, 169, 0.2)" },
    pending: { label: "Pending", color: "slate-400", bgColor: "rgba(0, 0, 0, 0.3)" },
  };

  const labelInfo = emotionLabels[combinedEmotion] || emotionLabels["unknown"];

  return (
    <Card>
      <h4 className="text-sm font-medium text-slate-400 mb-3">Combined Mood</h4>
      <div className="flex items-center gap-3">
        <span className="text-xl font-bold" style={{ color: labelInfo.color }}>
          {labelInfo.label}
        </span>
        <div
          style={{
            width: "80px",
            height: "8px",
            background: labelInfo.bgColor,
            borderRadius: "4px",
            marginLeft: "10px",
            flexGrow: 1,
          }}
        />
      </div>
      <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
        <div>
          <span className="text-slate-400">Agreement:</span>
          <span style={{ color: agreementScore > 0.6 ? "teal-400" : "red-400" }}>
            {Math.round(agreementScore * 100)}%
          </span>
        </div>
        <div>
          <span className="text-slate-400">Signal quality:</span>
          <span style={{ color: signalQuality > 0.6 ? "teal-400" : "amber-400" }}>
            {Math.round(signalQuality * 100)}%
          </span>
        </div>
      </div>
      <p className="text-xs text-slate-500 mt-2">
        Confidence: {Math.round(combinedConfidence * 100)}%
      </p>
      {uncertainty && (
        <p className="text-xs text-amber-400 mt-1">
          Uncertain state — mood estimate may not accurately reflect feelings
        </p>
      )}
    </Card>
  );
};

// --- Mood Status Display Component ---

const MoodStatusDisplay: React.FC = ({
  mood,
  confidence,
  uncertainty,
}: {
  mood: "positive" | "negative" | "neutral" | "mixed" | "unknown" | "pending";
  confidence: number;
  uncertainty: boolean;
}) => {
  const moodLabels: Record<string, { label: string; color: string; bgColor: string }> = {
    positive: { label: "Happy", color: "white", bgColor: "rgba(16, 185, 129, 0.2)" },
    negative: { label: "Sad", color: "white", bgColor: "rgba(239, 68, 68, 0.2)" },
    neutral: { label: "Calm", color: "white", bgColor: "rgba(107, 114, 128, 0.2)" },
    mixed: { label: "Mixed", color: "white", bgColor: "rgba(139, 92, 246, 0.2)" },
    unknown: { label: "Uncertain", color: "white", bgColor: "rgba(169, 169, 169, 0.2)" },
    pending: { label: "Pending", color: "slate-400", bgColor: "rgba(0, 0, 0, 0.3)" },
  };

  const labelInfo = moodLabels[mood] || moodLabels["unknown"];
  const displayConfidence = uncertainty ? 0 : confidence;

  return (
    <Card>
      <h4 className="text-sm font-medium text-slate-400 mb-3">Current Mood</h4>
      <MoodIndicator
        className="text-lg"
        state={mood}
      />
      <div className="mt-3 p-3 rounded rounded-lg" style={{ background: labelInfo.bgColor }}>
        <p className="font-medium" style={{ color: labelInfo.color }}>
          {labelInfo.label}
        </p>
        <p className="text-xs text-slate-400">
          Confidence: {Math.round(displayConfidence * 100)}%
        </p>
        {uncertainty && (
          <p className="text-xs text-amber-400">
            Uncertain state — mood is a contextual signal only
          </p>
        )}
      </div>
    </Card>
  );
};

// --- Camera/Microphone Controls Bar ---

const CameraMicControls: React.FC = ({
  onToggleCamera,
  onToggleMic,
  onToggleLayout,
}: {
  onToggleCamera: (enabled: boolean) => void;
  onToggleMic: (enabled: boolean) => void;
  onToggleLayout: (layout: LayoutPreference) => void;
}) => {
  const status = getCameraMicStatus();

  return (
    <Card className="p-4">
      <h5 className="text-sm font-medium text-slate-400 mb-3">
        Input Controls
      </h5>
      <div className="grid grid-cols-2 gap-3 mb-3">
        <div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={status.cameraEnabled}
              onChange={(e) => {
                setCameraEnabled(e.target.checked);
                onToggleCamera(e.target.checked);
                if (e.target.checked) {
                  setCameraActive(true);
                } else {
                  setCameraActive(false);
                }
              }}
              className="rounded bg-slate-800 text-teal-300 cursor-pointer"
            />
            <span className="text-slate-400">Camera</span>
          </label>
        </div>
        <div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={status.microphoneEnabled}
              onChange={(e) => {
                setMicrophoneEnabled(e.target.checked);
                onToggleMic(e.target.checked);
                if (e.target.checked) {
                  setMicrophoneActive(true);
                } else {
                  setMicrophoneActive(false);
                }
              }}
              className="rounded bg-slate-800 text-teal-300 cursor-pointer"
            />
            <span className="text-slate-400">Microphone</span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="layout"
              value="side-by-side"
              checked={layoutPreference.type === "side-by-side"}
              onChange={(e) => onToggleLayout({ type: "side-by-side", ...layoutPreference })}
              className="rounded bg-slate-800 text-teal-300 cursor-pointer"
            />
            <span className="text-slate-400">Side-by-side</span>
          </label>
        </div>
        <div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="layout"
              value="floating"
              checked={layoutPreference.type === "floating"}
              onChange={(e) => onToggleLayout({ type: "floating", ...layoutPreference })}
              className="rounded bg-slate-800 text-teal-300 cursor-pointer"
            />
            <span className="text-slate-400">Floating camera</span>
          </label>
        </div>
      </div>

      <div className="mt-3">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={cameraPreviewVisible}
            onChange={(e) => {
              // Toggle visibility handled in parent
            }}
            className="rounded bg-slate-800 text-teal-300 cursor-pointer w-4 h-4"
          />
          <span className="text-slate-400">Preview visibility</span>
        </label>
      </div>
    </Card>
  );
};

// --- Layout Toggle Component ---

const LayoutToggle: React.FC = ({
  layout,
  onSetLayout,
}: {
  layout: LayoutPreference;
  onSetLayout: (pref: LayoutPreference) => void;
}) => {
  const handleLayoutChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (value === "side-by-side") {
      onSetLayout({ type: "side-by-side", position: "top-left", previewSize: "medium" });
    } else if (value === "floating") {
      onSetLayout({ type: "floating", position: layout.position, previewSize: "medium" });
    }
  };

  return (
    <div className="p-3 border rounded border-slate-700 mb-3">
      <h5 className="text-sm font-medium text-slate-400 mb-2">Camera Layout</h5>
      <label className="flex items-center gap-2">
        <input
          type="radio"
          name="layout-selector"
          value="side-by-side"
          checked={layout.type === "side-by-side"}
          onChange={handleLayoutChange}
          className="rounded bg-slate-800 text-teal-300 cursor-pointer"
        />
        <span className="text-slate-400">Side-by-side (default)</span>
      </label>
      <label className="flex items-center gap-2">
        <input
          type="radio"
          name="layout-selector"
          value="floating"
          checked={layout.type === "floating"}
          onChange={handleLayoutChange}
          className="rounded bg-slate-800 text-teal-300 cursor-pointer"
        />
        <span className="text-slate-400">Floating camera</span>
      </label>

      {layout.type === "floating" && (
        <div className="mt-2 text-xs text-slate-500">
          Position: {layout.position}
        </div>
      )}
    </div>
  );
};

// --- Main Live Monitor Page ---

export const LiveMonitorPage: React.FC = () => {
  const [state, setState] = useState<LiveMonitorState>(initialState);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [lastFusion, setLastFusion] = useState<FusionResult | null>(null);
  const [lastMood, setLastMood] = useState<MoodStatus | null>(null);
  const [framesProcessed, setFramesProcessed] = useState(0);

  // Initialize layout from saved preferences
  useEffect(() => {
    initializeLayout();
    saveLayoutPreference();
  }, []);

  // Subscribe to camera/mic status changes
  useEffect(() => {
    // No external subscription needed - state is local
  }, []);

  // Fetch initial mood status
  useEffect(() => {
    emotionApi.get("/api/v1/mood/current")
      .then((response: any) => {
        setLastMood(response.data);
      })
      .catch((err: any) => {
        console.error("Failed to initial mood:", err);
      });
  }, []);

  // Process a single facial frame
  const processSingleFrame = useCallback(async (frameBase64: string) => {
    try {
      const result = await emotionApi.analyzeFacialEmotion({
        frameData: frameBase64,
      });

      if (result.success && result.prediction) {
        setState((prev) => ({
          ...prev,
          facialEmotion: result.prediction.emotion,
          facialConfidence: result.prediction.confidence,
          frameTimeout: setTimeout(() => processSingleFrame(result.prediction), 1500),
        }));
      }
    } catch (err) {
      console.error("Frame processing error:", err);
    }
  }, []);

  // Update voice emotion (periodic check)
  useEffect(() => {
    let voiceInterval: NodeJS.Timeout;

    const checkVoice = async () => {
      // In a full implementation, would analyze actual microphone audio segments
      // For now, periodically check voice model status
      const availability = await emotionApi.checkVoiceAvailability();

      if (availability.available) {
        // Stub voice prediction - in production would use real audio analysis
        setState((prev) => ({
          ...prev,
          voiceEmotion: "neutral",
          voiceConfidence: 0.5,
        }));
      }
    };

    voiceInterval = setInterval(checkVoice, 5000);
    return () => clearInterval(voiceInterval);
  }, []);

  // Fuse emotions and update mood
  const updateFusedMood = useCallback(async () => {
    if (!lastFusion) return;

    try {
      const result = await emotionApi.fuseEmotions(
        lastFusion.facial,
        lastFusion.voice
      );

      if (result.success && result.fusion) {
        setLastFusion(result.fusion);

        // Convert fusion result to mood state
        const emotionMap: Record<string, "positive" | "negative" | "neutral" | "mixed" | "unknown"> = {
          positive: "positive",
          negative: "negative",
          neutral: "neutral",
          mixed: "mixed",
          uncertain: "unknown",
          unknown: "unknown",
        };

        const moodEmotion = emotionMap[result.fusion.combinedEmotion] || "unknown";

        setState((prev) => ({
          ...prev,
          combinedEmotion: moodEmotion,
          combinedConfidence: result.fusion.combinedConfidence,
          agreementScore: result.fusion.agreementScore,
          signalQuality: result.fusion.signalQuality,
          uncertainty: result.fusion.uncertainty,
          mood: moodEmotion,
          confidence: result.fusion.combinedConfidence,
          source: result.fusion.agreementScore > 0.5 ? "multimodal" : "uncertain",
        }));

        // Persist layout preference
        saveLayoutPreference();
      }
    } catch (err) {
      console.error("Fusion update error:", err);
    }
  }, [lastFusion]);

  // Main update loop - fetch facial prediction, then fuse with voice
  useEffect(() => {
    // Start facial frame processing
    const startFrameProcessing = () => {
      // Camera access is handled via the CameraPreview component
      // This effect just ensures the interval is set up
      if (state.cameraStatus !== "disabled" && state.cameraPreviewVisible) {
        // Process a frame
        processSingleFrame("")
          .then(() => {
            // Update fusion after facial prediction is available
            updateFusedMood();
          })
          .catch((err) => {
            console.error("Frame processing failed:", err);
          });
      }
    };

    // Set up interval for continuous processing
    const frameId = setInterval(startFrameProcessing, 2000); // 2 FPS target

    return () => {
      if (frameId) clearInterval(frameId);
    };
  }, [state.cameraStatus, state.cameraPreviewVisible, processSingleFrame, updateFusedMood]);

  // Initial mount - start processes
  useEffect(() => {
    // Check model availability on mount
    Promise.all([
      emotionApi.checkFacialAvailability(),
      emotionApi.checkVoiceAvailability(),
    ]).then(([facialAvail, voiceAvail]) => {
      // Update UI based on availability
      if (!facialAvail.available) {
        setState((prev) => ({
          ...prev,
          facialEmotion: "unknown",
          facialConfidence: 0,
        }));
      }

      if (!voiceAvail.available) {
        setState((prev) => ({
          ...prev,
          voiceEmotion: "unknown",
          voiceConfidence: 0,
        }));
      }
    });
  }, []);

  // Update camera/mic status display based on service state
  useEffect(() => {
    // Sync UI with internal status
    setState((prev) => ({
      ...prev,
      cameraStatus: state.cameraEnabled && !state.cameraActive ? "active" :
                    state.cameraEnabled && state.cameraActive ? "active" :
                    "disabled",
      micStatus: state.microphoneEnabled && !state.microphoneActive ? "active" :
                 state.microphoneEnabled && state.microphoneActive ? "active" :
                 "disabled",
    }));
  }, [state.cameraEnabled, state.microphoneEnabled, state.cameraActive, state.microphoneActive]);

  // Layout change handler
  const handleLayoutChange = useCallback((newLayout: LayoutPreference) => {
    setState((prev) => ({
      ...prev,
      layout: newLayout,
    }));
    saveLayoutPreference();
    onToggleLayout?.(newLayout);
  }, []);

  // AI companion response based on mood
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

  return (
    <div className="min-h-screen bg-bg-deep text-text-primary">
      <Header />

      <main className="max-w-7xl mx-auto py-6 px-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">

          {/* --- Layout A: Side-by-side (Default) --- */}
          {state.layout.type === "side-by-side" && (
            <>
              {/* Left: Camera Preview */}
              <div>
                <Card>
                  <h3 className="text-sm font-medium text-slate-400 mb-2">
                    Camera Preview
                  </h3>
                  {state.cameraPreviewVisible ? (
                    <div
                      ref={videoRef}
                      style={{
                        width: "100%",
                        height: "250px",
                        background: "var(--bg-surface)",
                        borderRadius: "var(--radius-md)",
                        overflow: "hidden",
                        border: "1px solid var(--border)",
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: "100%",
                        height: "250px",
                        background: "var(--bg-card)",
                        borderRadius: "var(--radius-md)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "var(--text-muted)",
                        fontStyle: "italic",
                      }}
                    >
                      Camera preview paused
                    </div>
                  )}
                </Card>
              </div>

              {/* Middle: Facial Emotion */}
              <FaceEmotionDisplay
                emotion={state.facialEmotion}
                confidence={state.facialConfidence}
              />

              {/* Right: Voice Emotion */}
              <VoiceEmotionDisplay
                emotion={state.voiceEmotion}
                confidence={state.voiceConfidence}
              />
            </>
          )}

          {/* --- Layout B: Floating Camera --- */}
          {state.layout.type === "floating" && (
            <React.Fragment>
              {/* Main Dashboard Area */}
              <div className="col-span-2 md:col-span-3 lg:col-span-2">
                <MoodStatusDisplay
                  mood={state.mood}
                  confidence={state.confidence}
                  uncertainty={state.uncertainty}
                />
                <FusionDisplay
                  combinedEmotion={state.combinedEmotion}
                  combinedConfidence={state.combinedConfidence}
                  agreementScore={state.agreementScore}
                  signalQuality={state.signalQuality}
                  uncertainty={state.uncertainty}
                />
                <Card>
                  <h5 className="text-sm font-medium text-slate-400 mb-3">
                    AI Companion
                  </h5>
                  <p className="text-slate-400">{aiResponse}</p>
                </Card>
              </div>

              {/* Floating Camera Panel */}
              <div className="col-span-1 lg:col-span-1">
                <Card className="p-4 mb-3" style={{
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-card)",
                  padding: "var(--space-3)"
                }}>
                  <h5 className="text-xs font-medium text-slate-400 mb-2">
                    Floating Camera
                  </h5>
                  <div
                    style={{
                      width: "150px",
                      height: "150px",
                      background: "var(--bg-surface)",
                      borderRadius: "var(--radius-md)",
                      overflow: "hidden",
                      border: "1px solid var(--border)",
                      margin: "0 auto",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "var(--text-muted)",
                      fontStyle: "italic",
                      position: "relative",
                    }}
                  >
                    <span
                      style={{
                        position: "absolute",
                        top: "8px",
                        right: "8px",
                        width: "20px",
                        height: "20px",
                        background: state.cameraActive ? "var(--emotion-positive)" : "var(--bg-card)",
                        borderRadius: "999px",
                        border: "2px solid var(--bg-deep)",
                      }}
                    />
                    Camera
                  </div>
                </Card>
              </div>
            </React.Fragment>
        )}

          {/* --- Camera/Microphone Controls --- */}
          <CameraMicControls
            onToggleCamera={setState["cameraEnabled"] as any}
            onToggleMic={setState["microphoneEnabled"] as any}
            onToggleLayout={handleLayoutChange}
          />

          {/* --- Layout Toggle (visible in both layouts) --- */}
          <LayoutToggle
            layout={state.layout}
            onSetLayout={handleLayoutChange}
          />
        </div>
      </main>
    </div>
  );
};
