import React from "react";
import { NavLink } from "react-router-dom";

interface HeaderProps {
  className?: string;
}

const navigation = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/live-monitor", label: "Live Monitor" },
  { to: "/ai-companion", label: "AI Companion" },
  { to: "/discover", label: "Discover" },
  { to: "/settings", label: "Settings" },
];

export const Header: React.FC<HeaderProps> = ({ className }) => {
  return (
    <header
      className={[
        "sticky top-0 z-50 w-full border-b border-slate-800/80 bg-bg-deep/90 px-4 py-3 backdrop-blur-xl sm:px-6",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <NavLink
          to="/"
          className="w-fit text-lg font-semibold tracking-tight text-teal-300 transition-colors hover:text-teal-200 sm:text-xl"
        >
          Mood Companion
        </NavLink>

        <nav aria-label="Main navigation" className="w-full overflow-x-auto sm:w-auto">
          <ul className="flex min-w-max items-center gap-2 sm:gap-5 lg:gap-7">
            {navigation.map(({ to, label, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    [
                      "inline-flex rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-teal-400/10 text-teal-300"
                        : "text-slate-400 hover:bg-white/5 hover:text-teal-200",
                    ].join(" ")
                  }
                >
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
};
