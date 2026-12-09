import { screenCenterClass } from "../pops/lib/themeClasses";

/** Full-screen boot wait — never flash system select / login while session hydrates. */
export function SessionLoadingScreen({
  label = "Restoring session…",
}: {
  label?: string;
}): JSX.Element {
  return (
    <div className={`${screenCenterClass} flex-col gap-3`} role="status" aria-live="polite" aria-busy="true">
      <div
        className="h-9 w-9 animate-spin rounded-full border-2 border-amber-500/30 border-t-amber-600 dark:border-amber-400/25 dark:border-t-amber-300"
        aria-hidden
      />
      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">{label}</p>
    </div>
  );
}
