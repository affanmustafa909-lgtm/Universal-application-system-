import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { taqreebAiQueryApi, type TaqreebAiQueryResponse } from "../api/client";
import { EmbButton, EmbField, EmbInput, EmbPageShell, EmbPanel } from "../../embroidery/ui/EmbUi";

const EXAMPLE_INTENTS: { label: string; question: string }[] = [
  { label: "Hall overview", question: "Give me a hall operations overview and dashboard summary." },
  { label: "Today’s bookings", question: "What bookings do we have today?" },
  { label: "Upcoming events", question: "Show upcoming events and confirmed functions." },
  { label: "Revenue", question: "What revenue and payments have we collected?" },
  { label: "Availability", question: "Which halls are available for new bookings?" },
  { label: "Expenses", question: "Summarize our hall expenses and costs." },
  { label: "Staff attendance", question: "How is staff attendance looking recently?" },
  { label: "Profit & cashflow", question: "What is our profit margin and cashflow?" },
];

function summarize(res: TaqreebAiQueryResponse): string | null {
  if (typeof res.message === "string" && res.message.trim()) return res.message;
  if (res.summary != null && typeof res.summary === "object") return "Dashboard summary included below.";
  if (typeof res.count === "number") return `${res.count} booking(s) found.`;
  return null;
}

export function TaqreebAiPage(): JSX.Element {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<TaqreebAiQueryResponse | null>(null);

  const queryMutation = useMutation({
    mutationFn: (q: string) => taqreebAiQueryApi({ question: q }),
    onSuccess: (res) => setResult(res),
  });

  function ask(q: string): void {
    setQuestion(q);
    setResult(null);
    queryMutation.mutate(q.trim());
  }

  const summaryLine = result ? summarize(result) : null;

  return (
    <EmbPageShell
      title="AI assistant"
      subtitle="Eight operational intents — answers use live Taqreeb hall data."
      error={queryMutation.error instanceof Error ? queryMutation.error.message : null}
    >
      <EmbPanel title="Example intents">
        <div className="flex flex-wrap gap-2">
          {EXAMPLE_INTENTS.map((ex) => (
            <EmbButton
              key={ex.label}
              variant="secondary"
              className="text-xs"
              disabled={queryMutation.isPending}
              onClick={() => ask(ex.question)}
            >
              {ex.label}
            </EmbButton>
          ))}
        </div>
      </EmbPanel>

      <EmbPanel title="Ask a question">
        <EmbField label="Question">
          <EmbInput
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. How many confirmed bookings next weekend?"
          />
        </EmbField>
        <div className="mt-3">
          <EmbButton
            disabled={!question.trim() || queryMutation.isPending}
            onClick={() => ask(question)}
          >
            {queryMutation.isPending ? "Thinking…" : "Ask"}
          </EmbButton>
        </div>
      </EmbPanel>

      {result ? (
        <EmbPanel title="Response">
          <div className="mb-3 flex flex-wrap gap-2 text-sm">
            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs uppercase dark:bg-slate-800">
              {result.intent}
            </span>
            {summaryLine ? (
              <p className="text-slate-700 dark:text-slate-300">{summaryLine}</p>
            ) : null}
          </div>
          <pre className="max-h-[28rem] overflow-auto rounded border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            {JSON.stringify(result, null, 2)}
          </pre>
        </EmbPanel>
      ) : null}
    </EmbPageShell>
  );
}