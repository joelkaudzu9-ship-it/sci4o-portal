"use client";

import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import "./password-field.css";

type PasswordFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  name?: string;
  /** Wrapper class from the parent form, e.g. "login-field" or "register-field". */
  className?: string;
  labelClassName?: string;
  /** Helper text shown under the input. */
  hint?: string;
  /** Live feedback under the input; overrides `hint` when present. */
  status?: { tone: "ok" | "warn"; text: string } | null;
};

export default function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
  required,
  minLength,
  name,
  className,
  labelClassName,
  hint,
  status,
}: PasswordFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const [visible, setVisible] = useState(false);
  const message = status?.text ?? hint;

  return (
    <div className={className}>
      <label htmlFor={id} className={labelClassName}>
        {label}
      </label>
      <div className="pw-wrap">
        <input
          id={id}
          name={name}
          className="pw-input"
          type={visible ? "text" : "password"}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-describedby={message ? hintId : undefined}
        />
        <button
          type="button"
          className="pw-toggle"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {message && (
        <p
          id={hintId}
          className={`pw-hint${status ? ` is-${status.tone}` : ""}`}
          aria-live="polite"
        >
          {message}
        </p>
      )}
    </div>
  );
}
