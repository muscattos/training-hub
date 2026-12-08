import type { MetadataRoute } from "next";
import { APP_NAME, BRAND_HEX } from "@/lib/brand";

/** Lets Talon be installed on the phone's home screen and open full-screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    description: "Tréninkový deník a analýza dat z Garminu",
    lang: "cs",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: BRAND_HEX.night,
    theme_color: BRAND_HEX.night,
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
