import React from "react";
import { Card } from "../components/common/Card";
import { Header } from "../components/layout/Header";

export const SettingsPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-bg-deep text-text-primary">
      <Header />

      <main className="max-w-7xl mx-auto py-12 px-6">
        <Card>
          <h2 className="text-2xl font-semibold text-text-primary mb-4">
            Settings
          </h2>
          <p className="text-slate-400 mb-6">
            Configuration and preference controls.
          </p>

          {/* Camera Layout Settings */}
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
    </div>
  );
};
