import { useState } from "react";
import {
  CircleCheck,
  CircleAlert,
  TriangleAlert,
  Loader2,
  Play,
  ChevronRight,
} from "lucide-react";
import type { AdapterEnvironmentTestResult } from "@paperclipai/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { t as i18nT } from "@/i18n";
export type TestState = "idle" | "running" | "pass" | "fail";

const copy = {
  idle: {
    get title() { return i18nT("s.9b29dac176"); },
    get description() { return i18nT("s.b3cdd7e523"); },
    get action() { return i18nT("s.6ecaed9686"); },
  },
  running: {
    get title() { return i18nT("s.10f0d415e2"); },
    get description() { return i18nT("s.f5c9b8e0fd"); },
    get action() { return i18nT("s.95c4564a94"); },
  },
  pass: {
    get title() { return i18nT("s.2d21061576"); },
    get description() { return i18nT("s.e8eb39dedf"); },
    get action() { return i18nT("s.2c64589be2"); },
  },
  warn: {
    get title() { return i18nT("s.2690770bb8"); },
    get description() { return i18nT("s.e92b4ba703"); },
    get action() { return i18nT("s.2c64589be2"); },
  },
  fail: {
    get title() { return i18nT("s.a7e76fb964"); },
    get description() { return i18nT("s.f189022abb"); },
    get action() { return i18nT("s.014c522844"); },
  },
} as const;

const prerequisiteCopy = {
  idle: { get title() { return i18nT("s.d056fc1a3a"); }, get description() { return i18nT("s.70bf1eb1a9"); }, get action() { return i18nT("s.fade1338cd"); } },
  running: { get title() { return i18nT("s.e9d2e800c9"); }, get description() { return i18nT("s.fb034c6cf2"); }, get action() { return i18nT("s.820d6004b0"); } },
  pass: { get title() { return i18nT("s.b83bf41225"); }, get description() { return i18nT("s.c74978a748"); }, get action() { return i18nT("s.e185048ce3"); } },
  warn: { get title() { return i18nT("s.3e58c0d0b0"); }, get description() { return i18nT("s.b2feb0fc66"); }, get action() { return i18nT("s.e185048ce3"); } },
  fail: { get title() { return i18nT("s.78c87d6c2c"); }, get description() { return i18nT("s.fb75dab3a3"); }, get action() { return i18nT("s.9141badf3f"); } },
} as const;

function RuntimeTestDetails({
  state,
  checks,
  defaultOpen,
}: {
  state: TestState | "warn";
  checks: AdapterEnvironmentTestResult["checks"];
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className={cn(
        "group border-t",
        state === "warn"
          ? "border-(--status-task-todo)/30"
          : state === "fail"
            ? "border-destructive/30"
            : "border-border",
      )}
    >
      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-4 py-2.5 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <ChevronRight
          aria-hidden="true"
          className="size-3 transition-transform group-open:rotate-90"
        />{i18nT("s.bcfd44e513")}</summary>
      <ul className="space-y-3 px-4 pb-4">
        {checks.map((check) => (
          <li
            key={check.code}
            className="flex gap-2 text-xs leading-relaxed"
          >
            {check.level === "error" ? (
              <CircleAlert
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0 text-destructive"
              />
            ) : check.level === "warn" ? (
              <TriangleAlert
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0 text-(--status-task-icon-todo)"
              />
            ) : (
              <CircleCheck
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
              />
            )}
            <div className="min-w-0 space-y-1">
              <p className="break-words text-foreground">{check.message}</p>
              {check.detail && (
                <p className="break-all text-muted-foreground">
                  {check.detail}
                </p>
              )}
              {check.hint && (
                <p className="text-muted-foreground">{check.hint}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function RuntimeTestCard({
  state,
  result,
  error,
  onTest,
  disabled = false,
  variant = "connection",
  metadataOnly = false,
  tone = "card",
}: {
  state: TestState | "warn";
  result: AdapterEnvironmentTestResult | null;
  error?: string | null;
  onTest: () => void;
  disabled?: boolean;
  variant?: "connection" | "prerequisites";
  metadataOnly?: boolean;
  tone?: "card" | "tile";
}) {
  const missingRuntime = state === "fail"
    ? result?.checks.find(check => check.code === "acpx_runtime_package_missing")
    : undefined;
  const content = missingRuntime
    ? { ...copy.fail, title: "Runtime missing", description: missingRuntime.message }
    : (variant === "prerequisites" ? prerequisiteCopy : copy)[state];
  const description = metadataOnly && state === "idle"
    ? i18nT("s.246b26b4ae")
    : metadataOnly && state === "running"
      ? i18nT("s.f307833468")
      : content.description;
  const Icon =
    state === "running"
      ? Loader2
      : state === "pass"
        ? CircleCheck
        : state === "warn"
          ? TriangleAlert
          : state === "fail"
            ? CircleAlert
            : Play;
  return (
    <section
      aria-label={i18nT("s.a614f20a7f")}
      data-agent-tile={tone === "tile" ? "" : undefined}
      className={cn(
        "rounded-lg",
        state === "warn"
          ? "border border-(--status-task-todo)/40 bg-(--status-task-todo)/10"
          : state === "fail"
            ? "border border-destructive/40 bg-destructive/5"
            : tone === "tile"
              ? "bg-(--agent-detail-tile)"
              : "border border-border bg-card",
      )}
    >
      <div className={cn("flex items-start gap-3 sm:items-center", tone === "tile" ? "p-(--agent-detail-module-inset)" : "p-4")}>
        <span
          aria-hidden="true"
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full",
            state === "pass"
              ? "bg-(--status-task-done)/15 text-(--status-task-icon-done)"
              : state === "warn"
                ? "bg-(--status-task-todo)/15 text-(--status-task-icon-todo)"
                : state === "fail"
                  ? "bg-destructive/15 text-destructive"
                  : "bg-muted text-muted-foreground",
          )}
        >
          <Icon
            className={cn(
              "size-4",
              state === "running" && "animate-spin motion-reduce:animate-none",
            )}
          />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role={state === "fail" ? "alert" : "status"}
            aria-atomic="true"
            className="min-w-0 space-y-1"
          >
            <h3 className="text-sm font-medium">{content.title}</h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {state === "fail" && error ? error : description}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 self-start sm:self-center"
            disabled={disabled || state === "running"}
            onClick={onTest}
          >
            {content.action}
          </Button>
        </div>
      </div>
      {result && result.checks.length > 0 && (
        <RuntimeTestDetails
          key={`${state}:${result.testedAt}`}
          state={state}
          checks={result.checks}
          defaultOpen={state === "warn" || state === "fail"}
        />
      )}
    </section>
  );
}
