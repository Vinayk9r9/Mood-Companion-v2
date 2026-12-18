import React, { useCallback, useEffect, useRef, useState } from "react";
import { Card } from "../components/common/Card";
import { Button } from "../components/common/Button";
import { MoodIndicator } from "../components/common/MoodIndicator";
import { claimFeedbackPrompt, getCalibrationReport, saveCalibrationFeedback } from "../services/calibrationStorage";
import type { CalibrationMetricsReport, CalibratableExpression } from "../types/calibration";
import {
  emotionApi,
  type FacialPredictionResult,
  type MoodStatus,
  type LayoutPreference,
  getLayoutPreference,
  setLayoutPreference,
  saveLayoutPreference,
  setCameraEnabled,
  setCameraActive,
} from "../services/emotionService";

const CALIBRATION_MODEL_VERSION = "EmotiEffLib-ONNX:enet_b0_8_best_vgaf";

function getCalibrationSessionId(): string {
  const key = "mood_companion_calibration_session_id";
  try {
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
    const created = globalThis.crypto?.randomUUID?.() ?? `session_${Date.now()}`;
    sessionStorage.setItem(key, created);
    return created;
  } catch {
    return `session_${Date.now()}`;
  }
}

export const LiveMonitorPage: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processingRef = useRef(false);
  const feedbackPromptRef = useRef(false);
  const [sessionId] = useState<string>(getCalibrationSessionId);
  const [feedbackPrompt, setFeedbackPrompt] = useState<{ prediction: FacialPredictionResult } | null>(null);
  const [feedbackChoice, setFeedbackChoice] = useState<CalibratableExpression>("neutral");
  const [calibrationMetrics, setCalibrationMetrics] = useState<CalibrationMetricsReport | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(true);
  const [layout, setLayout] = useState<LayoutPreference>(getLayoutPreference());
  const [facialPrediction, setFacialPrediction] = useState<FacialPredictionResult | null>(null);
  const [mood, setMood] = useState<MoodStatus>({ emotion: "unknown", confidence: 0, uncertainty: true, source: "pending" });
  const [modelAvailable, setModelAvailable] = useState<boolean | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    getCalibrationReport().then((report) => { if (mounted) setCalibrationMetrics(report.metrics); }).catch((storageError: unknown) => { console.warn("Calibration storage unavailable:", storageError); });
    emotionApi.checkFacialAvailability().then((result) => {
      if (mounted) setModelAvailable(result.available);
    });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [cameraOn, previewVisible, layout.type]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraEnabled(false);
    setCameraActive(false);
    setCameraOn(false);
  }, []);

  const startCamera = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera access is not supported in this browser or connection.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      streamRef.current = stream;
      setCameraEnabled(true);
      setCameraActive(true);
      setCameraOn(true);
    } catch (cameraError) {
      console.error("Camera startup failed:", cameraError);
      setError("Camera permission was denied or the camera could not be started.");
      stopCamera();
    }
  }, [stopCamera]);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    setCameraEnabled(false);
    setCameraActive(false);
  }, []);

  const processFrame = useCallback(async () => {
    const video = videoRef.current;
    if (!cameraOn || !video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || processingRef.current) return;
    processingRef.current = true;
    setIsProcessing(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context || canvas.width === 0 || canvas.height === 0) return;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const frameData = canvas.toDataURL("image/jpeg", 0.82).split(",")[1];
      const result = await emotionApi.analyzeFacialEmotion({ frameData });
      if (!result.success || !result.prediction) {
        setError(result.error ?? "Facial analysis could not process this frame.");
        return;
      }
      setFacialPrediction(result.prediction);
      if (result.prediction.expression !== "unknown" && !feedbackPromptRef.current) {
        const canAsk = await claimFeedbackPrompt(sessionId, CALIBRATION_MODEL_VERSION);
        if (canAsk) {
          feedbackPromptRef.current = true;
          setFeedbackChoice(result.prediction.expression);
          setFeedbackPrompt({ prediction: result.prediction });
        }
      }
      const fusion = await emotionApi.fuseEmotions(result.prediction, null);
      if (fusion.success && fusion.fusion) {
        setMood({
          emotion: fusion.fusion.combinedEmotion,
          confidence: fusion.fusion.combinedConfidence,
          uncertainty: fusion.fusion.uncertainty,
          source: "facial",
        });
      }
      setError(null);
    } catch (frameError) {
      console.error("Frame analysis failed:", frameError);
      setError("Frame analysis failed. Check that the backend is running.");
    } finally {
      processingRef.current = false;
      setIsProcessing(false);
    }
  }, [cameraOn, sessionId]);

  useEffect(() => {
    if (!cameraOn) return;
    const interval = window.setInterval(() => { void processFrame(); }, 2000);
    return () => window.clearInterval(interval);
  }, [cameraOn, processFrame]);

  const saveFeedback = async () => {
    if (!feedbackPrompt) return;
    try {
      await saveCalibrationFeedback({
        sessionId,
        predictedExpression: feedbackPrompt.prediction.expression as CalibratableExpression,
        confirmedExpression: feedbackChoice,
        confidence: feedbackPrompt.prediction.confidence,
        faceQuality: feedbackPrompt.prediction.faceQuality,
        predictedAt: feedbackPrompt.prediction.timestamp * 1000,
        modelVersion: CALIBRATION_MODEL_VERSION,
        evaluationBatchId: sessionId,
      });
      const report = await getCalibrationReport();
      setCalibrationMetrics(report.metrics);
      setFeedbackPrompt(null);
      feedbackPromptRef.current = false;
      setFeedbackError(null);
    } catch (storageError) {
      console.error("Could not save calibration feedback:", storageError);
      setFeedbackError("Feedback could not be saved in this browser.");
    }
  };

  const dismissFeedback = () => {
    setFeedbackPrompt(null);
    feedbackPromptRef.current = false;
    setFeedbackError(null);
  };

  const changeLayout = (type: LayoutPreference["type"]) => {
    const next = { ...layout, type };
    setLayout(next);
    setLayoutPreference(next);
    saveLayoutPreference();
  };

  const expressionLabel: Record<FacialPredictionResult["expression"], string> = {
    anger: "Anger", contempt: "Contempt", disgust: "Disgust", fear: "Fear",
    joy: "Happiness", neutral: "Neutral", sadness: "Sadness", surprise: "Surprise", unknown: "Unknown",
  };

  return (
    <div className="max-w-7xl mx-auto px-6 space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Live Mood Monitor</h1>
          <p className="text-sm text-slate-400 mt-1">Camera analysis requires your permission. Estimates are contextual signals, not definitive readings of how you feel.</p>
        </div>
        <Card className="p-4">
          <div className={layout.type === "side-by-side" ? "grid grid-cols-1 md:grid-cols-2 gap-4" : "flex flex-col gap-4"}>
            <section className={layout.type === "floating" ? "w-full max-w-sm self-end" : ""}>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-medium">Camera preview</h2>
                <span className="text-xs text-slate-400">{cameraOn ? "Camera active" : "Camera off"}</span>
              </div>
              <div className="relative">
                <video ref={videoRef} autoPlay muted playsInline className={previewVisible ? "w-full aspect-video rounded-lg bg-slate-900 object-cover" : "hidden"} />
                {!previewVisible && <div className="w-full aspect-video rounded-lg bg-slate-900 flex items-center justify-center text-slate-400">Preview hidden — analysis can continue</div>}
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                {!cameraOn ? <Button onClick={() => void startCamera()}>Enable camera</Button> : <Button onClick={stopCamera}>Turn camera off</Button>}
                <Button onClick={() => setPreviewVisible((visible) => !visible)}>{previewVisible ? "Hide preview" : "Show preview"}</Button>
              </div>
            </section>
            <section className="space-y-3">
              <Card>
                <h2 className="font-medium mb-2">Current detected emotion</h2>
                <MoodIndicator state={mood.emotion} size="lg" />
                <p className="text-sm text-slate-400 mt-2">Confidence: {Math.round(mood.confidence * 100)}%</p>
                <p className="text-sm text-slate-400 mt-1">Personal precision: {facialPrediction && facialPrediction.expression !== "unknown" && calibrationMetrics?.perEmotion[facialPrediction.expression].precision !== null && calibrationMetrics?.perEmotion[facialPrediction.expression].precision !== undefined ? `${Math.round(calibrationMetrics.perEmotion[facialPrediction.expression].precision * 100)}%` : "Collecting feedback"}{facialPrediction && facialPrediction.expression !== "unknown" && calibrationMetrics ? ` · ${calibrationMetrics.perEmotion[facialPrediction.expression].predictedCount} confirmed prediction samples` : ""}</p>
                {mood.uncertainty && <p className="text-xs text-amber-400 mt-2">Uncertain estimate. It should not be treated as a statement about your actual feelings.</p>}
              </Card>
              <Card>
                <h2 className="font-medium mb-2">Facial expression service</h2>
                <p className="text-sm text-slate-400">{modelAvailable === null ? "Checking service..." : modelAvailable ? "EmotiEffLib ONNX model is ready. Live facial analysis runs while the camera is active." : "Model is unavailable."}</p>
                <p className="text-sm text-slate-400 mt-2">{facialPrediction ? `${expressionLabel[facialPrediction.expression]} expression · $${Math.round(facialPrediction.confidence * 100)}% confidence` : "No frame has been analysed yet."}</p>
                {isProcessing && <p className="text-xs text-teal-300 mt-2">Analysing frame...</p>}
              </Card>
              <Card>
                <h2 className="font-medium mb-2">Voice analysis</h2>
                <p className="text-sm text-slate-400">The backend voice recognizer is currently a placeholder. No voice-emotion result is being presented as a real prediction yet.</p>
              </Card>
            </section>
          </div>
        </Card>
        {feedbackPrompt && (
          <Card className="p-4 border border-teal-400/30">
            <h2 className="font-medium mb-2">Was this expression estimate accurate?</h2>
            <p className="text-sm text-slate-400 mb-3">The model estimated {expressionLabel[feedbackPrompt.prediction.expression]}. Your optional feedback helps measure personal agreement. No camera image is saved.</p>
            <label className="block text-sm text-slate-300 mb-2" htmlFor="calibration-expression">Your confirmation</label>
            <select id="calibration-expression" value={feedbackChoice} onChange={(event) => setFeedbackChoice(event.target.value as CalibratableExpression)} className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-slate-100">
              <option value="anger">Anger</option><option value="contempt">Contempt</option><option value="disgust">Disgust</option><option value="fear">Fear</option><option value="joy">Happiness</option><option value="neutral">Neutral</option><option value="sadness">Sadness</option><option value="surprise">Surprise</option>
            </select>
            {feedbackError && <p role="alert" className="text-sm text-red-400 mt-2">{feedbackError}</p>}
            <div className="flex flex-wrap gap-2 mt-3">
              <Button onClick={() => void saveFeedback()}>Submit feedback</Button>
              <Button onClick={dismissFeedback}>Not sure / Skip</Button>
            </div>
          </Card>
        )}
        <Card className="p-4">
          <h2 className="font-medium mb-3">Camera layout</h2>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2"><input type="radio" name="camera-layout" checked={layout.type === "side-by-side"} onChange={() => changeLayout("side-by-side")} /><span>Side-by-side (default)</span></label>
            <label className="flex items-center gap-2"><input type="radio" name="camera-layout" checked={layout.type === "floating"} onChange={() => changeLayout("floating")} /><span>Floating camera</span></label>
          </div>
        </Card>
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    </div>
  );
};
