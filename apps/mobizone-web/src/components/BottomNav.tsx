import { NavLink } from "react-router-dom";

const TABS = [
  { to: "/home", label: "Home", glyph: "⌂" },
  { to: "/stock", label: "Stock", glyph: "▣" },
  { to: "/sale", label: "Sell", glyph: "◎" },
  { to: "/more", label: "More", glyph: "☰" },
] as const;

export function BottomNav(): React.JSX.Element {
  return (
    <nav className="mz-bottom-nav" aria-label="Primary">
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          className={({ isActive }) => `mz-tab${isActive ? " active" : ""}`}
        >
          <span className="glyph" aria-hidden>
            {tab.glyph}
          </span>
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
