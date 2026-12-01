import { ImageResponse } from "next/og";

// Same pulse glyph as the Brand badge (lucide "activity"), drawn as raw SVG
// because ImageResponse cannot render React icon components from lucide.
const PULSE_PATH =
  "M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2";

/** Square app icon: lime pulse on the dark app background. Full-bleed so it also works as a maskable icon. */
export function renderAppIcon(size: number) {
  const glyph = Math.round(size * 0.56);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#14161c",
        }}
      >
        <svg width={glyph} height={glyph} viewBox="0 0 24 24" fill="none">
          <path d={PULSE_PATH} stroke="#c6f04a" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
