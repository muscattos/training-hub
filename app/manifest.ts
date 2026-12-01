import type { MetadataRoute } from "next";

/** Lets the Hub be installed on the phone's home screen and open full-screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Training Hub",
    short_name: "Training Hub",
    description: "Tréninkový deník a analýza dat z Garminu",
    lang: "cs",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#14161c",
    theme_color: "#14161c",
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
