import { db } from "@/db/client";
import { listSessions } from "@/repo/sessions";
import { getAutoEndMinutes } from "@/repo/preferences";
import { AutoEndSetting } from "./AutoEndSetting";
import { ImportButton } from "./ImportButton";
import { SettingRowContent } from "./SettingRow";

// Always read fresh from the database; the import prompt quotes the live count.
export const dynamic = "force-dynamic";

/** App settings in one card, grouped under headings; each option is its own full-width row. */
export default function SettingsPage() {
  const sessionCount = listSessions(db).length;

  return (
    <section aria-label="Settings" className="card">
      <h2 id="settings-data" className="widget-title">Data</h2>
      <ul className="setting-list" aria-labelledby="settings-data">
        <li>
          <a href="/api/export" className="setting-row" download>
            <SettingRowContent
              title="Export CSV"
              description="Download every session and climb as a backup."
              icon="download"
            />
          </a>
        </li>
        <li>
          <ImportButton sessionCount={sessionCount} />
        </li>
      </ul>
      <h2 id="settings-sessions" className="widget-title">Sessions</h2>
      <ul className="setting-list" aria-labelledby="settings-sessions">
        <li>
          <AutoEndSetting minutes={getAutoEndMinutes(db)} />
        </li>
      </ul>
    </section>
  );
}
