/** Platzhalter beim Laden (Schimmer statt Spinner). */
export function Skelett({ className = "h-4 w-full" }: { className?: string }) {
  return <div aria-hidden="true" className={`skelett ${className}`} />;
}
