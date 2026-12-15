import React from "react";
import { Link } from "react-router-dom";
import { Card } from "../components/common/Card";
import { MoodIndicator } from "../components/common/MoodIndicator";

export const DashboardPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-transparent text-text-primary">
      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:py-12">
        <section className="mb-8 flex flex-col gap-3 sm:mb-10">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-teal-300">
            Your personal wellbeing space
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">
            Welcome back
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-slate-400">
            Your emotional companion is ready to support you today.
          </p>
        </section>

        <section aria-label="Your mood and companion overview" className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-text-primary">Current mood</h2>
              <span className="rounded-full bg-teal-400/10 px-2.5 py-1 text-xs font-medium text-teal-300">Live estimate</span>
            </div>
            <MoodIndicator className="text-lg" />
            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              Mood estimates are contextual signals, not definitive assessments.
            </p>
          </Card>

          <Card>
            <h2 className="mb-4 text-base font-semibold text-text-primary">Camera & microphone</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3">
                <p className="text-xs text-slate-400">Camera</p>
                <p className="mt-1 text-sm font-medium text-text-primary">Permission required</p>
              </div>
              <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3">
                <p className="text-xs text-slate-400">Microphone</p>
                <p className="mt-1 text-sm font-medium text-text-primary">Permission required</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-400">Neither device is activated until you choose to enable it.</p>
          </Card>

          <Card>
            <h2 className="mb-4 text-base font-semibold text-text-primary">Quick actions</h2>
            <div className="grid grid-cols-1 gap-2">
              <Link to="/ai-companion" className="rounded-lg bg-teal-400 px-4 py-3 text-center text-sm font-semibold text-slate-900 transition hover:bg-teal-300">
                Open AI Companion
              </Link>
              <Link to="/live-monitor" className="rounded-lg border border-white/10 px-4 py-3 text-center text-sm font-medium text-text-primary transition hover:border-teal-300/50 hover:bg-white/5">
                Open Live Monitor
              </Link>
              <Link to="/discover" className="rounded-lg border border-white/10 px-4 py-3 text-center text-sm font-medium text-text-primary transition hover:border-teal-300/50 hover:bg-white/5">
                Explore recommendations
              </Link>
            </div>
          </Card>
        </section>
      </main>
    </div>
  );
};
