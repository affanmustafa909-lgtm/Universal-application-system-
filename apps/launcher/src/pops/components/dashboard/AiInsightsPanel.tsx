import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { RestaurantAiInsightCard } from "@platform/contracts";
import { fetchRestaurantAiInsights, fetchRestaurantAiStatus } from "../../api/restaurantAi";
import { cardClass, mutedClass, panelClass } from "../../lib/themeClasses";

function severityClass(severity: RestaurantAiInsightCard["severity"]): string {
  if (severity === "positive") return "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/30";
  if (severity === "warning") return "border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/30";
  if (severity === "critical") return "border-red-200 bg-red-50/60 dark:border-red-900 dark:bg-red-950/30";
  return "border-[color:var(--line)] bg-white dark:border-slate-800 dark:bg-slate-900/40";
}

export function AiInsightsPanel(props: {
  branchCode: string;
  from: string;
  to: string;
}): JSX.Element {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const statusQuery = useQuery({
    queryKey: ["restaurant-ai-status"],
    queryFn: fetchRestaurantAiStatus,
    staleTime: 60_000,
  });

  const insightsQuery = useQuery({
    queryKey: ["restaurant-ai-insights", props.branchCode, props.from, props.to],
    queryFn: () =>
      fetchRestaurantAiInsights({
        branchCode: props.branchCode,
        from: props.from,
        to: props.to,
      }),
    enabled: Boolean(props.branchCode),
    staleTime: 30_000,
  });

  const insights = insightsQuery.data;
  const openaiConfigured = statusQuery.data?.openaiConfigured ?? insights?.openaiConfigured;

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="dashboard-section-title">AI Insights</h2>
        <div className="flex items-center gap-2">
          <Link to="/pops/assistant" className="dashboard-finance-link">
            Ask AI →
          </Link>
        </div>
      </div>

      {statusQuery.isError || insightsQuery.isError ? (
        <div className={`${panelClass} mt-3 p-4 text-sm text-red-700 dark:text-red-300`}>
          {(insightsQuery.error instanceof Error && insightsQuery.error.message) ||
            (statusQuery.error instanceof Error && statusQuery.error.message) ||
            "Could not load AI insights."}
        </div>
      ) : null}

      {insightsQuery.isLoading ? (
        <div className={`${panelClass} mt-3 p-4 text-sm ${mutedClass}`}>Loading AI insights…</div>
      ) : null}

      {insights ? (
        <div className="mt-3 space-y-3">
          <div className={`${panelClass} p-4`}>
            <p className="text-sm text-[color:var(--ink)] dark:text-slate-100">{insights.overview}</p>
            {openaiConfigured === false ? (
              <p className={`mt-2 text-xs ${mutedClass}`}>
                LLM chat is not configured. Super Admin can pick OpenAI / OpenRouter / Groq under Settings →
                LLM / Restaurant AI. Dashboard cards still use live analytics.
              </p>
            ) : null}
            {!insights.dataAvailability.crm ? (
              <p className={`mt-2 text-xs ${mutedClass}`}>
                CRM loyalty / complaint trends are not verified in this ERP and are excluded.
              </p>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {insights.cards.map((card) => {
              const open = expandedId === card.id;
              return (
                <div key={card.id} className={`${cardClass} border p-4 ${severityClass(card.severity)}`}>
                  <div className="text-xs font-semibold uppercase tracking-wide text-[color:var(--muted)]">
                    {card.category}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[color:var(--ink)] dark:text-white">
                    {card.title}
                  </div>
                  {card.metricValue ? (
                    <div className="mt-2 text-xl font-semibold tabular-nums text-[color:var(--ink)] dark:text-white">
                      {card.metricValue}
                      {card.metricLabel ? (
                        <span className={`ml-2 text-xs font-normal ${mutedClass}`}>{card.metricLabel}</span>
                      ) : null}
                    </div>
                  ) : null}
                  <p className={`mt-2 text-sm ${mutedClass}`}>{card.summary}</p>
                  <button
                    type="button"
                    className="mt-3 text-xs font-medium text-[color:var(--brand-dark)] underline-offset-2 hover:underline dark:text-amber-300"
                    onClick={() => setExpandedId(open ? null : card.id)}
                  >
                    {open ? "Hide details" : "View details"}
                  </button>
                  {open ? (
                    <ul className={`mt-2 list-disc space-y-1 pl-4 text-xs ${mutedClass}`}>
                      {(card.limitations.length ? card.limitations : ["No additional limitations."]).map(
                        (line) => (
                          <li key={line}>{line}</li>
                        ),
                      )}
                    </ul>
                  ) : null}
                </div>
              );
            })}
          </div>

          {insights.recommendations.length > 0 ? (
            <div className={`${panelClass} p-4`}>
              <div className="text-sm font-semibold text-[color:var(--ink)] dark:text-white">
                Suggested next actions
              </div>
              <ul className={`mt-2 list-disc space-y-1 pl-5 text-sm ${mutedClass}`}>
                {insights.recommendations.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
