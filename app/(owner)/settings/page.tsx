import { EmptyState } from "@/components/layout/empty-state";

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Nastavení</h1>
      <EmptyState title="Připravujeme">Tepové zóny, nahrávání FIT a sdílení přibudou ve Fázích 1–5.</EmptyState>
    </div>
  );
}
