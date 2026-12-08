import type { Metadata } from "next";
import { HealthView } from "@/components/health/health-view";
import { sampleHealth } from "@/lib/design/sample";

export const metadata: Metadata = { title: "Ukázka: Zdraví", robots: { index: false, follow: false } };

export default function DesignHealthSample() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pt-6 pb-10">
      <h1 className="font-display text-[2rem] leading-tight font-semibold">Zdraví</h1>
      <HealthView metrics={sampleHealth()} />
    </main>
  );
}
