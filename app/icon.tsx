import { renderAppIcon } from "@/lib/app-icon";

// Browsers (and "Add to home screen" on Android) want a 192 px and a 512 px icon.
export function generateImageMetadata() {
  return [192, 512].map((s) => ({ id: String(s), size: { width: s, height: s }, contentType: "image/png" }));
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  return renderAppIcon(Number(await id));
}
