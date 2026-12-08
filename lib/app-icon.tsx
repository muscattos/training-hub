import { ImageResponse } from "next/og";
import { BRAND_HEX, TALON_MARK_PATH } from "@/lib/brand";

/**
 * Square app icon: amber claw on the night background. Full-bleed with the mark inside the
 * maskable safe zone (centre 80 %), so Android can crop it to any shape.
 */
export function renderAppIcon(size: number) {
  const glyph = Math.round(size * 0.58);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: BRAND_HEX.night,
        }}
      >
        <svg width={glyph} height={glyph} viewBox="0 0 32 32" fill={BRAND_HEX.amber}>
          <path d={TALON_MARK_PATH} />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
