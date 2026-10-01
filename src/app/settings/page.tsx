import { db } from "@/db/client";
import { listSessions } from "@/repo/sessions";
import { ImportButton } from "./ImportButton";
import { SettingRowContent } from "./SettingRow";

// Always read fresh from the database; the import prompt quotes the live count.
export const dynamic = "force-dynamic";

/**
 * App settings, grouped into cards; each option is its own full-width row. For
 * now, just backing up and restoring the data as CSV.
 */
export default function SettingsPage() {
  const sessionCount = listSessions(db).length;

  return (
    <section aria-labelledby="settings-data" className="card">
      <h2 id="settings-data" className="widget-title">Data</h2>
      <ul className="setting-list">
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
    </section>
  );
}
