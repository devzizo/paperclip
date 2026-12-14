import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { SUBSCRIPTION_CURRENCIES, centsToUsd, usdToCents, type SubscriptionAccountReport, type SubscriptionCostReport, type SubscriptionUsage } from "@paperclipai/shared";
import { subscriptionsApi } from "../api/subscriptions";
import { cn, formatCents, formatDateTime, formatTokens, providerDisplayName } from "../lib/utils";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Card } from "./ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { t as i18nT } from "@/i18n";

export function subscriptionMoney(cents: string, currency: string) {
  return currency === "USD" ? formatCents(Number(cents))
    : new Intl.NumberFormat(undefined, { style: "currency", currency, currencyDisplay: "code" }).format(Number(cents) / 100);
}

export function SubscriptionTokenUsage({ usage }: { usage: SubscriptionUsage }) {
  return <span className="font-mono text-xs text-muted-foreground">
    {formatTokens(usage.inputTokens + usage.cachedInputTokens)}{" "}{i18nT("s.1571e1d5ed")}{" "}{formatTokens(usage.outputTokens)}{" "}{i18nT("s.f4800df8d1")}{usage.cachedInputTokens > 0 && <span className="block">{formatTokens(usage.cachedInputTokens)}{" "}{i18nT("s.daa348bac1")}</span>}
  </span>;
}

