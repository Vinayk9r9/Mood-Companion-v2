import React from "react";
import "./../../styles/tokens/index.css";

type MoodState =
  | "anger" | "contempt" | "disgust" | "fear" | "joy"
  | "neutral" | "sadness" | "surprise"
  | "positive" | "negative" | "mixed" | "uncertain" | "unknown" | "pending";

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
    anger: "text-red-400",
    contempt: "text-red-400",
    disgust: "text-amber-400",
    fear: "text-purple-400",
    joy: "text-teal-400",
    sadness: "text-blue-400",
    surprise: "text-purple-400",
    positive: "text-teal-400",
    negative: "text-red-400",
    neutral: "text-slate-400",
    mixed: "text-purple-400",
    uncertain: "text-slate-500",
    unknown: "text-slate-500",
    pending: "text-amber-400",
  };

  const stateBackgrounds: Record<MoodState, string> = {
    anger: "bg-red-100",
    contempt: "bg-red-100",
    disgust: "bg-amber-100",
    fear: "bg-purple-100",
    joy: "bg-teal-100",
    sadness: "bg-blue-100",
    surprise: "bg-purple-100",
    positive: "bg-teal-100",
    negative: "bg-red-100",
    neutral: "bg-slate-100",
    mixed: "bg-purple-100",
    uncertain: "bg-slate-100",
    unknown: "bg-slate-100",
    pending: "bg-amber-100",
  };

  const displayLabels: Record<MoodState, string> = {
    anger: "Anger",
    contempt: "Contempt",
    disgust: "Disgust",
    fear: "Fear",
    joy: "Happiness",
    sadness: "Sadness",
    surprise: "Surprise",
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
