import React from "react";
import { Link } from "react-router-dom";
import "./../../styles/tokens/index.css";

interface HeaderProps {
  className?: string;
}

export const Header: React.FC<HeaderProps> = ({
  className,
}) => {
  return (
    <header className={["flex", "items-center", "justify-between", "px-6", "py-3", "border-b", "border-slate-800", className].filter(Boolean).join(" ")}>
      <Link to="/" className="text-teal-300 text-xl font-semibold">
        Mood Companion
      </Link>
      <nav>
        <ul className="flex gap-8">
          <li>
            <Link to="/dashboard" className="text-slate-400 hover:text-teal-300 transition-colors text-sm">
              Dashboard
            </Link>
          </li>
          <li>
            <Link to="/live-monitor" className="text-slate-400 hover:text-teal-300 transition-colors text-sm">
              Live Monitor
            </Link>
          </li>
          <li>
            <Link to="/ai-companion" className="text-slate-400 hover:text-teal-300 transition-colors text-sm">
              AI Companion
            </Link>
          </li>
          <li>
            <Link to="/discover" className="text-slate-400 hover:text-teal-300 transition-colors text-sm">
              Discover
            </Link>
          </li>
          <li>
            <Link to="/settings" className="text-slate-400 hover:text-teal-300 transition-colors text-sm">
              Settings
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
};
