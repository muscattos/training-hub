"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { CloudOff, RotateCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

function subscribeOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/**
 * What a page shows when it fails to load, instead of Next.js's bare English error.
 * Without signal it says so and tries again by itself as soon as the connection is back.
 */
export function ErrorView({ error, retry, homeHref = "/" }: { error: unknown; retry: () => void; homeHref?: string }) {
  const offline = useSyncExternalStore(subscribeOnline, () => !navigator.onLine, () => false);

  useEffect(() => {
    console.error(error);
    const back = () => retry();
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [error, retry]);

  const digest = error && typeof error === "object" && "digest" in error ? String((error as { digest?: unknown }).digest ?? "") : "";
  const Icon = offline ? CloudOff : TriangleAlert;

  return (
    <div className="bg-card notch mx-auto mt-6 flex max-w-md flex-col items-center gap-3 rounded-lg border p-6 text-center" role="alert">
      <span className={offline ? "rounded-md bg-warning/15 p-3 text-warning" : "bg-destructive/15 text-destructive rounded-md p-3"}>
        <Icon className="size-6" />
      </span>
      <h1 className="font-display text-xl font-semibold">{offline ? "Jsi bez připojení" : "Tuhle stránku se nepodařilo načíst"}</h1>
      <p className="text-muted-foreground text-sm">
        {offline
          ? "Stránka se načte sama, jakmile bude signál. Rozpracovaný trénink se mezitím neztratí."
          : "Něco se pokazilo na straně serveru nebo spojení vypadlo. Zkus to znovu, většinou to pomůže."}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => retry()}>
          <RotateCw /> Zkusit znovu
        </Button>
        <Button variant="secondary" asChild>
          <Link href={homeHref}>Na úvod</Link>
        </Button>
      </div>
      {digest && <p className="text-muted-foreground/70 text-xs">Kód chyby: {digest}</p>}
    </div>
  );
}
