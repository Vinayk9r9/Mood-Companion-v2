import React from "react";
import { Card } from "../components/common/Card";
import { Header } from "../components/layout/Header";

export const MoodInsightsPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-bg-deep text-text-primary">
      <Header />
      <main className="max-w-7xl mx-auto py-12 px-6 space-y-6">
        <Card className="p-6">
          <h1 className="text-2xl font-semibold text-text-primary mb-3">Mood Insights</h1>
          <p className="text-slate-400">
            Review historical mood estimates and trends. Mood estimates are contextual signals for reflection and recommendations, not medical assessments.
          </p>
          <div className="mt-6 rounded-lg border border-slate-700 p-6 text-center">
            <h2 className="font-medium text-slate-200">No mood history yet</h2>
            <p className="text-sm text-slate-400 mt-2">
              Historical tracking has not been connected to persistent storage yet. Once mood sessions are saved, this page can display timelines and distributions.
            </p>
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="font-medium text-slate-200 mb-2">Planned insights</h2>
          <ul className="list-disc pl-5 space-y-1 text-sm text-slate-400">
            <li>Daily and weekly mood estimate timelines</li>
            <li>Distribution by detected signal category</li>
            <li>Confidence and uncertainty trends</li>
            <li>Clear separation between measured signals and self-reported mood</li>
          </ul>
        </Card>
      </main>
    </div>
  );
};
