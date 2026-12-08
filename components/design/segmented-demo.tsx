"use client";

import { useState } from "react";
import { Segmented } from "@/components/ui/segmented";

/** Live Segmented for the /design specimen (needs client state). */
export function SegmentedDemo() {
  const [v, setV] = useState(90);
  return (
    <Segmented
      label="Období"
      value={v}
      onChange={setV}
      options={[
        { value: 30, label: "30 dní" },
        { value: 90, label: "90 dní" },
        { value: 180, label: "180 dní" },
      ]}
    />
  );
}
