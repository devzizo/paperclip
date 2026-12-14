import { AlertTriangle } from "lucide-react";
import { t as i18nT } from "@/i18n";
export function EmailSafetyNotice() {
  return (
    <div
      role="note"
      className="space-y-3 rounded-lg border border-border bg-muted/30 p-4"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="size-4 shrink-0 text-(--status-agent-paused)" />
        <div className="space-y-1">
          <p className="text-sm font-medium">{i18nT("s.f0bfceecca")}</p>
          <p className="text-sm text-muted-foreground">{i18nT("s.417353d6ba")}</p>
          <p className="text-xs text-muted-foreground">{i18nT("s.8c412c658f")}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <a
          href="https://console.agentmail.to"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-4"
        >{i18nT("s.262452dca3")}</a>
        <a
          href="https://docs.agentmail.to/knowledge-base/allowlists-blocklists"
          target="_blank"
          rel="noreferrer"
          className="text-muted-foreground underline underline-offset-4"
        >{i18nT("s.f00ce417e5")}</a>
      </div>
    </div>
  );
}
