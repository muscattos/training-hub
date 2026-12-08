import type { Metadata } from "next";
import { OverviewView } from "@/components/overview/overview-view";
import { SAMPLE_ACTIVITIES, sampleOverview, sampleReadiness } from "@/lib/design/sample";

export const metadata: Metadata = { title: "Ukázka: Přehled", robots: { index: false, follow: false } };

/** Výkon → Přehled from production components with synthetic data (see lib/design/sample.ts). */
export default function DesignOverviewSample() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pt-6 pb-10">
      <div>
        <h1 className="font-display text-[2rem] leading-tight font-semibold">Přehled</h1>
        <p className="text-muted-foreground text-sm">Ukázková data</p>
      </div>
      <OverviewView data={sampleOverview()} recent={SAMPLE_ACTIVITIES} readiness={sampleReadiness()} hrefBase="/design/prehled#" calendarHref="/design/kalendar" />
    </main>
  );
}
