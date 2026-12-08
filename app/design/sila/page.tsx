import type { Metadata } from "next";
import { StrengthView } from "@/components/strength/strength-view";
import { SAMPLE_EXERCISES, SAMPLE_TODAY, sampleStrengthSets } from "@/lib/design/sample";

export const metadata: Metadata = { title: "Ukázka: Síla", robots: { index: false, follow: false } };

export default async function DesignStrengthSample({ searchParams }: { searchParams: Promise<{ cvik?: string }> }) {
  const { cvik } = await searchParams;
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pt-6 pb-10">
      <h1 className="font-display text-[2rem] leading-tight font-semibold">Síla</h1>
      <StrengthView sets={sampleStrengthSets()} names={SAMPLE_EXERCISES} today={SAMPLE_TODAY} selected={cvik} hrefBase="/design/sila" />
    </main>
  );
}
