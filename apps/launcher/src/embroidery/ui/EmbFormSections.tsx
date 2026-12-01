import { useState, type ReactNode } from "react";

export type EmbFormSection = {
  id: string;
  title: string;
  children: ReactNode;
};

/** Multi-section factory form — Identity / Commercial / Specs / Attachments style. */
export function EmbFormSections({
  sections,
  defaultOpenId,
}: {
  sections: EmbFormSection[];
  defaultOpenId?: string;
}): JSX.Element {
  const [open, setOpen] = useState(defaultOpenId ?? sections[0]?.id ?? "");
  return (
    <div className="space-y-2">
      {sections.map((s) => {
        const isOpen = open === s.id;
        return (
          <div
            key={s.id}
            className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800"
          >
            <button
              type="button"
              className="flex w-full items-center justify-between bg-slate-50 px-3 py-2 text-left text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:bg-slate-900/80 dark:text-slate-100 dark:hover:bg-slate-900"
              onClick={() => setOpen(isOpen ? "" : s.id)}
            >
              <span>{s.title}</span>
              <span className="text-xs font-normal text-slate-500">{isOpen ? "Hide" : "Show"}</span>
            </button>
            {isOpen ? <div className="space-y-3 p-3">{s.children}</div> : null}
          </div>
        );
      })}
    </div>
  );
}

export function EmbTextArea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>): JSX.Element {
  return (
    <textarea
      className={[
        "w-full rounded-md border border-[color:var(--line)] bg-[var(--card,#fff)] px-2.5 py-1.5 text-sm text-[color:var(--ink)] outline-none transition focus:border-teal-500 focus:ring-1 focus:ring-teal-500/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      rows={3}
      {...props}
    />
  );
}
