/**
 * Typed client for the Mood Companion emotion API.
 * The Vite proxy maps /api to the FastAPI server, so API paths start at /v1.
 */
import axios, { type AxiosInstance } from "axios";

const API_BASE = import.meta.env.VITE_API_BASE || "/api";
const http = axios.create({
  baseURL: API_BASE,
  timeout: 60000,
  headers: { "Content-Type": "application/json" },
});

// Category mapping for UI display
export type EmotionLabel = "positive" | "negative" | "neutral" | "mixed" | "unknown";
export type FacialExpressionLabel =
  | "anger" | "contempt" | "disgust" | "fear" | "joy"
  | "neutral" | "sadness" | "surprise" | "unknown";
export type DetectedEmotionLabel = FacialExpressionLabel;
export type MoodSource = "facial" | "voice" | "multimodal" | "pending";

export interface FacialPredictionResult {
  /** Broad category retained for fusion and existing mood UI. */
  emotion: EmotionLabel;
  /** Detailed facial expression from the facial model, before broad normalization. */
  expression: FacialExpressionLabel;
  confidence: number;
  faceQuality: number;
  landmarkCount: number;
  timestamp: number;
}
export interface VoicePredictionResult {
  emotion: EmotionLabel;
  confidence: number;
  audioQuality: number;
  speechDuration: number;
  timestamp: number;
}
export interface FusionResult {
  combinedEmotion: DetectedEmotionLabel;
  combinedConfidence: number;
  agreementScore: number;
  signalQuality: number;
  uncertainty: boolean;
  facial: FacialPredictionResult;
  voice: VoicePredictionResult;
}
export interface MoodStatus {
  emotion: DetectedEmotionLabel;
  confidence: number;
  uncertainty: boolean;
  source: MoodSource;
}
export interface CameraMicStatus {
  cameraEnabled: boolean;
  microphoneEnabled: boolean;
  cameraActive: boolean;
  microphoneActive: boolean;
}
export interface LayoutPreference {
  type: "side-by-side" | "floating";
  position: "top-left" | "top-right" | "bottom-left" | "bottom-right";
  previewSize: "small" | "medium" | "large";
}
export interface AnalyzeFacialParams { frameData: string; model?: string }
export interface AnalyzeVoiceParams { audioBase64: string; sampleRate?: number }

interface BackendPrediction {
  emotion: string;
  confidence: number;
  modality: string;
  timestamp: number;
  face_quality?: number;
  landmark_count?: number;
  audio_quality?: number;
  speech_duration?: number;
}
interface BackendFusion {
  combined_emotion: string;
  combined_confidence: number;
  facial_prediction: BackendPrediction;
  voice_prediction: BackendPrediction;
  agreement_score: number;
  signal_quality: number;
  uncertainty: boolean;
}
interface BackendMood {
  emotion: string;
  confidence: number;
  uncertainty: boolean;
  source: string;
}

const normalizeEmotion = (value: string): EmotionLabel => {
  const normalized = value.trim().toLowerCase();
  if (["positive", "joy", "happiness", "happy", "excitement"].includes(normalized)) {
    return "positive";
  }
  if (["negative", "sadness", "anger", "fear", "disgust", "contempt"].includes(normalized)) {
    return "negative";
  }
  if (["neutral", "calm", "relaxed"].includes(normalized)) {
    return "neutral";
  }
  if (["mixed", "surprise"].includes(normalized)) {
    return "mixed";
  }
  return "unknown";
};

const normalizeFacialExpression = (value: string): FacialExpressionLabel => {
  const normalized = value.trim().toLowerCase();

  if (normalized === "happiness" || normalized === "happy") return "joy";

  if (
    ["anger", "contempt", "disgust", "fear", "joy", "neutral", "sadness", "surprise"]
      .includes(normalized)
  ) {
    return normalized as Exclude<FacialExpressionLabel, "unknown">;
  }

  return "unknown";
};


const mapFacial = (data: BackendPrediction): FacialPredictionResult => ({
  emotion: normalizeEmotion(data.emotion),
  expression: normalizeFacialExpression(data.emotion),
  confidence: data.confidence,
  faceQuality: data.face_quality ?? 0,
  landmarkCount: data.landmark_count ?? 0,
  timestamp: data.timestamp,
});
const mapVoice = (data: BackendPrediction): VoicePredictionResult => ({
  emotion: normalizeEmotion(data.emotion),
  confidence: data.confidence,
  audioQuality: data.audio_quality ?? 0,
  speechDuration: data.speech_duration ?? 0,
  timestamp: data.timestamp,
});

export const emotionApi: AxiosInstance & {
  getCurrentMood: typeof getCurrentMood;
  checkFacialAvailability: typeof checkFacialAvailability;
  checkVoiceAvailability: typeof checkVoiceAvailability;
  analyzeFacialEmotion: typeof analyzeFacialEmotion;
  analyzeVoiceEmotion: typeof analyzeVoiceEmotion;
  fuseEmotions: typeof fuseEmotions;
} = Object.assign(http, {
  getCurrentMood,
  checkFacialAvailability,
  checkVoiceAvailability,
  analyzeFacialEmotion,
  analyzeVoiceEmotion,
  fuseEmotions,
});

