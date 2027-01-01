import { Card, CardHeader } from "@/components/ui/card";
import { citationPlace, ModeBadge, SupportBadge, VerificationBadge } from "@/components/ui/status";
import type { Run } from "@/lib/types";

const reasonLabels: Record<string, string> = {
  NO_GROUNDED_EVIDENCE: "No grounded evidence was found in the attached datasets.",
  INSUFFICIENT_SUPPORT: "Available sources only partially support this answer.",
  LOW_CONFIDENCE_SUPPORT: "A legacy ranking score triggered this downgrade. That score was not a calibrated measure of factual support.",
  QUERY_REQUIRES_CLARIFICATION: "The question needs more context before a reliable answer can be produced.",
  SOURCE_PREVIEW_ONLY: "No language model is connected, so these are source passages, not a checked answer.",
  INSUFFICIENT_QUERY_ALIGNMENT: "Retrieved evidence does not align cleanly with the question.",
};

export function TrustPanel({ run }: { run: Run }) {
  return (
    <Card variant="glass">
      <CardHeader title="Trust review" eyebrow="Grounding" />

      {/* Report source/verification outcomes, not an uncalibrated percentage. */}
      <div className="flex items-start gap-4">
        <div className="flex flex-1 flex-wrap gap-1.5">
          <SupportBadge support={run.support_summary} reasons={run.degraded_reasons} citationCount={run.citations.length} />
          <VerificationBadge status={run.verification_status} />
          {run.selected_mode && <ModeBadge mode={run.selected_mode} />}
        </div>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">Citations show the source passages used. Checks are not a probability that every claim is correct.</p>

      {/* Details */}
      <dl className="mt-5 grid gap-4 text-sm">
        <div>
          <dt className="font-medium text-muted-foreground">Routing reason</dt>
          <dd className="mt-1 leading-relaxed text-foreground/80">{run.routing_reason}</dd>
        </div>

        <div>
          <dt className="font-medium text-muted-foreground">
            Citations ({run.citations.length})
          </dt>
          <dd className="mt-2 space-y-2">
            {run.citations.length ? (
              run.citations.map((citation) => (
                <blockquote
                  className="rounded-xl border border-border/30 bg-secondary/30 p-3 text-sm leading-relaxed text-foreground/75"
                  key={citation.citation_id}
                >
                  <span className="mr-1.5 text-muted-foreground">❝</span>
                  {citation.quote}
                  <span className="ml-1 text-[10px] text-muted-foreground">
                    — {citationPlace(citation)}
                  </span>
                </blockquote>
              ))
            ) : (
              <span className="text-muted-foreground/70">
                No citations were available for this run.
              </span>
            )}
          </dd>
        </div>

        {run.degraded_reasons.length > 0 && (
          <div>
            <dt className="font-medium text-amber-600 dark:text-amber-400">Degraded reasons</dt>
            <dd className="mt-2 space-y-2">
              {run.degraded_reasons.map((reason) => (
                <p
                  className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-sm text-amber-700 dark:text-amber-300/90"
                  key={reason}
                >
                  {reasonLabels[reason] ?? reason}
                </p>
              ))}
            </dd>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 rounded-xl border border-border/20 bg-secondary/20 p-3">
          <TrustRow label="Provider" value={run.generator_provider} />
          <TrustRow label="Effective tier" value={run.effective_tier} />
          <TrustRow label="Latency" value={`${run.total_latency_ms}ms`} />
          <TrustRow
            label="Fallback"
            value={run.provider_fallback_used ? `from ${run.provider_fallback_from}` : "None"}
          />
        </div>
      </dl>
    </Card>
  );
}

function TrustRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium text-foreground">{value}</dd>
    </div>
  );
}
