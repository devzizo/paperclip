import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { brandChipBadge, type BrandChipColor } from "@/lib/status-colors";
import { t as i18nT } from "@/i18n";

/**
 * The load-bearing visual grammar for the built-in bundle status panel
 * (Reflection Coach — [PAP-13099], ux-spec §4). Each variant double-encodes
 * state as glyph + word + color so it never relies on color alone
 * (WCAG 1.4.1). Colors route through the shared `brandChipBadge` families — no
 * bespoke tints are minted here (ux-spec §10).
 *
 * A single resource shows at most one readiness chip and at most one drift
 * chip; when both a readiness problem and a drift state coexist, the caller
 * suppresses the drift chip until readiness is `ready` (ux-spec §4).
 */
export type ResourceStatusVariant =
  | "ready"
  | "needs_setup"
  | "missing"
  | "error"
  | "update_available"
  | "drifted"
  | "schedule_off"
  | "schedule_on"
  | "pending_approval"
  | "proposal_pending";

interface VariantSpec {
  color: BrandChipColor;
  glyph: string;
  label: string;
  title: string;
}

const VARIANTS: Record<ResourceStatusVariant, VariantSpec> = {
  ready: { color: "green", glyph: "●", get label() { return i18nT("s.20c7c5522f"); }, title: "Materialized and matches the shipped default" },
  needs_setup: { color: "amber", glyph: "⚠", get label() { return i18nT("s.522ebae4c4"); }, title: "Present but not usable yet" },
  missing: { color: "amber", glyph: "⚠", get label() { return i18nT("s.92185dc52f"); }, title: "Expected resource absent; reconcile will recreate it" },
  error: { color: "red", glyph: "✕", get label() { return i18nT("s.7f2f6a15cf"); }, title: "Failed to load or reconcile" },
  update_available: {
    color: "blue",
    glyph: "↑",
    get label() { return i18nT("s.21f1865b4f"); },
    title: "Unedited — a newer shipped default can be applied",
  },
  drifted: {
    color: "gray",
    glyph: "✎",
    get label() { return i18nT("s.3284b46e25"); },
    title: "You've edited this; your changes are kept, not overwritten",
  },
  schedule_off: {
    color: "gray",
    glyph: "◌",
    get label() { return i18nT("s.5f6c9af531"); },
    title: "No background work runs until you enable it — costs zero tokens",
  },
  schedule_on: { color: "green", glyph: "●", get label() { return i18nT("s.158f3da592"); }, title: "Runs on the weekly schedule" },
  pending_approval: {
    color: "amber",
    glyph: "⚠",
    get label() { return i18nT("s.25d1b4bbf1"); },
    title: "Waiting on hire approval before it can run",
  },
  proposal_pending: {
    color: "blue",
    glyph: "↑",
    get label() { return i18nT("s.968d096dff"); },
    title: "A proposed update is waiting for your review",
  },
};

export function ResourceStatusChip({
  variant,
  label,
  compact = false,
  className,
}: {
  variant: ResourceStatusVariant;
  /** Override the default label (e.g. "Weekly · Mon 09:00 UTC"). */
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  const spec = VARIANTS[variant];
  return (
    <Badge
      variant="outline"
      className={cn(
        brandChipBadge[spec.color],
        "font-medium",
        compact && "px-1.5 py-0 text-(length:--text-nano)",
        className,
      )}
      title={spec.title}
    >
      <span aria-hidden="true">{spec.glyph}</span>
      {label ?? spec.label}
    </Badge>
  );
}
