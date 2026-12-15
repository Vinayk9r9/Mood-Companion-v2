import React from "react";
import "./../../styles/tokens/index.css";

interface CardProps {
  title?: string;
  children: React.ReactNode;
  className?: string;
  elevation?: "sm" | "md" | "lg";
}

export const Card: React.FC<CardProps> = ({
  title,
  children,
  className,
  elevation = "md",
}) => {
  const elevationStyles = {
    sm: "shadow-sm",
    md: "shadow-md",
    lg: "shadow-lg",
  };

  return (
    <div className={["card", elevationStyles[elevation], className].filter(Boolean).join(" ")}>
      {title && (
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0">
            <svg
              className="h-4 w-4 text-slate-400"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M3 3v18h18V3H3zm2 8h20v2H5v-2zm10-4h2v6h-2v-6zm0 4h2v2h-2v-2zm-5.5 5.5a3 3 0 1 1 0-5.5 3 3 0 0 1 0 5.5z" />
            </svg>
          </div>
          <span className="text-slate-300">{title}</span>
        </div>
      )}
      {children}
    </div>
  );
};
