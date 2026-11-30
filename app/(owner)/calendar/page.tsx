import { EmptyState } from "@/components/layout/empty-state";

export default function CalendarPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Kalendář</h1>
      <EmptyState title="Připravujeme">Plán a odjeté tréninky přibudou ve Fázi 4.</EmptyState>
    </div>
  );
}
