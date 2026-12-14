import type { ReactNode } from "react";
import type { ResponsibilityMetricDirection, ResponsibilityMetricKind } from "@paperclipai/shared";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  describeDraftStatusRule,
  METRIC_DIRECTION_OPTIONS,
  METRIC_KIND_OPTIONS,
  type BarDraft,
  type BarField,
} from "@/lib/responsibilities";
import { t as i18nT } from "@/i18n";

function Field({
  label,
  hint,
  optional,
  error,
  children,
}: {
  label: string;
  hint?: string;
  optional?: boolean;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-sm">
      <span className="font-medium text-foreground">
        {label}
        {optional ? <span className="font-normal text-muted-foreground">{" "}{i18nT("s.b16c7ac6fa")}</span> : null}
      </span>
      {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
      {children}
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
    </label>
  );
}

/**
 * The bar of a responsibility: the sentence, the kind of measure (its
 * template), what is measured and that template's own inputs (a direction and
 * target, a low and a high bound, or nothing for a yes or no), and
 * (optionally) a current reading, with one line on how status will be read.
 * Shared by adding a responsibility, adjusting a proposal and editing the bar.
 */
export function ResponsibilityBarFields({
  draft,
  onChange,
  missing,
  invalid,
  problems,
  showCurrent = false,
}: {
  draft: BarDraft;
  onChange: (next: BarDraft) => void;
  /** Required fields left blank, shown once the person tries to save. */
  missing?: ReadonlySet<BarField>;
  /** Number fields that are not numbers, or break the template's rules. */
  invalid?: ReadonlySet<BarField>;
  /** What is wrong with an invalid field, when it is more than "Enter a number". */
  problems?: Partial<Record<BarField, string>>;
  showCurrent?: boolean;
}) {
  const set = (patch: Partial<BarDraft>) => onChange({ ...draft, ...patch });
  const errorFor = (field: BarField, required: string) =>
    missing?.has(field) ? required : invalid?.has(field) ? problems?.[field] ?? i18nT("s.44f5c8f5eb") : null;
  const kind = draft.metricKind;
  const template = METRIC_KIND_OPTIONS.find((option) => option.value === kind);
  const rule = describeDraftStatusRule(draft);
  const numberInput = (field: "metricTarget" | "metricLow" | "metricHigh", placeholder: string) => (
    <Input
      inputMode="decimal"
      value={draft[field]}
      placeholder={placeholder}
      aria-invalid={missing?.has(field) || invalid?.has(field) || undefined}
      onChange={(event) => set({ [field]: event.target.value })}
    />
  );
  const unitField = (
    <Field label={i18nT("s.f6b935ab33")} optional>
      <Input
        value={draft.metricUnit}
        maxLength={40}
        placeholder={kind === "range" ? i18nT("s.33527c2d01") : i18nT("s.2032754fc2")}
        onChange={(event) => set({ metricUnit: event.target.value })}
      />
    </Field>
  );
  const directionField = (
    <Field label={i18nT("s.b46f6497d1")}>
      <NativeSelect
        value={draft.metricDirection}
        aria-label={i18nT("s.b46f6497d1")}
        onChange={(event) => set({ metricDirection: event.target.value as ResponsibilityMetricDirection })}
      >
        {METRIC_DIRECTION_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </NativeSelect>
    </Field>
  );
  return (
    <div className="flex flex-col gap-4">
      <Field
        label={i18nT("s.490975fc6b")}
        hint={i18nT("s.0269742c59")}
        error={errorFor("standard", "Describe the bar")}
      >
        <Textarea
          rows={2}
          value={draft.standard}
          placeholder={i18nT("s.365880444a")}
          aria-invalid={missing?.has("standard") || undefined}
          onChange={(event) => set({ standard: event.target.value })}
        />
      </Field>
      <Field label={i18nT("s.4a0c0ae629")} hint={template?.summary}>
        <NativeSelect
          value={kind}
          aria-label={i18nT("s.4a0c0ae629")}
          onChange={(event) => set({ metricKind: event.target.value as ResponsibilityMetricKind, metricCurrent: "" })}
        >
          {METRIC_KIND_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </NativeSelect>
      </Field>
      <Field
        label={kind === "yes_no" ? i18nT("s.891ad40b28") : i18nT("s.968967f9ad")}
        error={errorFor("metricName", kind === "yes_no" ? "Say what should be true" : "Name what you measure")}
      >
        <Input
          value={draft.metricName}
          maxLength={200}
          placeholder={kind === "yes_no" ? i18nT("s.28cc89e924") : kind === "range" ? i18nT("s.3c6fb0d69d") : i18nT("s.83cf25197c")}
          aria-invalid={missing?.has("metricName") || undefined}
          onChange={(event) => set({ metricName: event.target.value })}
        />
      </Field>
      {kind === "volume" ? (
        <div className="grid gap-4 sm:grid-cols-3">
          {directionField}
          <Field label={i18nT("s.61ad50a9b9")} error={errorFor("metricTarget", "Set a target")}>{numberInput("metricTarget", "e.g. 20")}</Field>
          {unitField}
        </div>
      ) : kind === "percentage" ? (
        <div className="grid gap-4 sm:grid-cols-3">
          {directionField}
          <Field label={i18nT("s.96d74f7ff3")} error={errorFor("metricTarget", "Set a target")}>{numberInput("metricTarget", "e.g. 90")}</Field>
        </div>
      ) : kind === "range" ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={i18nT("s.a124947cbd")} error={errorFor("metricLow", "Set the low bound")}>{numberInput("metricLow", "e.g. 12")}</Field>
          <Field label={i18nT("s.b1a5954a48")} error={errorFor("metricHigh", "Set the high bound")}>{numberInput("metricHigh", "e.g. 24")}</Field>
          {unitField}
        </div>
      ) : null}
      {rule ? <p className="text-xs text-muted-foreground" data-testid="bar-status-rule">{rule}.</p> : null}
      {showCurrent ? (
        kind === "yes_no" ? (
          <Field label={i18nT("s.5d5dbfb351")} optional hint={i18nT("s.baaf94b876")}>
            <NativeSelect
              value={draft.metricCurrent}
              aria-label={i18nT("s.5d5dbfb351")}
              onChange={(event) => set({ metricCurrent: event.target.value })}
            >
              <option value="">{i18nT("s.72369ab6e1")}</option>
              <option value="yes">{i18nT("s.5397e0583f")}</option>
              <option value="no">{i18nT("s.816c52fd2b")}</option>
            </NativeSelect>
          </Field>
        ) : (
          <Field
            label={i18nT("s.5d5dbfb351")}
            optional
            hint={i18nT("s.963f7e19e8")}
            error={errorFor("metricCurrent", "")}
          >
            <Input
              inputMode="decimal"
              value={draft.metricCurrent}
              placeholder={kind === "percentage" ? "e.g. 85" : "e.g. 9"}
              aria-invalid={invalid?.has("metricCurrent") || undefined}
              onChange={(event) => set({ metricCurrent: event.target.value })}
            />
          </Field>
        )
      ) : null}
    </div>
  );
}
