/**
 * Emotion Recognition Service Layer
 * Wraps backend API calls for facial, voice, and multimodal fusion emotion analysis.
 *
 * Integrates with:
 * - POST /api/v1/emotion/facial — Facial emotion analysis
 * - POST /api/v1/emotion/voice — Voice emotion analysis
 * - POST /api/v1/emotion/fuse — Multimodal fusion
 * - GET /api/v1/emotion/facial/available — Model availability
 * - GET /api/v1/emotion/voice/available — Model availability
 */

import axios, { AxiosInstance } from "axios";
import { EmotionPrediction, FacialEmotionPrediction, VoiceEmotionPrediction, MultimodalFusion, MoodState } from "../app/models";

// API base URL - uses Vite proxy in dev, direct in prod
const API_BASE = import.meta.env.VITE_API_BASE || "/api";

// HTTP client instance
export const emotionApi: AxiosInstance = axios.create({
  baseURL: API_BASE,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

// --- Model Types ---

export interface FacialPredictionResult {
  emotion: "positive" | "negative" | "neutral" | "mixed" | "unknown";
  confidence: number;
  faceQuality: number;
  landmarkCount: number;
  timestamp: number;
}

export interface VoicePredictionResult {
  emotion: "positive" | "negative" | "neutral" | "mixed" | "unknown";
  confidence: number;
  audioQuality: number;
  speechDuration: number;
}

export interface FusionResult {
  combinedEmotion: "positive" | "negative" | "neutral" | "mixed" | "unknown";
  combinedConfidence: number;
  agreementScore: number;
  signalQuality: number;
  uncertainty: boolean;
  facial: FacialPredictionResult;
  voice: VoicePredictionResult;
}

export interface MoodStatus {
  emotion: "positive" | "negative" | "neutral" | "mixed" | "unknown";
  confidence: number;
  uncertainty: boolean;
  source: "facial" | "voice" | "multimodal" | "pending";
}

// --- Service State ---

let temporalSmoothing = {
  alpha: 0.3, // EMA smoothing factor (0 < alpha <= 1)
  previousEmotion: "unknown" as "positive" | "negative" | "neutral" | "mixed" | "unknown",
  previousConfidence: 0.0,
  enabled: true,
};

// Track camera/microphone status
export interface CameraMicStatus {
  cameraEnabled: boolean;
  microphoneEnabled: boolean;
  cameraActive: boolean; // indicator visible/active
  microphoneActive: boolean; // indicator visible/active
}

export const cameraMicStatus: CameraMicStatus = {
  cameraEnabled: true,
  microphoneEnabled: true,
  cameraActive: false,
  microphoneActive: false,
};

// --- Availability Checks ---

export async function checkFacialAvailability(): Promise<{
  available: boolean;
  model: string;
  message: string;
}> {
  try {
    const response = await emotionApi.get(`/api/v1/emotion/facial/available`);
    return {
      available: response.data.available,
      model: response.data.model,
      message: response.data.message,
    };
  } catch (error) {
    return {
      available: false,
      model: "unknown",
      message: "Could not check facial model availability",
    };
  }
}

export async function checkVoiceAvailability(): Promise<{
  available: boolean;
  model: string;
  message: string;
}> {
  try {
    const response = await emotionApi.get(`/api/v1/emotion/voice/available`);
    return {
      available: response.data.available,
      model: response.data.model,
      message: response.data.message,
    };
  } catch (error) {
    return {
      available: false,
      model: "unknown",
      message: "Could not check voice model availability",
    };
  }
}

// --- Facial Emotion Analysis ---

export interface AnalyzeFacialParams {
  frameData: string; // base64-encoded JPEG image
  model?: string;
}

export async function analyzeFacialEmotion(
  params: AnalyzeFacialParams
): Promise<{
  success: boolean;
  prediction: FacialPredictionResult | null;
  error?: string;
}> {
  try {
    const response = await emotionApi.post<
      FacialEmotionPrediction,
      { data: FacialPredictionResult }
    >(`/api/v1/emotion/facial`, {
      frameData: params.frameData,
      model: params.model || "mediapipe-heuristics",
    });

    const data = response.data;

    // Apply temporal smoothing if enabled
    if (temporalSmoothing.enabled) {
      const smoothed = applyTemporalSmoothing(
        data.emotion,
        data.confidence
      );
      data.confidence = smoothed.confidence;
      // Keep the original emotion but could replace if smoothed differs
    }

    return {
      success: true,
      prediction: {
        emotion: data.emotion,
        confidence: data.confidence,
        faceQuality: data.faceQuality || 0.8,
        landmarkCount: data.landmarkCount || 468,
        timestamp: data.timestamp || Date.now() / 1000,
      },
    };
  } catch (error: any) {
    // Model unavailable or error
    if (error.response?.status === 503) {
      return {
        success: false,
        prediction: null,
        error: error.response.data?.detail || "Facial emotion model unavailable",
      };
    }
    return {
      success: false,
      prediction: null,
      error: error.message || "Facial emotion analysis failed",
    };
  }
}

// --- Voice Emotion Analysis ---

export interface AnalyzeVoiceParams {
  audioBase64: string; // base64-encoded audio chunk
  sampleRate?: number;
}

export async function analyzeVoiceEmotion(
  params: AnalyzeVoiceParams
): Promise<{
  success: boolean;
  prediction: VoicePredictionResult | null;
  error?: string;
}> {
  try {
    const response = await emotionApi.post<
      VoiceEmotionPrediction,
      { data: VoicePredictionResult }
    >(`/api/v1/emotion/voice`, {
      audioBase64: params.audioBase64,
      sampleRate: params.sampleRate || 16000,
    });

    const data = response.data;

    return {
      success: true,
      prediction: {
        emotion: data.emotion,
        confidence: data.confidence,
        audioQuality: data.audioQuality || 0.8,
        speechDuration: data.speechDuration || 0.0,
      },
    };
  } catch (error: any) {
    if (error.response?.status === 503) {
      return {
        success: false,
        prediction: null,
        error: error.response.data?.detail || "Voice emotion model unavailable",
      };
    }
    return {
      success: false,
      prediction: null,
      error: error.message || "Voice emotion analysis failed",
    };
  }
}

// --- Multimodal Fusion ---

export async function fuseEmotions(
  facialPred: FacialPredictionResult | null,
  voicePred: VoicePredictionResult | null
): Promise<{
  success: boolean;
  fusion: MultimodalFusion | null;
  error?: string;
}> {
  try {
    // Prepare payload for backend fusion endpoint
    const payload = {
      facial_prediction: facialPred
        ? {
            emotion: facialPred.emotion,
            confidence: facialPred.confidence,
            modality: "facial",
            timestamp: facialPred.timestamp,
          }
        : null,

      voice_prediction: voicePred
        ? {
            emotion: voicePred.emotion,
            confidence: voicePred.confidence,
            modality: "voice",
            timestamp: voicePred.timestamp,
          }
        : null,
    };

    const response = await emotionApi.post<MultimodalFusion>(
      `/api/v1/emotion/fuse`,
      payload
    );

    // Apply temporal smoothing to combined confidence
    if (temporalSmoothing.enabled && fusion?.combinedConfidence > 0) {
      const smoothed = applyTemporalSmoothing(
        fusion.combinedEmotion,
        fusion.combinedConfidence
      );
      fusion.combinedConfidence = smoothed.confidence;
    }

    return {
      success: true,
      fusion,
    };
  } catch (error: any) {
    if (error.response?.status === 503) {
      return {
        success: false,
        fusion: null,
        error: error.response.data?.detail || "Fusion engine unavailable",
      };
    }
    return {
      success: false,
      fusion: null,
      error: error.message || "Multimodal fusion failed",
    };
  }
}

// --- Temporal Smoothing (EMA) ---

function applyTemporalSmoothing(
  emotion: "positive" | "negative" | "neutral" | "mixed" | "unknown",
  confidence: number
): { emotion: string; confidence: number } {
  if (!temporalSmoothing.enabled) {
    return { emotion, confidence };
  }

  // If new confidence is significantly higher, trust it more
  if (confidence > temporalSmoothing.previousConfidence + 0.2) {
    // Blend toward new prediction
    const alpha = Math.min(temporalSmoothing.alpha, confidence);
    const emotionWeights: Record<string, number> = {
      positive: 1,
      negative: 1,
      neutral: 1,
      mixed: 1,
      unknown: 0.5,
    };

    const newWeight = emotionWeights[emotion] || 0.5;
    const oldWeight = emotionWeights[temporalSmoothing.previousEmotion] || 0.5;

    const totalWeight = newWeight + oldWeight;
    const blendedEmotion =
      (newWeight * emotion * alpha + oldWeight * temporalSmoothing.previousEmotion) /
      totalWeight;

    const blendedConfidence =
      (alpha * confidence + (1 - alpha) * temporalSmoothing.previousConfidence) /
      (1 + alpha);

    temporalSmoothing.previousEmotion = blendedEmotion as
      | "positive"
      | "negative"
      | "neutral"
      | "mixed"
      | "unknown";
    temporalSmoothing.previousConfidence = blendedConfidence;

    return { emotion: blendedEmotion, confidence: blendedConfidence };
  }

  // If new confidence is lower or similar, keep previous prediction
  // But still update confidence gradually
  const blendedConfidence = temporalSmoothing.confidence
    ? (temporalSmoothing.alpha * confidence +
        (1 - temporalSmoothing.alpha) * temporalSmoothing.previousConfidence) /
        (1 + temporalSmoothing.alpha)
    : confidence;

  // Gently move previous emotion toward new one
  const emotionTransition: Record<
    "positive" | "negative" | "neutral" | "mixed" | "unknown",
    "positive" | "negative" | "neutral" | "mixed" | "unknown"
  > = {
    positive: "positive",
    negative: "negative",
    neutral: "neutral",
    mixed: "mixed",
    unknown: "unknown",
  };

  temporalSmoothing.previousEmotion = emotionTransition[emotion];
  temporalSmoothing.previousConfidence = blendedConfidence;

  return { emotion: emotionTransition[emotion], confidence: blendedConfidence };
}

// --- Mood Status ---

export async function getCurrentMood(): Promise<{
  success: boolean;
  mood: MoodStatus | null;
  error?: string;
}> {
  try {
    const response = await emotionApi.get<MoodState>(`/api/v1/mood/current`);
    const data = response.data;

    const moodStatus: MoodStatus = {
      emotion: data.emotion,
      confidence: data.confidence,
      uncertainty: data.uncertainty,
      source: data.source || "pending",
    };

    return {
      success: true,
      mood: moodStatus,
    };
  } catch (error: any) {
    return {
      success: false,
      mood: {
        emotion: "unknown",
        confidence: 0,
        uncertainty: true,
        source: "error",
      },
      error: error.message || "Failed to get mood status",
    };
  }
}

// --- Camera/Microphone Controls ---

export function setCameraEnabled(enabled: boolean) {
  cameraMicStatus.cameraEnabled = enabled;
}

export function setMicrophoneEnabled(enabled: boolean) {
  cameraMicStatus.microphoneEnabled = enabled;
}

export function setCameraActive(active: boolean) {
  cameraMicStatus.cameraActive = active;
}

export function setMicrophoneActive(active: boolean) {
  cameraMicStatus.microphoneActive = active;
}

// Get current camera/mic status
export function getCameraMicStatus(): CameraMicStatus {
  return { ...cameraMicStatus };
}

// --- Layout Management ---

export interface LayoutPreference {
  type: "side-by-side" | "floating";
  position: "top-left" | "top-right" | "bottom-left" | "bottom-right";
  previewSize: "small" | "medium" | "large";
}

export const defaultLayout: LayoutPreference = {
  type: "side-by-side",
  position: "top-left",
  previewSize: "medium",
};

let layoutPreference = { ...defaultLayout };

export function setLayoutPreference(pref: LayoutPreference) {
  layoutPreference = { ...pref };
}

export function getLayoutPreference(): LayoutPreference {
  return { ...layoutPreference };
}

// --- Initialize from saved preferences ---

// In production, would load from localStorage/cookie
// For now, use defaults
export function initializeLayout() {
  const saved = localStorage.getItem("layout_preference");
  if (saved) {
    layoutPreference = { ...defaultLayout, ...JSON.parse(saved) };
  } else {
    layoutPreference = { ...defaultLayout };
  }
}

// Save layout preference
export function saveLayoutPreference() {
  localStorage.setItem("layout_preference", JSON.stringify(layoutPreference));
}