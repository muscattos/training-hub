/**
 * Instant placeholder shown by loading.tsx while a page renders on the server.
 * It also lets Next.js prefetch dynamic routes up to this boundary, so a tap
 * on the navigation responds immediately instead of waiting for the data.
 */
export function PageSkeleton({ title, variant = "cards" }: { title?: string; variant?: "cards" | "detail" | "list" | "today" }) {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-live="polite">
      {title ? <h1 className="page-title">{title}</h1> : <Block className="h-8 w-56" />}
      <span className="sr-only">Načítám…</span>
      {variant === "cards" && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Block key={i} className="h-20" />
            ))}
          </div>
          <Block className="h-64" />
          <Block className="h-40" />
        </>
      )}
      {variant === "detail" && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <Block key={i} className="h-20" />
            ))}
          </div>
          <Block className="h-72" />
          <Block className="h-48" />
        </>
      )}
      {variant === "today" && (
        <>
          <Block className="h-72 lg:h-56" />
          <div className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-10">
            <Block className="h-48" />
            <Block className="h-48" />
          </div>
        </>
      )}
      {variant === "list" && (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Block key={i} className="h-16" />
          ))}
        </div>
      )}
    </div>
  );
}

function Block({ className }: { className: string }) {
  return <div className={`bg-muted animate-pulse rounded-md ${className}`} />;
}
