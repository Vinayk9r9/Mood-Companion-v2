import React from "react";
import { Card } from "../components/common/Card";
import { Header } from "../components/layout/Header";

export const ProfilePage: React.FC = () => {
  return (
    <div className="min-h-screen bg-bg-deep text-text-primary">
      <Header />

      <main className="max-w-7xl mx-auto py-12 px-6">
        <Card>
          <h2 className="text-2xl font-semibold text-text-primary mb-4">
            Profile
          </h2>
          <p className="text-slate-400 mb-6">
            User preferences and mood tracking settings.
          </p>

          {/* User Preferences */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            <div className="p-4 rounded bg-slate-800">
              <h4 className="font-medium text-slate-300 mb-2">Mood Preferences</h4>
              <p className="text-slate-400 text-xs">
                Receive mood-aware recommendations
              </p>
            </div>
            <div className="p-4 rounded bg-slate-800">
              <h4 className="font-medium text-slate-300 mb-2">Voice Preferences</h4>
              <p className="text-slate-400 text-xs">
                Voice analysis enabled
              </p>
            </div>
            <div className="p-4 rounded bg-slate-800">
              <h4 className="font-medium text-slate-300 mb-2">Layout Preference</h4>
              <p className="text-slate-400 text-xs">
                Side-by-side (default)
              </p>
            </div>
          </div>

          {/* Save Preferences */}
          <div className="mt-6">
            <button className="btn-primary w-full py-3 rounded text-center">
              Save Preferences
            </button>
          </div>
        </Card>
      </main>
    </div>
  );
};
