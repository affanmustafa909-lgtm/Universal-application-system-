import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { taqreebAiQueryApi, type TaqreebAiQueryResponse } from "../api/client";
import { TaqButton, TaqChipRow, TaqField, TaqInput, TaqPageShell, TaqPanel } from "../ui/TaqUi";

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

type ChatTurn = { question: string; response: TaqreebAiQueryResponse };

function summarize(res: TaqreebAiQueryResponse): string | null {
  if (typeof res.message === "string" && res.message.trim()) return res.message;
  if (res.summary != null && typeof res.summary === "object") return "Dashboard summary included below.";
  if (typeof res.count === "number") return `${res.count} booking(s) found.`;
  return null;
}

export function TaqreebAiPage(): JSX.Element {
  const [question, setQuestion] = useState("");
  const [history, setHistory] = useState<ChatTurn[]>([]);

  const queryMutation = useMutation({
    mutationFn: (q: string) => taqreebAiQueryApi({ question: q }),
    onSuccess: (res, q) => {
      setHistory((h) => [...h, { question: q, response: res }]);
    },
  });

  function ask(q: string): void {
    const trimmed = q.trim();
    if (!trimmed) return;
    setQuestion(trimmed);
    queryMutation.mutate(trimmed);
  }

  return (
    <TaqPageShell
      title="AI assistant"
      subtitle="Chat with eight operational intents — answers use live Taqreeb data."
      error={queryMutation.error instanceof Error ? queryMutation.error.message : null}
    >
      <TaqPanel title="Suggested intents">
        <TaqChipRow
          disabled={queryMutation.isPending}
          items={EXAMPLE_INTENTS.map((ex) => ({
            label: ex.label,
            onClick: () => ask(ex.question),
          }))}
        />
      </TaqPanel>

      <TaqPanel title="Conversation">
        <div className="taq-chat">
          {history.length === 0 ? (
            <p style={{ fontSize: "0.85rem", color: "var(--taq-muted)", textAlign: "center" }}>Ask a question or tap a chip above.</p>
          ) : (
            history.map((turn, idx) => {
              const summaryLine = summarize(turn.response);
              return (
                <div key={`${turn.question}-${idx}`} style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  <div className="taq-chat-bubble taq-chat-bubble--user">{turn.question}</div>
                  <div className="taq-chat-bubble taq-chat-bubble--ai">
                    {summaryLine ? <p style={{ margin: "0 0 0.5rem" }}>{summaryLine}</p> : null}
                    <span className="taq-badge taq-badge--gold" style={{ marginBottom: "0.35rem" }}>
                      {turn.response.intent}
                    </span>
                    <pre
                      style={{
                        margin: 0,
                        maxHeight: "12rem",
                        overflow: "auto",
                        fontSize: "0.7rem",
                        background: "#fff",
                        padding: "0.5rem",
                        borderRadius: "6px",
                        border: "1px solid var(--taq-line)",
                      }}
                    >
                      {JSON.stringify(turn.response, null, 2)}
                    </pre>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <TaqField label="Your question">
          <TaqInput
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. How many confirmed bookings next weekend?"
            onKeyDown={(e) => e.key === "Enter" && ask(question)}
          />
        </TaqField>
        <TaqButton style={{ marginTop: "0.75rem" }} disabled={!question.trim() || queryMutation.isPending} onClick={() => ask(question)}>
          {queryMutation.isPending ? "Thinking…" : "Send"}
        </TaqButton>
      </TaqPanel>
    </TaqPageShell>
  );
}
