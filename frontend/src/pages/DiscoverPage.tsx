import React from "react";
import { Card } from "../components/common/Card";
import { Header } from "../components/layout/Header";

export const DiscoverPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-bg-deep text-text-primary">
      <Header />

      <main className="max-w-7xl mx-auto py-12 px-6">
        <Card>
          <h2 className="text-2xl font-semibold text-text-primary mb-4">
            Discover
          </h2>
          <p className="text-slate-400 mb-6">
            Personalized recommendations based on your mood and preferences.
          </p>

          {/* Movie Recommendations */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            <div className="p-4 rounded bg-slate-800">
              <h4 className="font-medium text-primary">Upbeat Adventure</h4>
              <p className="text-slate-400 text-sm mt-1">Perfect for positive moods</p>
            </div>
            <div className="p-4 rounded bg-slate-800">
              <h4 className="font-medium text-primary">Relaxing Documentary</h4>
              <p className="text-slate-400 text-sm mt-1">Great for calm moments</p>
            </div>
            <div className="p-4 rounded bg-slate-800">
              <h4 className="font-medium text-energy">Energetic Music</h4>
              <p className="text-slate-400 text-sm mt-1">Boost your mood</p>
            </div>
          </div>

          {/* Music Recommendations */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            <div className="p-4 rounded bg-slate-800">
              <h4 className="font-medium text-primary">Chill Beats</h4>
              <p className="text-slate-400 text-sm mt-1">Relaxing instrumentals</p>
            </div>
            <div className="p-4 rounded bg-slate-800">
              <h4 className="font-medium text-primary">Focus Mix</h4>
              <p className="text-slate-400 text-sm mt-1">Concentration tracks</p>
            </div>
            <div className="p-4 rounded bg-slate-800">
              <h4 className="font-medium text-primary">Energy Boost</h4>
              <p className="text-slate-400 text-sm mt-1">Upbeat tracks</p>
            </div>
          </div>

          {/* Activities */}
          <div className="mt-6">
            <h4 className="font-medium text-slate-300 mb-3">Suggested Activities</h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button className="btn-secondary py-1 px-3 text-sm rounded">Take a walk</button>
              <button className="btn-secondary py-1 px-3 text-sm rounded">Read a book</button>
              <button className="btn-secondary py-1 px-3 text-sm rounded">Meditate</button>
              <button className="btn-secondary py-1 px-3 text-sm rounded">Creative project</button>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
};
