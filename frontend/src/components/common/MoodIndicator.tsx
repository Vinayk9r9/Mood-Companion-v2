import React from "react";
import "./../../styles/tokens/index.css";

type MoodState =
  | "positive"
  | "negative"
  | "neutral"
  | "mixed"
  | "uncertain"
  | "unknown"
  | "pending";

interface MoodIndicatorProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  state?: MoodState;
}

export const MoodIndicator: React.FC<MoodIndicatorProps> = ({
  className = "",
  size = "md",
  state = "uncertain",
}) => {
  const sizeStyles = {
    sm: "text-sm",
    md: "text-base",
    lg: "text-lg",
  };

  const stateColors: Record<MoodState, string> = {
    positive: "text-teal-400",
    negative: "text-red-400",
    neutral: "text-slate-400",
    mixed: "text-purple-400",
    uncertain: "text-slate-500",
    unknown: "text-slate-500",
    pending: "text-amber-400",
  };

  const stateBackgrounds: Record<MoodState, string> = {
    positive: "bg-teal-100",
    negative: "bg-red-100",
    neutral: "bg-slate-100",
    mixed: "bg-purple-100",
    uncertain: "bg-slate-100",
    unknown: "bg-slate-100",
    pending: "bg-amber-100",
  };

  const displayLabels: Record<MoodState, string> = {
    positive: "Positive",
    negative: "Negative",
    neutral: "Neutral",
    mixed: "Mixed",
    uncertain: "Uncertain",
    unknown: "Unknown",
    pending: "Pending",
  };

  return (
    <span
      className={[
        sizeStyles[size],
        "inline-flex",
        "items-center",
        "gap-1",
        stateBackgrounds[state],
        stateColors[state],
        "rounded-full",
        "px-2",
        "py-1",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {displayLabels[state]}
    </span>
  );
};
