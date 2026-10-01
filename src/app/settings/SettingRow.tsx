/** The glyphs a settings row can show at its right edge. */
const ICONS = {
  // A tray with an arrow dropping into it.
  download: "M10 3v9m0 0-3.5-3.5M10 12l3.5-3.5M4 13v2.5h12V13",
  // A tray with an arrow lifting out of it.
  upload: "M10 12V3m0 0L6.5 6.5M10 3l3.5 3.5M4 13v2.5h12V13",
} as const;

/** The inside of a settings row: what it does, why, and a glyph for the kind of action. */
export function SettingRowContent({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon: keyof typeof ICONS;
}) {
  return (
    <>
      <span className="setting-text">
        <span className="setting-title">{title}</span>
        <span className="setting-description">{description}</span>
      </span>
      <svg className="setting-icon" viewBox="0 0 20 20" aria-hidden="true">
        <path d={ICONS[icon]} />
      </svg>
    </>
  );
}
