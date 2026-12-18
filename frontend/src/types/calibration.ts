/**
 * Types for privacy-preserving, user-confirmed facial-expression calibration.
 *
 * Calibration records contain prediction metadata and user feedback only.
 * Never add image frames, image URLs, base64 data, or raw audio to these types.
 */

import type { FacialExpressionLabel } from "../services/emotionService";

export type CalibrationStatus = "collecting" | "paused" | "partially_complete" | "complete";

export interface CalibrationSample {
  id: string;
  sessionId: string;
  predictedExpression: Exclude<FacialExpressionLabel, "unknown">;
  confirmedExpression: Exclude<FacialExpressionLabel, "unknown">;
  confidence: number;
  faceQuality: number;
  predictedAt: number;
  recordedAt: number;
  modelVersion: string;
  evaluationBatchId: string;
}

export interface CalibrationPreferences {
  enabled: boolean;
  status: CalibrationStatus;
  maxRequestsPerSession: number;
  minimumRequestIntervalMs: number;
  lastRequestAt: number | null;
  currentSessionRequestCount: number;
  modelVersion: string;
}

export interface CalibrationProfile {
  schemaVersion: 1;
  profileId: string;
  createdAt: number;
  updatedAt: number;
  preferences: CalibrationPreferences;
  samples: CalibrationSample[];
}

export const CALIBRATION_DEFAULTS: CalibrationPreferences = {
  enabled: true,
  status: "collecting",
  maxRequestsPerSession: 3,
  minimumRequestIntervalMs: 10 * 60 * 1000,
  lastRequestAt: null,
  currentSessionRequestCount: 0,
  modelVersion: "unknown",
};
