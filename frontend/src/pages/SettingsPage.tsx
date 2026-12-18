import React, { useEffect, useState } from "react";
import { Card } from "../components/common/Card";
import { getCalibrationReport, resetCalibrationData, setCalibrationEnabled } from "../services/calibrationStorage";
import type { CalibrationMetricsReport, CalibrationProfile } from "../types/calibration";

export const SettingsPage: React.FC = () => {
  return (
    <main className="max-w-7xl mx-auto py-12 px-6">
        <Card>
          <h2 className="text-2xl font-semibold text-text-primary mb-4">
            Settings
          </h2>
          <p className="text-slate-400 mb-6">
            Configuration and preference controls.
          </p>

          <section className="mb-8 border-t border-slate-700 pt-6">\n            <h3 className="text-lg font-semibold text-text-primary mb-2">Emotion calibration</h3>\n            <p className="text-sm text-slate-400 mb-4">Personal precision is calculated from your optional confirmations. It measures agreement with your feedback, not universal model accuracy or a clinical assessment.</p>\n            {calibrationError && <p role="alert" className="text-sm text-red-400 mb-3">{calibrationError}</p>}\n            {calibrationProfile && calibrationMetrics && (\n              <>\n                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">\n                  <div>\n                    <p className="text-sm text-slate-300">Status: <span className="font-medium">{calibrationProfile.preferences.enabled ? "Collecting feedback" : "Paused"}</span></p>\n                    <p className="text-xs text-slate-500 mt-1">{calibrationMetrics.sampleCount} confirmed samples stored locally</p>\n                  </div>\n                  <label className="flex items-center gap-2 text-sm text-slate-300">\n                    <input type="checkbox" checked={calibrationProfile.preferences.enabled} onChange={(event) => void toggleCalibration(event.target.checked)} />\n                    Enable optional feedback\n                  </label>\n                </div>\n                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">\n                  <div className="rounded-lg bg-slate-800/60 p-3"><p className="text-xs text-slate-400">Macro precision</p><p className="text-lg font-semibold text-text-primary">{formatMetric(calibrationMetrics.macroPrecision)}</p></div>\n                  <div className="rounded-lg bg-slate-800/60 p-3"><p className="text-xs text-slate-400">Macro recall</p><p className="text-lg font-semibold text-text-primary">{formatMetric(calibrationMetrics.macroRecall)}</p></div>\n                </div>\n                <div className="overflow-x-auto mb-4">\n                  <table className="w-full text-sm text-left">\n                    <thead className="text-slate-400"><tr><th className="py-2">Expression</th><th className="py-2">Precision</th><th className="py-2">Recall</th><th className="py-2">Samples</th></tr></thead>\n                    <tbody>{(["anger", "contempt", "disgust", "fear", "joy", "neutral", "sadness", "surprise"] as const).map((emotion) => { const metric = calibrationMetrics.perEmotion[emotion]; const label = emotion === "joy" ? "Happiness" : emotion.charAt(0).toUpperCase() + emotion.slice(1); return <tr key={emotion} className="border-t border-slate-700/70"><td className="py-2 text-slate-300">{label}</td><td className="py-2 text-slate-300">{formatMetric(metric.precision)}</td><td className="py-2 text-slate-300">{formatMetric(metric.recall)}</td><td className="py-2 text-slate-400">{metric.support}</td></tr>; })}</tbody>\n                  </table>\n                </div>\n                <p className="text-xs text-slate-500 mb-3">Feedback prompts are limited to 3 per session and at least 10 minutes apart. Images and raw audio are never stored for calibration.</p>\n                <button type="button" onClick={() => void resetCalibration()} className="btn-secondary w-full py-3 rounded text-left">Reset calibration data</button>\n              </>\n            )}\n          </section>\n\n          {/* Camera Layout Settings */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 mb-6">
            <div>
              <h4 className="font-medium text-slate-300 mb-2">Camera Layout</h4>
              <div className="space-y-1">
                <label>
                  <input type="radio" name="layout" value="side-by-side" checked className="rounded bg-slate-800 text-teal-300" />
                  <span className="text-slate-400">Side-by-side (default)</span>
                </label>
                <label>
                  <input type="radio" name="layout" value="floating" className="rounded bg-slate-800 text-teal-300" />
                  <span className="text-slate-400">Floating camera</span>
                </label>
              </div>
            </div>
            <div>
              <h4 className="font-medium text-slate-300 mb-2">Position</h4>
              <div className="space-y-1">
                <label>
                  <input type="radio" name="position" value="top-left" checked className="rounded bg-slate-800 text-teal-300" />
                  <span className="text-slate-400">Top-left</span>
                </label>
                <label>
                  <input type="radio" name="position" value="top-right" className="rounded bg-slate-800 text-teal-300" />
                  <span className="text-slate-400">Top-right</span>
                </label>
                <label>
                  <input type="radio" name="position" value="bottom-left" className="rounded bg-slate-800 text-teal-300" />
                  <span className="text-slate-400">Bottom-left</span>
                </label>
                <label>
                  <input type="radio" name="position" value="bottom-right" className="rounded bg-slate-800 text-teal-300" />
                  <span className="text-slate-400">Bottom-right</span>
                </label>
              </div>
            </div>
            <div>
              <h4 className="font-medium text-slate-300 mb-2">Preview Size</h4>
              <div className="space-y-1">
                <label>
                  <input type="radio" name="size" value="small" checked className="rounded bg-slate-800 text-teal-300" />
                  <span className="text-slate-400">Small</span>
                </label>
                <label>
                  <input type="radio" name="size" value="medium" className="rounded bg-slate-800 text-teal-300" />
                  <span className="text-slate-400">Medium</span>
                </label>
                <label>
                  <input type="radio" name="size" value="large" className="rounded bg-slate-800 text-teal-300" />
                  <span className="text-slate-400">Large</span>
                </label>
              </div>
            </div>
          </div>

          {/* Voice Analysis Control */}
          <div className="mb-6">
            <h4 className="font-medium text-slate-300 mb-2">
              Voice Analysis
            </h4>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked className="rounded bg-slate-800 text-teal-300 cursor-pointer" />
              <span className="text-slate-400">Enable voice analysis</span>
            </label>
          </div>

          {/* Mood Indicator Visibility */}
          <div className="mb-6">
            <h4 className="font-medium text-slate-300 mb-2">
              Mood Indicator
            </h4>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked className="rounded bg-slate-800 text-teal-300 cursor-pointer" />
              <span className="text-slate-400">Show live mood indicator</span>
            </label>
          </div>

          {/* Privacy Controls */}
          <div className="mb-6">
            <h4 className="font-medium text-slate-300 mb-2">
              Privacy
            </h4>
            <p className="text-slate-400 text-sm mb-3">
              Camera and microphone data is processed locally. No raw audio or video is stored or transmitted without explicit consent.
            </p>
            <button className="btn-secondary w-full py-3 rounded text-left">
              Manage Data
            </button>
          </div>

          {/* Reset Preferences */}
          <div>
            <button className="btn-secondary w-full py-3 rounded text-left">
              Reset All Preferences
            </button>
          </div>
        </Card>
    </main>
  );
};
