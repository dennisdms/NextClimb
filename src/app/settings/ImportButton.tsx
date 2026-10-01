"use client";

import { type ChangeEvent, useRef, useState, useTransition } from "react";
import { importCsv } from "../actions";
import { SettingRowContent } from "./SettingRow";

/**
 * Restores data from a CSV made by "Export CSV" (or the older, pre-sessions
 * export). Importing *replaces* every session and climb, so it asks first; the
 * server validates the whole file before touching anything.
 */
export function ImportButton({ sessionCount }: { sessionCount: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // allow picking the same file again
    if (!file) return;
    if (
      sessionCount > 0 &&
      !window.confirm(
        `Replace all ${sessionCount} existing sessions with the contents of "${file.name}"? This can't be undone — export first if unsure.`,
      )
    ) {
      return;
    }
    setMessage(null);
    const formData = new FormData();
    formData.set("file", file);
    startTransition(async () => {
      try {
        const result = await importCsv(formData);
        setMessage(
          result.ok
            ? { error: false, text: `Imported ${result.sessions} sessions (${result.ascents} climbs).` }
            : { error: true, text: result.error },
        );
      } catch {
        setMessage({ error: true, text: "Couldn't import — check your connection and try again." });
      }
    });
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleFile}
      />
      <button
        type="button"
        className="setting-row"
        disabled={pending}
        onClick={() => input.current?.click()}
      >
        <SettingRowContent
          title={pending ? "Importing…" : "Import CSV"}
          description="Replace all sessions and climbs with a backup."
          icon="upload"
        />
      </button>
      {message ? (
        <p className={message.error ? "history-error setting-message" : "setting-message"} role="status">
          {message.text}
        </p>
      ) : null}
    </>
  );
}
