"use client";

import { useEffect, useState } from "react";

/** Bumps when the user switches the colour theme, so canvas charts can redraw with new colours. */
export function useThemeVersion(): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    const bump = () => setV((n) => n + 1);
    window.addEventListener("th-theme-change", bump);
    return () => window.removeEventListener("th-theme-change", bump);
  }, []);
  return v;
}
