import { useState } from "react";
import { loadTheme, toggleTheme, type ThemeMode } from "../lib/theme";

export function ThemeToggle({ className = "icon-btn ghost" }: { className?: string }): React.JSX.Element {
  const [mode, setMode] = useState<ThemeMode>(() => loadTheme());

  return (
    <button
      type="button"
      className={className}
      aria-label={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => setMode(toggleTheme())}
    >
      {mode === "dark" ? "☀" : "☾"}
    </button>
  );
}
