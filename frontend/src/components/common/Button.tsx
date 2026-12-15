import React from "react";
import "./../../styles/tokens/index.css";

interface ButtonProps {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
}

export const Button: React.FC<ButtonProps> = ({
  variant = "primary",
  size = "md",
  disabled = false,
  onClick,
  children,
  className,
}) => {
  const sizeClass = size === "sm"
    ? "h-8 py-1 px-2 text-sm"
    : size === "md"
      ? "h-10 py-2 px-4 text-base"
      : "h-12 py-3 px-6 text-lg";

  const variantClass = variant === "primary"
    ? "bg-teal-600 text-white hover:bg-teal-500 active:bg-teal-400"
    : variant === "secondary"
      ? "bg-slate-600 text-white hover:bg-slate-500 active:bg-slate-400"
      : variant === "ghost"
        ? "hover:bg-slate-100 hover:text-slate-800"
        : "bg-error text-white hover:bg-red-600 active:bg-red-500";

  const disabledClass = disabled ? "opacity-50 cursor-not-allowed" : "";

  const baseClasses = "inline-flex items-center justify-center rounded";
  const sizeClasses = sizeClass;
  const variantClasses = variantClass;
  const disabledClasses = disabledClass;

  const fullClassName = [
    baseClasses,
    sizeClasses,
    variantClasses,
    disabledClasses,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      className={fullClassName}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
};