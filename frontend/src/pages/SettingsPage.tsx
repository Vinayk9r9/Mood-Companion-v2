
import React, { useCallback, useEffect, useState } from "react";
import { Card } from "../components/common/Card";
import {
  getCalibrationReport,
  resetCalibrationData,
  setCalibrationEnabled,
} from "../services/calibrationStorage";
import {
  defaultLayout,
  getLayoutPreference,
  initializeLayout,
  saveLayoutPreference,
  setLayoutPreference,
  type LayoutPreference,
} from "../services/emotionService";
import type {
  CalibrationMetricsReport,
  CalibrationProfile,
  CalibratableExpression,
} from "../types/calibration";

const CALIBRATION_EMOTIONS: readonly CalibratableExpression[] = [
  "anger",
  "contempt",
  "disgust",
  "fear",
  "joy",
  "neutral",
  "sadness",
  "surprise",
];

const emotionName = (emotion: CalibratableExpression): string =>
  emotion === "joy"
    ? "Happiness"
    : emotion.charAt(0).toUpperCase() + emotion.slice(1);

const formatMetric = (value: number | null): string =>
  value === null ? "Not enough data" : `${Math.round(value * 100)}%`;

export const SettingsPage: React.FC = () => {
  const [layout, setLayout] = useState<LayoutPreference>({
    ...defaultLayout,
  });

  const [calibrationProfile, setCalibrationProfile] =
    useState<CalibrationProfile | null>(null);

  const [calibrationMetrics, setCalibrationMetrics] =
    useState<CalibrationMetricsReport | null>(null);

  const [calibrationError, setCalibrationError] =
    useState<string | null>(null);

  const refreshCalibration = useCallback(async () => {
    try {
      const report = await getCalibrationReport();
      setCalibrationProfile(report.profile);
      setCalibrationMetrics(report.metrics);
      setCalibrationError(null);
    } catch (error) {
      console.error("Could not load calibration settings:", error);
      setCalibrationError(
        "Local calibration storage is unavailable in this browser."
      );
    }
  }, []);

  useEffect(() => {
    initializeLayout();
    setLayout(getLayoutPreference());
    void refreshCalibration();
  }, [refreshCalibration]);

  const updateLayout = <K extends keyof LayoutPreference>(
    key: K,
    value: LayoutPreference[K]
  ) => {
    const nextLayout: LayoutPreference = {
      ...layout,
      [key]: value,
    };

    setLayout(nextLayout);
    setLayoutPreference(nextLayout);
    saveLayoutPreference();
  };

  const toggleCalibration = async (enabled: boolean) => {
    try {
      await setCalibrationEnabled(enabled);
      await refreshCalibration();
    } catch {
      setCalibrationError("Could not update calibration preferences.");
    }
  };

  const resetCalibration = async () => {
    const confirmed = window.confirm(
      "Reset all locally stored calibration feedback and precision metrics? This cannot be undone."
    );

    if (!confirmed) return;

    try {
      await resetCalibrationData();
      await refreshCalibration();
    } catch {
      setCalibrationError("Could not reset calibration data.");
    }
  };

  return (
    <main className="max-w-7xl mx-auto py-12 px-6 space-y-6">
      <Card>
        <h2 className="text-2xl font-semibold text-text-primary mb-4">
          Settings
        </h2>

        <p className="text-slate-400 mb-6">
          Configuration and preference controls.
        </p>

        <section className="mb-8 border-t border-slate-700 pt-6">
          <h3 className="text-lg font-semibold text-text-primary mb-2">
            Emotion Calibration
          </h3>

          <p className="text-sm text-slate-400 mb-4">
            Personal precision is calculated from your optional confirmations.
            It measures agreement with your feedback, not universal model
            accuracy or a clinical assessment.
          </p>

          {calibrationError && (
            <p role="alert" className="text-sm text-red-400 mb-3">
              {calibrationError}
            </p>
          )}

          {calibrationProfile && calibrationMetrics && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <p className="text-sm text-slate-300">
                    Status:{" "}
                    <span className="font-medium">
                      {calibrationProfile.preferences.enabled
                        ? "Collecting feedback"
                        : "Paused"}
                    </span>
                  </p>

                  <p className="text-xs text-slate-500 mt-1">
                    {calibrationMetrics.sampleCount} confirmed samples stored
                    locally
                  </p>
                </div>

                <label className="flex items-center gap-2 text-sm text-slate-300">
                  <input
                    type="checkbox"
                    checked={calibrationProfile.preferences.enabled}
                    onChange={(event) =>
                      void toggleCalibration(event.target.checked)
                    }
                  />
                  Enable optional feedback
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                <div className="rounded-lg bg-slate-800/60 p-3">
                  <p className="text-xs text-slate-400">Macro Precision</p>
                  <p className="text-lg font-semibold text-text-primary">
                    {formatMetric(calibrationMetrics.macroPrecision)}
                  </p>
                </div>

                <div className="rounded-lg bg-slate-800/60 p-3">
                  <p className="text-xs text-slate-400">Macro Recall</p>
                  <p className="text-lg font-semibold text-text-primary">
                    {formatMetric(calibrationMetrics.macroRecall)}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto mb-4">
                <table className="w-full text-sm text-left">
                  <thead className="text-slate-400">
                    <tr>
                      <th className="py-2">Expression</th>
                      <th className="py-2">Precision</th>
                      <th className="py-2">Recall</th>
                      <th className="py-2">Confirmed</th>
                    </tr>
                  </thead>

                  <tbody>
                    {CALIBRATION_EMOTIONS.map((emotion) => {
                      const metric = calibrationMetrics.perEmotion[emotion];

                      return (
                        <tr
                          key={emotion}
                          className="border-t border-slate-700/70"
                        >
                          <td className="py-2 text-slate-300">
                            {emotionName(emotion)}
                          </td>
                          <td className="py-2 text-slate-300">
                            {formatMetric(metric.precision)}
                          </td>
                          <td className="py-2 text-slate-300">
                            {formatMetric(metric.recall)}
                          </td>
                          <td className="py-2 text-slate-400">
                            {metric.support}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <p className="text-xs text-slate-500 mb-3">
                Feedback prompts are limited to 3 per session and at least 10
                minutes apart. Calibration does not store camera images or raw
                audio.
              </p>

              <button
                type="button"
                onClick={() => void resetCalibration()}
                className="btn-secondary w-full py-3 rounded text-left"
              >
                Reset calibration data
              </button>
            </>
          )}
        </section>

        <section className="border-t border-slate-700 pt-6 mb-8">
          <h3 className="text-lg font-semibold text-text-primary mb-4">
            Camera Layout Settings
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            <div>
              <h4 className="font-medium text-slate-300 mb-2">Layout</h4>

              <div className="space-y-2">
                {(["side-by-side", "floating"] as const).map((type) => (
                  <label key={type} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="layout"
                      checked={layout.type === type}
                      onChange={() => updateLayout("type", type)}
                    />
                    <span className="text-slate-400">
                      {type === "side-by-side"
                        ? "Side-by-side"
                        : "Floating camera"}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <h4 className="font-medium text-slate-300 mb-2">Position</h4>

              <div className="space-y-2">
                {(
                  [
                    "top-left",
                    "top-right",
                    "bottom-left",
                    "bottom-right",
                  ] as const
                ).map((position) => (
                  <label key={position} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="position"
                      checked={layout.position === position}
                      onChange={() => updateLayout("position", position)}
                    />
                    <span className="text-slate-400 capitalize">
                      {position.replace("-", " ")}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <h4 className="font-medium text-slate-300 mb-2">
                Preview Size
              </h4>

              <div className="space-y-2">
                {(["small", "medium", "large"] as const).map((size) => (
                  <label key={size} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="preview-size"
                      checked={layout.previewSize === size}
                      onChange={() => updateLayout("previewSize", size)}
                    />
                    <span className="text-slate-400 capitalize">{size}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-500 mt-4">
            Layout preferences are saved locally in this browser. Position and
            preview-size settings are saved, but their effects on the live
            preview still need to be connected.
          </p>
        </section>

        <section className="border-t border-slate-700 pt-6">
          <h3 className="text-lg font-semibold text-text-primary mb-2">
            Privacy
          </h3>

          <p className="text-sm text-slate-400">
            Calibration feedback and its metrics are stored locally in this
            browser. Calibration does not require storing camera images or raw
            audio.
          </p>
        </section>
      </Card>
    </main>
  );
};
