"use client";

import { useState, useTransition } from "react";
import { AUTO_END_OPTIONS, type AutoEndMinutes } from "@/domain/session";
import { setAutoEnd } from "../actions";

function optionValue(minutes: AutoEndMinutes): string {
  return minutes === null ? "off" : String(minutes);
}

function optionLabel(minutes: AutoEndMinutes): string {
  if (minutes === null) return "Never";
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  return hours === 1 ? "1 hour" : `${hours} hours`;
}

/** Picks the auto-end time (ADR-0007). Saves on change; reverts if saving fails. */
export function AutoEndSetting({ minutes }: { minutes: AutoEndMinutes }) {
  const [value, setValue] = useState(optionValue(minutes));
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function change(next: string) {
    const previous = value;
    setValue(next);
    setError(null);
    startTransition(async () => {
      try {
        const result = await setAutoEnd(next);
        if (!result.ok) {
          setValue(previous);
          setError(result.error);
        }
      } catch {
        setValue(previous);
        setError("Couldn't save — check your connection and try again.");
      }
    });
  }

  return (
    <>
      <label className="setting-row setting-row-field">
        <span className="setting-text">
          <span className="setting-title">Auto-end session</span>
          <span className="setting-description">End a session left idle this long, at its last climb.</span>
        </span>
        <select
          className="setting-select"
          value={value}
          disabled={pending}
          onChange={(event) => change(event.target.value)}
        >
          {AUTO_END_OPTIONS.map((option) => (
            <option key={optionValue(option)} value={optionValue(option)}>
              {optionLabel(option)}
            </option>
          ))}
        </select>
      </label>
      {error ? (
        <p className="history-error setting-message" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}
