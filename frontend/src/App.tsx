import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { Header } from "./components/layout/Header";
import { DashboardPage } from "./pages/DashboardPage";
import { LiveMonitorPage } from "./pages/LiveMonitorPage";
import { AiCompanionPage } from "./pages/AiCompanionPage";
import { DiscoverPage } from "./pages/DiscoverPage";
import { MoodInsightsPage } from "./pages/MoodInsightsPage";
import { ProfilePage } from "./pages/ProfilePage";
import { SettingsPage } from "./pages/SettingsPage";

const App: React.FC = () => {
    return (
    <Router>
      <div className="min-h-screen bg-bg-deep text-text-primary">
        <Header />

        <main className="py-6">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/live-monitor" element={<LiveMonitorPage />} />
            <Route path="/ai-companion" element={<AiCompanionPage />} />
            <Route path="/discover" element={<DiscoverPage />} />
            <Route path="/mood-insights" element={<MoodInsightsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
};
export default App;