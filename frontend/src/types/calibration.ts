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
  currentSessionId: string | null;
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
  currentSessionId: null,
  modelVersion: "unknown",
};

export type CalibratableExpression = Exclude<FacialExpressionLabel, "unknown">;

export interface PerEmotionCalibrationMetrics {
  emotion: CalibratableExpression;
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  support: number;
  predictedCount: number;
  /** Null until at least one sample was predicted as this emotion. */
  precision: number | null;
  /** Null until at least one user-confirmed sample exists for this emotion. */
  recall: number | null;
}

export interface CalibrationMetricsReport {
  sampleCount: number;
  perEmotion: Record<CalibratableExpression, PerEmotionCalibrationMetrics>;
  confusionMatrix: Record<CalibratableExpression, Record<CalibratableExpression, number>>;
  macroPrecision: number | null;
  macroRecall: number | null;
}

/**
 * Computes agreement with user-confirmed labels, not objective or clinical accuracy.
 * Precision for an emotion is TP / (TP + FP).
 */
export function calculateCalibrationMetrics(
  samples: readonly CalibrationSample[],
): CalibrationMetricsReport {
  const emotions: readonly CalibratableExpression[] = [
    "anger", "contempt", "disgust", "fear", "joy", "neutral", "sadness", "surprise",
  ];
  const confusionMatrix = Object.fromEntries(
    emotions.map((actual) => [
      actual,
      Object.fromEntries(emotions.map((predicted) => [predicted, 0])),
    ]),
  ) as Record<CalibratableExpression, Record<CalibratableExpression, number>>;

  for (const sample of samples) {
    confusionMatrix[sample.confirmedExpression][sample.predictedExpression] += 1;
  }

  const perEmotion = Object.fromEntries(
    emotions.map((emotion) => {
      let truePositives = 0;
      let falsePositives = 0;
      let falseNegatives = 0;
      let support = 0;
      let predictedCount = 0;

      for (const actual of emotions) {
        for (const predicted of emotions) {
          const count = confusionMatrix[actual][predicted];
          if (actual === emotion) support += count;
          if (predicted === emotion) predictedCount += count;
          if (actual === emotion && predicted === emotion) truePositives += count;
          if (actual !== emotion && predicted === emotion) falsePositives += count;
          if (actual === emotion && predicted !== emotion) falseNegatives += count;
        }
      }

      return [emotion, {
        emotion,
        truePositives,
        falsePositives,
        falseNegatives,
        support,
        predictedCount,
        precision: predictedCount > 0 ? truePositives / predictedCount : null,
        recall: support > 0 ? truePositives / support : null,
      }];
    }),
  ) as Record<CalibratableExpression, PerEmotionCalibrationMetrics>;

  const precisionValues = emotions
    .map((emotion) => perEmotion[emotion].precision)
    .filter((value): value is number => value !== null);
  const recallValues = emotions
    .map((emotion) => perEmotion[emotion].recall)
    .filter((value): value is number => value !== null);

  return {
    sampleCount: samples.length,
    perEmotion,
    confusionMatrix,
    macroPrecision: precisionValues.length > 0
      ? precisionValues.reduce((total, value) => total + value, 0) / precisionValues.length
      : null,
    macroRecall: recallValues.length > 0
      ? recallValues.reduce((total, value) => total + value, 0) / recallValues.length
      : null,
  };
}
