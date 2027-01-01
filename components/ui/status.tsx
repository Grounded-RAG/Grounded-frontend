import { Badge } from "@/components/ui/badge";
import type {
  Citation,
  ConfidenceLabel,
  DocumentStatus,
  IngestionJobStatus,
  SupportSummary,
  UserFacingMode,
  VerificationStatus,
} from "@/lib/types";

export function ModeBadge({ mode }: { mode: UserFacingMode }) {
  const config: Record<UserFacingMode, { label: string; tone: "accent" | "success" | "warn" | "neutral" }> = {
    auto: { label: "Auto", tone: "accent" },
    instant: { label: "Instant", tone: "accent" },
    thinking: { label: "Thinking", tone: "warn" },
    verified: { label: "Verified", tone: "neutral" },
  };
  const { label, tone } = config[mode];
  return <Badge tone={tone} dot>{label}</Badge>;
}

export function ConfidenceBadge({ label, score }: { label: ConfidenceLabel; score?: number }) {
  const tone = label === "high" ? "success" : label === "medium" ? "warn" : "danger";
  return (
    <Badge tone={tone} dot>
      {score !== undefined ? `${Math.round(score * 100)}%` : label} confidence
    </Badge>
  );
}

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  return (
    <Badge tone={status === "passed" ? "success" : "warn"} dot>
      {status === "passed" ? "Checks passed" : "Needs review"}
    </Badge>
  );
}

const supportConfig: Record<SupportSummary, { label: string; tone: "success" | "warn" | "danger" }> = {
  grounded: { label: "Cited answer", tone: "success" },
  partial: { label: "Partial support", tone: "warn" },
  insufficient: { label: "No supported answer", tone: "danger" },
};

export function supportStatus(support: SupportSummary, reasons: string[], citationCount: number) {
  if (reasons.includes("SOURCE_PREVIEW_ONLY")) return { label: "Source preview, not a checked answer", tone: "warn" as const };
  if (citationCount > 0) return supportConfig[support];
  if (reasons.includes("INSUFFICIENT_SUPPORT") || reasons.includes("NO_GROUNDED_EVIDENCE")) {
    return { label: "Not found in your documents", tone: "danger" as const };
  }
  return supportConfig.insufficient;
}

export function citationPlace({ page_start, page_end, chunk_index }: Citation) {
  if (!page_start) return `Passage ${chunk_index + 1}`;
  return page_end && page_end !== page_start ? `Pages ${page_start}–${page_end}` : `Page ${page_start}`;
}

export function SupportBadge({ support, reasons, citationCount }: { support: SupportSummary; reasons: string[]; citationCount: number }) {
  const { label, tone } = supportStatus(support, reasons, citationCount);
  return <Badge tone={tone} dot>{label}</Badge>;
}

export function DocumentStatusBadge({ status }: { status: DocumentStatus | IngestionJobStatus }) {
  const tone =
    status === "indexed"
      ? "success"
      : status === "failed"
        ? "danger"
        : status === "running" || status === "processing"
          ? "warn"
          : "neutral";
  return <Badge tone={tone} dot>{status}</Badge>;
}
