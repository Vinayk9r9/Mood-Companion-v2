import React from "react";
import { Card } from "../components/common/Card";
import { MoodIndicator } from "../components/common/MoodIndicator";
import { Header } from "../components/layout/Header";

export const DashboardPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-bg-deep text-text-primary">
      <Header />

      <main className="max-w-7xl mx-auto py-12 px-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Welcome Section */}
          <Card>
            <h2 className="text-2xl font-semibold text-text-primary mb-4">
              Welcome back
            </h2>
            <p className="text-slate-400 text-base">
              Your emotional companion is ready to support you today.
            </p>
          </Card>

          {/* Current Mood Section */}
          <Card>
            <h3 className="text-sm font-medium text-slate-400 mb-2">
              Current Mood
            </h3>
            <MoodIndicator className="text-lg" />
          </Card>

          {/* Camera & Mic Status */}
          <Card>
            <h3 className="text-sm font-medium text-slate-400 mb-2">
              Camera & Microphone
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-slate-400 text-sm">Camera:</span>
                <span className="status-pill status-active-camera">Active</span>
              </div>
              <div>
                <span className="text-slate-400 text-sm">Microphone:</span>
                <span className="status-pill status-active-mic">Active</span>
              </div>
            </div>
          </Card>

          {/* Quick Actions */}
          <Card>
            <h3 className="text-sm font-medium text-slate-400 mb-2">
              Quick Actions
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-primary rounded py-2 px-4 text-sm">Start Conversation</button>
              <button className="btn-secondary rounded py-2 px-4 textsm">View Recommendations</button>
              <button className="btn-secondary rounded py-2 px-4 text-sm">Change Layout</button>
              <button className="btn-secondary rounded py-2 px-4 text-sm">Open Settings</button>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
};
