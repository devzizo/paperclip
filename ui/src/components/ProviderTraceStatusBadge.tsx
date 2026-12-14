import type { ProviderTraceMetadata } from "@paperclipai/shared";
import { Bug, CircleOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { t as i18nT } from "@/i18n";

export function runRequestedProviderTrace(
  contextSnapshot: Record<string, unknown> | null | undefined,
) {
  if (!contextSnapshot) return false;
  const debug = contextSnapshot.debug;
  return (
    typeof debug === "object" &&
    debug !== null &&
    !Array.isArray(debug) &&
    (debug as Record<string, unknown>).providerTrace === "raw"
  );
}

export function ProviderTraceStatusBadge({
  trace,
  requested = false,
  showOff = false,
  className,
}: {
  trace?: ProviderTraceMetadata | null;
  requested?: boolean;
  showOff?: boolean;
  className?: string;
}) {
  const status = trace?.status;
  const expired = trace
    ? new Date(trace.expiresAt).getTime() <= Date.now()
    : false;
  const label = expired
    ? i18nT("s.0fcc9ebc8a")
    : status === "capturing"
      ? i18nT("s.35299185b1")
      : status === "complete"
        ? i18nT("s.e97e8bd301")
        : status === "incomplete"
          ? i18nT("s.d2bdaa120d")
          : status === "truncated"
            ? i18nT("s.f33652e898")
            : status === "expired"
              ? i18nT("s.0fcc9ebc8a")
              : status === "deleted"
                ? i18nT("s.4a621d4021")
                : requested
                  ? i18nT("s.5c3cc417c2")
                  : showOff
                    ? i18nT("s.14f949fb68")
                    : null;
  if (!label) return null;
  const warning =
    status === "incomplete" ||
    status === "truncated" ||
    status === "expired" ||
    status === "deleted" ||
    expired;
  const Icon = label === "Trace off" ? CircleOff : Bug;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-(length:--text-micro) font-medium",
        label === "Trace off" || label === "Trace deleted" || label === "Trace expired"
          ? "border-border bg-background text-muted-foreground"
          : warning
            ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
            : "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200",
        className,
      )}
      title={
        trace
          ? i18nT("s.8429ba927b", { frameCount: trace.frameCount, byteCount: trace.byteCount, v2: new Date(trace.expiresAt).toLocaleString() })
          : requested
            ? i18nT("s.c3fa0d12c2")
            : i18nT("s.158df710bf")
      }
    >
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}
