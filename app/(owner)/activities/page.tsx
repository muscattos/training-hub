import { EmptyState } from "@/components/layout/empty-state";

export default function ActivitiesPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Aktivity</h1>
      <EmptyState title="Připravujeme">Seznam aktivit přibude ve Fázi 1.</EmptyState>
    </div>
  );
}