export async function checkFacialAvailability() {
  try {
    const { data } = await http.get<{ available: boolean; model: string; message: string }>(
      "/v1/emotion/facial/available"
    );
    return data;
  } catch {
    return { available: false, model: "unknown", message: "Could not check facial model availability" };
  }
}
export async function checkVoiceAvailability() {
  try {
    const { data } = await http.get<{ available: boolean; model: string; message: string }>(
      "/v1/emotion/voice/available"
    );
    return data;
  } catch {
    return { available: false, model: "unknown", message: "Could not check voice model availability" };
  }
}

export async function analyzeFacialEmotion(params: AnalyzeFacialParams) {
  try {
    const { data } = await http.post<BackendPrediction>("/v1/emotion/facial", {
      frame_data: params.frameData,
      model: params.model ?? "default",
    });
    return { success: true, prediction: mapFacial(data) };
  } catch (error) {
    return {
      success: false,
      prediction: null,
      error: axios.isAxiosError(error)
        ? String(error.response?.data?.detail ?? error.message)
        : "Facial emotion analysis failed",
    };
  }
}

export async function analyzeVoiceEmotion(params: AnalyzeVoiceParams) {
  try {
    const { data } = await http.post<BackendPrediction>("/v1/emotion/voice", {
      audio_data: params.audioBase64,
      sample_rate: params.sampleRate ?? 16000,
    });
    return { success: true, prediction: mapVoice(data) };
  } catch (error) {
    return {
      success: false,
      prediction: null,
      error: axios.isAxiosError(error)
        ? String(error.response?.data?.detail ?? error.message)
        : "Voice emotion analysis failed",
    };
  }
}

export async function fuseEmotions(
  facialPred: FacialPredictionResult | null,
  voicePred: VoicePredictionResult | null
) {
  try {
    const { data } = await http.post<BackendFusion>("/v1/emotion/fuse", {
      facial_prediction: facialPred ? {
        emotion: facialPred.expression,
        confidence: facialPred.confidence,
        modality: "facial",
        timestamp: facialPred.timestamp,
        face_quality: facialPred.faceQuality,
        landmark_count: facialPred.landmarkCount,
      } : null,
      voice_prediction: voicePred ? {
        emotion: voicePred.emotion,
        confidence: voicePred.confidence,
        modality: "voice",
        timestamp: voicePred.timestamp,
        audio_quality: voicePred.audioQuality,
        speech_duration: voicePred.speechDuration,
      } : null,
    });
    return {
      success: true,
      fusion: {
        combinedEmotion: normalizeFacialExpression(data.combined_emotion),
        combinedConfidence: data.combined_confidence,
        agreementScore: data.agreement_score,
        signalQuality: data.signal_quality,
        uncertainty: data.uncertainty,
        facial: mapFacial(data.facial_prediction),
        voice: mapVoice(data.voice_prediction),
      } satisfies FusionResult,
    };
  } catch (error) {
    return {
      success: false,
      fusion: null,
      error: axios.isAxiosError(error)
        ? String(error.response?.data?.detail ?? error.message)
        : "Multimodal fusion failed",
    };
  }
}

export async function getCurrentMood(): Promise<{
  success: boolean;
  mood: MoodStatus | null;
  error?: string;
}> {
  try {
    const { data } = await http.get<BackendMood>("/v1/mood/current");
    return {
      success: true,
      mood: {
        emotion: normalizeFacialExpression(data.emotion),
        confidence: data.confidence,
        uncertainty: data.uncertainty,
        source: data.source === "facial" || data.source === "voice" || data.source === "multimodal"
          ? data.source
          : "pending",
      },
    };
  } catch (error) {
    return {
      success: false,
      mood: null,
      error: axios.isAxiosError(error) ? error.message : "Failed to get mood status",
    };
  }
}

export const cameraMicStatus: CameraMicStatus = {
  cameraEnabled: false,
  microphoneEnabled: false,
  cameraActive: false,
  microphoneActive: false,
};
export const setCameraEnabled = (enabled: boolean) => { cameraMicStatus.cameraEnabled = enabled; };
export const setMicrophoneEnabled = (enabled: boolean) => { cameraMicStatus.microphoneEnabled = enabled; };
export const setCameraActive = (active: boolean) => { cameraMicStatus.cameraActive = active; };
export const setMicrophoneActive = (active: boolean) => { cameraMicStatus.microphoneActive = active; };
export const getCameraMicStatus = (): CameraMicStatus => ({ ...cameraMicStatus });

export const defaultLayout: LayoutPreference = {
  type: "side-by-side",
  position: "top-left",
  previewSize: "medium",
};
let layoutPreference: LayoutPreference = { ...defaultLayout };
export const setLayoutPreference = (pref: LayoutPreference) => { layoutPreference = { ...pref }; };
export const getLayoutPreference = (): LayoutPreference => ({ ...layoutPreference });
export function initializeLayout() {
  try {
    const saved = localStorage.getItem("layout_preference");
    layoutPreference = saved
      ? { ...defaultLayout, ...JSON.parse(saved) as Partial<LayoutPreference> }
      : { ...defaultLayout };
  } catch {
    layoutPreference = { ...defaultLayout };
  }
}
export function saveLayoutPreference() {
  try { localStorage.setItem("layout_preference", JSON.stringify(layoutPreference)); }
  catch { /* Storage may be unavailable; in-memory preference remains usable. */ }
}