function SubscriptionEditor({ account, accounts, companyId, onDone }: {
  account: SubscriptionAccountReport; accounts: SubscriptionAccountReport[]; companyId: string; onDone: () => void;
}) {
  const [plan, setPlan] = useState(account.price.plan);
  const [amount, setAmount] = useState(account.price.amountCents == null ? "" : centsToUsd(account.price.amountCents).replace(/\.?0+$/, ""));
  const [currency, setCurrency] = useState(account.price.currency);
  const [cadence, setCadence] = useState(account.price.cadence);
  const [status, setStatus] = useState(account.price.status);
  const [targetId, setTargetId] = useState("");
  const save = useMutation({ mutationFn: () => subscriptionsApi.update(companyId, account.id, {
    expectedRevision: account.price.revision, plan, amountCents: amount.trim() ? usdToCents(amount.trim()) : null,
    currency: currency as typeof SUBSCRIPTION_CURRENCIES[number], cadence, status,
  }), onSuccess: onDone });
  const link = useMutation({ mutationFn: () => subscriptionsApi.link(companyId, account.id, targetId, account.price.revision,
    accounts.find(row => row.id === targetId)!.price.revision), onSuccess: onDone });
  const targets = accounts.filter(row => row.id !== account.id && row.provider === account.provider && row.canEdit);
  const busy = save.isPending || link.isPending;
  const selectClass = "h-9 rounded-md border border-input bg-background px-3 text-sm";
  return <div className="space-y-5">
    <form className="space-y-4" onSubmit={event => { event.preventDefault(); save.mutate(); }}>
      <div className="space-y-2"><Label htmlFor="subscription-plan">{i18nT("s.ae2f98a099")}</Label><Input id="subscription-plan" value={plan} onChange={event => setPlan(event.target.value)} required maxLength={100} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="subscription-price">{i18nT("s.85f00ddc80")}</Label><Input id="subscription-price" type="number" min="0" step="any" value={amount} placeholder={i18nT("s.bc7819b34f")} onChange={event => setAmount(event.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="subscription-currency">{i18nT("s.e070de2244")}</Label><select id="subscription-currency" className={selectClass} value={currency} onChange={event => setCurrency(event.target.value)}>{SUBSCRIPTION_CURRENCIES.map(code => <option key={code}>{code}</option>)}</select></div>
        <div className="space-y-2"><Label htmlFor="subscription-cadence">{i18nT("s.763fe55e43")}</Label><select id="subscription-cadence" className={selectClass} value={cadence} onChange={event => setCadence(event.target.value as typeof cadence)}><option value="month">{i18nT("s.d31edb7b8a")}</option><option value="year">{i18nT("s.60000f6819")}</option></select></div>
        <div className="space-y-2"><Label htmlFor="subscription-status">{i18nT("s.e81a151bd0")}</Label><select id="subscription-status" className={selectClass} value={status} onChange={event => setStatus(event.target.value as typeof status)}><option value="active">{i18nT("s.a733b809d2")}</option><option value="ended">{i18nT("s.233f17d10f")}</option><option value="excluded">{i18nT("s.8a33ba3b90")}</option></select></div>
      </div>
      <p className="text-xs text-muted-foreground">{i18nT("s.5a725cf665")}</p>
      {save.error && <p role="alert" className="text-sm text-destructive">{i18nT("s.b670392f3c")}</p>}
      <div className="flex items-center justify-between"><Button type="button" variant="ghost" disabled={busy} onClick={onDone}>{i18nT("s.77dfd2135f")}</Button><Button type="submit" disabled={busy}>{save.isPending ? i18nT("s.56a2285c5b") : i18nT("s.6a897ddb18")}</Button></div>
    </form>
    {targets.length > 0 && <div className="space-y-2 border-t border-border pt-4">
      <Label htmlFor="subscription-link">{i18nT("s.91ab1fda04")}</Label>
      <select id="subscription-link" className={cn(selectClass, ANALYTICS_MASK_CLASS)} value={targetId} onChange={event => setTargetId(event.target.value)}><option value="">{i18nT("s.dc4922c6ab")}</option>{targets.map(row => <option key={row.id} value={row.id}>{row.name} · {row.price.plan}</option>)}</select>
      <p className="text-xs text-muted-foreground">{i18nT("s.c22c7d67eb")}</p>
      {link.error && <p role="alert" className="text-sm text-destructive">{i18nT("s.62e1fcbbb7")}</p>}
      <Button type="button" variant="outline" disabled={!targetId || busy} onClick={() => link.mutate()}>{i18nT("s.e90bf0bd6b")}</Button>
    </div>}
  </div>;
}

export function SubscriptionCostCard({ companyId, report, error, onChanged }: {
  companyId: string; report?: SubscriptionCostReport; error?: unknown; onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SubscriptionAccountReport | null>(null);
  const closeEditor = () => { setEditing(null); onChanged(); };
  const known = report?.monthlyTotals.length;
  const estimatedCount = report?.monthlyTotals.reduce((sum, total) => sum + total.estimatedCount, 0) ?? 0;
  return <>
    <Card className="block p-4">
      <div className="text-(length:--text-micro) uppercase tracking-(--tracking-eyebrow) text-muted-foreground">{i18nT("s.5697fd85ad")}</div>
      <div className="mt-2 font-mono text-2xl font-semibold tabular-nums">
        {known ? report!.monthlyTotals.map(total => <div key={total.currency}>{subscriptionMoney(total.amountCents, total.currency)}<span className="text-sm font-normal">/month</span></div>) : report && report.activeCount === 0 && report.accounts.length > 0 ? i18nT("s.72fb6cccea") : "—"}
      </div>
      <div className="mt-1 space-y-1 text-xs text-muted-foreground">
        {report ? <>
          {estimatedCount > 0 && <div><Badge variant="outline" className="font-normal text-muted-foreground">{estimatedCount < report.activeCount - report.unknownPriceCount ? i18nT("s.24affbf302") : i18nT("s.ae64c7cf8d")}</Badge></div>}
          {report.unknownPriceCount > 0 && !!known && <div>{i18nT("s.fe1cb61f14")}</div>}
          <div>{report.accounts.length === 0 ? i18nT("s.a9aae0d3d4") : <>{report.activeCount}{" "}{i18nT("s.2bb6b986c5")}{" "}{report.activeCount === 1 ? i18nT("s.dc917a7753") : i18nT("s.9bbb0db0d9")}{report.unknownPriceCount > 0 && ` · ${report.unknownPriceCount} ${report.unknownPriceCount === 1 ? i18nT("s.2097c33723") : i18nT("s.d4036891c1")} unknown`}</>}</div>
          {report.accounts.length > 0 && <div>{i18nT("s.84f8d5eb2e")}</div>}
          {report.unidentifiedAccountCount > 0 && <div>{report.unidentifiedAccountCount}{" "}{i18nT("s.8a1d05b1c9")}{" "}{report.unidentifiedAccountCount === 1 ? i18nT("s.428e2013b9") : i18nT("s.ff223c4589")}</div>}
          <SubscriptionTokenUsage usage={report.subscription} />
        </> : error ? <div>{i18nT("s.9a4c1079dd")}</div> : <div>{i18nT("s.efb3c89c1a")}</div>}
        {report && error ? <div>{i18nT("s.cf46f458c6")}</div> : null}
      </div>
      <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setOpen(true)} disabled={!report}>{i18nT("s.badd385121")}</Button>
    </Card>
    <Dialog open={open} onOpenChange={value => { setOpen(value); if (!value) setEditing(null); }}>
      <DialogContent className="max-h-(--sz-80vh) overflow-y-auto sm:max-w-3xl">
        <DialogHeader><DialogTitle>{editing ? i18nT("s.2944f80000") : i18nT("s.5697fd85ad")}</DialogTitle><DialogDescription>{i18nT("s.18e760cf66")}</DialogDescription></DialogHeader>
        {editing ? <SubscriptionEditor key={editing.id} companyId={companyId} account={editing} accounts={report?.accounts ?? []} onDone={closeEditor} /> : <div className="space-y-4">
          {report?.accounts.length === 0 && <p className="text-sm text-muted-foreground">{i18nT("s.71fde41fc6")}</p>}
          {report?.accounts.map(account => <div key={account.id} className="space-y-2 border-b border-border pb-4 last:border-0">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className={ANALYTICS_MASK_CLASS}><div className="font-medium">{account.name}</div><div className="text-xs text-muted-foreground">{account.shared ? i18nT("s.50d0d8dd11") : account.ownerName ?? (account.ownerUserId ? i18nT("s.75b770365e") : i18nT("s.de611d3f63"))} · {providerDisplayName(account.provider)} · {account.price.plan}</div></div>
              <div className="text-end"><div className="font-mono">{account.price.status !== "active" ? account.price.status === "ended" ? i18nT("s.90303d8df2") : i18nT("s.9804952bb3") : account.price.monthlyCents == null ? i18nT("s.7a635615e0") : `${subscriptionMoney(account.price.monthlyCents, account.price.currency)}/month`}</div><div className="text-xs text-muted-foreground">{account.price.source === "catalog" ? i18nT("s.0ca8e4965e") : account.price.source === "user" ? i18nT("s.276725ea5e") : ""}{account.price.cadence === "year" ? i18nT("s.52b93dddec") : ""}</div></div>
            </div>
            <SubscriptionTokenUsage usage={account.usage} />
            {Number(account.usage.costCents) > 0 && <div className="text-xs text-muted-foreground">{formatCents(Number(account.usage.costCents))}{" "}{i18nT("s.611bffe6ee")}</div>}
            {account.agents.length > 0 && <div className="text-xs text-muted-foreground">{i18nT("s.f5060abc58")}{" "}{account.agents.map(agent => agent.name).join(", ")}</div>}
            {!account.identityVerified && <p className="text-xs text-muted-foreground">{i18nT("s.b1c208db37")}</p>}
            {account.observedAt && <div className="text-xs text-muted-foreground">{i18nT("s.86f8c5e878")}{" "}{formatDateTime(account.observedAt)}{account.refreshStatus === "unavailable" ? i18nT("s.171d5adfcb") : ""}</div>}
            {account.refreshStatus === "unavailable" && !account.observedAt && <p className="text-xs text-muted-foreground">{i18nT("s.56f6fbc640")}</p>}
            {account.canEdit && <div><Button variant="outline" size="sm" onClick={() => setEditing(account)}>{i18nT("s.9a2ebfccb8")}</Button></div>}
          </div>)}
          {!!report?.unattributedSubscription.eventCount && <p className="text-xs text-muted-foreground">{i18nT("s.595fbdb17f")}</p>}
          <p className="text-xs text-muted-foreground">{i18nT("s.a3e0825aa3")}</p>
        </div>}
      </DialogContent>
    </Dialog>
  </>;
}
