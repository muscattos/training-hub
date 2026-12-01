import { renderAppIcon } from "@/lib/app-icon";

// Icon for "Add to Home Screen" on iPhone.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return renderAppIcon(180);
}
