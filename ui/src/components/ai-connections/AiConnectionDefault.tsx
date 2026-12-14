import { useState } from "react";
import { Crown, Loader2 } from "lucide-react";
import type { AiManagedConnectionSummary } from "@paperclipai/shared";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AI_PROVIDERS } from "./model";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { t as i18nT } from "@/i18n";

export function AiDefaultCrown({ account }: { account: Pick<AiManagedConnectionSummary, "provider"> }) {
  const [open, setOpen] = useState(false);
  const label = i18nT("s.0d8c566bba", { name: AI_PROVIDERS[account.provider].name });
  return <Tooltip open={open} onOpenChange={setOpen}>
    <TooltipTrigger asChild>
      <button type="button" aria-label={label} className="shrink-0 rounded-sm text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={event => { event.preventDefault(); setOpen(true); }}>
        <Crown className="size-4" aria-hidden="true" />
      </button>
    </TooltipTrigger>
    <TooltipContent className={ANALYTICS_MASK_CLASS}>{label}</TooltipContent>
  </Tooltip>;
}

export function AiDefaultMenuItem({ account, pending, onSelect }: {
  account: AiManagedConnectionSummary; pending: boolean; onSelect: () => void;
}) {
  const provider = AI_PROVIDERS[account.provider].name;
  const reason = account.unavailableReason ?? (account.status !== "connected" ? "Reconnect this account before making it your default." : null);
  return <DropdownMenuItem disabled={account.isDefault || pending || Boolean(reason)} onSelect={onSelect}>
    {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Crown aria-hidden="true" />}
    <span className="flex min-w-0 flex-col gap-1">
      <span>{account.isDefault ? i18nT("s.b9069be6e4", { provider: provider }) : i18nT("s.e13451ffc7", { provider: provider })}</span>
      {!account.isDefault && reason && <span className="text-xs text-muted-foreground">{reason}</span>}
    </span>
  </DropdownMenuItem>;
}

export function AiDefaultError({ provider, pending, onRetry }: {
  provider: string; pending: boolean; onRetry: () => void;
}) {
  return <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
    <p>{i18nT("s.b9246dbc8d")}{" "}{provider}{" "}{i18nT("s.d92f27bd1f")}</p>
    <Button variant="outline" size="sm" disabled={pending} onClick={onRetry}>{i18nT("s.9f5cd8a2e8")}</Button>
  </div>;
}
