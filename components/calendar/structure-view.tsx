import { describeStep, type Step } from "@/lib/plan/structure";

/** Steps of a planned workout as a compact list (repeats show their inner steps). */
export function StructureView({ steps }: { steps: Step[] }) {
  return (
    <ol className="flex flex-col gap-1 text-sm">
      {steps.map((s, i) =>
        s.type === "repeat" ? (
          <li key={i} className="rounded-md border px-2 py-1">
            <span className="font-medium">{s.count}×</span>
            <ul className="text-muted-foreground ml-4 list-disc">
              {s.steps.map((x, j) => (
                <li key={j}>{describeStep(x)}</li>
              ))}
            </ul>
          </li>
        ) : (
          <li key={i} className="px-2">
            {describeStep(s)}
          </li>
        ),
      )}
    </ol>
  );
}
