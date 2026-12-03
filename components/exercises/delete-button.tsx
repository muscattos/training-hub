"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteExercise } from "@/app/(owner)/(training)/exercises/actions";
import { Button } from "@/components/ui/button";

/** Two-step delete (no browser confirm dialog): first click asks, second deletes. */
export function DeleteExerciseButton({ id }: { id: string }) {
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  if (!asking)
    return (
      <Button variant="ghost" onClick={() => setAsking(true)}>
        <Trash2 /> Smazat
      </Button>
    );
  return (
    <span className="flex items-center gap-2">
      <Button variant="destructive" disabled={pending} onClick={() => start(() => deleteExercise(id))}>
        {pending ? "Mažu…" : "Opravdu smazat"}
      </Button>
      <Button variant="ghost" onClick={() => setAsking(false)}>
        Zpět
      </Button>
    </span>
  );
}
