import React from "react";
import { Card } from "../components/common/Card";
import { Header } from "../components/layout/Header";

export const MoodInsightsPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-bg-deep text-text-primary">
      <Header />

      <main className="max-w-7xl mx-auto py-12 px-6">
        <Card>
          <h2 className="text-2xl font-semibold text-text-primary mb-4">
            Mood Insights
          </h2>
          <p className="text-slate-400 mb-6">
            Historical mood estimates and trends.
            <small className="text-slate-500 text-xs">
              Not medical advice. For wellness tracking only.
            </small>
          </p>

          {/* Mood Timeline */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            {/* Today */}
            <div className="p-4 rounded bg-slate-800">
              <h4 className="font-medium text-primary">Today</h4>
              <p className="text-slate-400 text-xs">
                Average mood: Neutral • 3 hours tracked
              </p>
            </div>

            {/* Yesterday */}
            <div className="p-4 rounded bg-slate-800">
              <h4 className="font-medium text-primary">Yesterday</h4>
              <p className="text-slate-400 text-xs">
                Mood trend: Stable • 2 hours tracked
              </p>
            </div>

            {/* This Week */}
            <div className="p-4 rounded bg-slate-800">
              <h4 className="font-medium text-primary">This Week</h4>
              <p className="text-slate-400 text-xs">
                Pattern: Evening positivity • Morning neutrality
              </p>
            </div>
          </div>

          {/* Mood Distribution */}
          <div className="mt-6">
            <h4 className="font-medium text-slate-300 mb-3">Mood Distribution</h4>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-teal-300">Positive: 45%</span>
                <div className="h-2 bg-slate-700 rounded w-full">
                  <div className="h-full bg-teal-400 rounded w-45%" style="width: 45%"></div>
                </div>
              </div>
              <div>
                <span className="text-slate-400">Neutral: 40%</span>
                <div className="h-2 bg-slate-700 rounded w-full">
                  <div className="h-full bg-slate-300 rounded w-40%" style="width: 40%"></div>
                </div>
              </div>
              <div>
                <span className="text-red-400">Negative: 15%</span>
                <div className="h-2 bg-slate-700 rounded w-full">
                  <div className="h-full bg-red-400 rounded w-15%" style="width: 15%"></div>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
};
