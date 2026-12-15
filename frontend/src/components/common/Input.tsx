import React from "react";
import "./../../styles/tokens/index.css";

interface InputProps {
  type?: string;
  placeholder?: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  className?: string;
  label?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      type = "text",
      placeholder,
      value,
      onChange,
      disabled = false,
      className = "",
      label,
    },
    ref
  ) => {
    const inputClasses = [
      "w-full",
      "rounded",
      "border",
      "border-slate-500",
      "bg-slate-900",
      "text-white",
      "placeholder-slate-400",
      "py-2",
      "px-3",
      "focus:outline-none",
      "focus:border-teal-300",
      "focus:bg-slate-800",
      disabled ? "opacity-50 cursor-not-allowed" : "",
      className,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div className="space-y-1">
        {label && (
          <label className="text-slate-400 text-sm">
            {label}
          </label>
        )}
        <input
          ref={ref}
          type={type}
          placeholder={placeholder}
          value={value ?? ""}
          onChange={onChange}
          disabled={disabled}
          className={inputClasses}
        />
      </div>
    );
  }
);

Input.displayName = "Input";
