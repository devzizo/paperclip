import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { COMPOSIO_SIGN_IN_LINK_MISSING, type ComposioAppSetupInput, type ComposioAppSetupResult, type ToolConnection } from "@paperclipai/shared";
import { toolsApi } from "@/api/tools";
import { useAccountIdentity } from "@/api/companies-query";
import { queryKeys } from "@/lib/queryKeys";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/context/ToastContext";
import { describeError, errorCodes } from "@/api/errors";
import { COMPOSIO_APP_MANAGEMENT_URL } from "@/lib/aggregator-app-setup";
import { Link } from "@/lib/router";
import { cn } from "@/lib/utils";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { t as i18nT } from "@/i18n";

/** Provider authorization is performed by the backend; no task or agent run. */
export function ComposioAppSetup({ name, toolkit, connections, onClose, onBack, onConnectNew }: {
  name: string; toolkit: string; connections: ToolConnection[]; onClose: () => void;
  onBack?: () => void; onConnectNew: () => void;
}) {
  const queries = useQueryClient();
  const { userId, settled } = useAccountIdentity();
  const { pushToast } = useToast();
  const [selectedConnectionId, setConnectionId] = useState<string | null>(null);
  const connectionId = selectedConnectionId ?? connections[0]?.id ?? "__new__";
  const [result, setResult] = useState<ComposioAppSetupResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; missingSignInLink: boolean } | null>(null);
  const connection = connections.find(candidate => candidate.id === connectionId);
  const offerDirectBuffer = error?.missingSignInLink && toolkit === "buffer";

  async function submit(input: ComposioAppSetupInput) {
    if (busy || !connection || !settled) return;
    setConnectionId(connection.id);
    setBusy(true);
    setError(null);
    if (input.action === "start") setResult(null);
    try {
      const next = await toolsApi.setupComposioApp(connection.id, toolkit, input);
      setResult(next);
      await queries.invalidateQueries({ queryKey: queryKeys.tools.composioApps(connection.id), exact: true });
      await queries.invalidateQueries({ queryKey: queryKeys.tools.aggregatorApps(connection.id, userId), exact: true });
      if (next.status === "connected") {
        pushToast({ title: `${name} is connected through Composio.`, tone: "success" });
        onClose();
      }
    } catch (cause) {
      setError({ message: describeError(cause).body, missingSignInLink: errorCodes(cause).includes(COMPOSIO_SIGN_IN_LINK_MISSING) });
    } finally { setBusy(false); }
  }

  return <div className="space-y-4">
    <div className="space-y-2">
      <Label htmlFor="composio-app-account">{i18nT("s.b94cc3e912")}</Label>
      <select id="composio-app-account" value={connectionId} disabled={busy} onChange={event => {
        setConnectionId(event.target.value); setResult(null); setError(null);
      }} className={cn("h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", ANALYTICS_MASK_CLASS)}>
        {connections.map(candidate => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}
        <option value="__new__">{i18nT("s.aa9521a16a")}</option>
      </select>
    </div>
    {error ? <div className="space-y-2">
      <p role="alert" className="text-sm text-destructive">{offerDirectBuffer
        ? i18nT("s.fe216687ab")
        : error.message}</p>
      {offerDirectBuffer ? <Button asChild variant="outline" className="w-full">
        <Link to="/apps/connect?source=buffer" onClick={onClose}>{i18nT("s.440f312ac8")}</Link>
      </Button> : error.missingSignInLink ? <Button asChild variant="outline" className="w-full">
        <a href={COMPOSIO_APP_MANAGEMENT_URL} target="_blank" rel="noopener noreferrer">{i18nT("s.e1e8afc9b8")}<ExternalLink className="size-4" /></a>
      </Button> : null}
    </div> : null}
    {result ? <p role="status" className="text-sm text-muted-foreground">{i18nT("s.1899b2cc9e")}{" "}{name}{" "}{i18nT("s.0d505970ef")}</p> : null}
    {result?.authorizationUrl ? <Button asChild variant="outline" className="w-full">
      <a href={result.authorizationUrl} target="_blank" rel="noopener noreferrer">{i18nT("s.b65463cb6a")}{" "}{name}{" "}{i18nT("s.b2d6c948fc")}<ExternalLink className="size-4" /></a>
    </Button> : null}
    <div className="flex items-center justify-between gap-2">
      <Button variant="ghost" disabled={busy} onClick={onBack ?? onClose}>{onBack ? i18nT("s.b52b36b726") : i18nT("s.77dfd2135f")}</Button>
      <div className="flex items-center gap-2">
      {result && result.status !== "connected" ? <Button variant="ghost" disabled={busy} onClick={() => void submit({ action: "start" })}>{i18nT("s.b490201238")}</Button> : null}
      <Button disabled={!settled || busy || (!connection && connectionId !== "__new__")} onClick={() => {
        if (connectionId === "__new__") onConnectNew();
        else void submit(result ? { action: "complete" } : { action: "start" });
      }}>
        {busy ? i18nT("s.820d6004b0") : connectionId === "__new__" ? i18nT("s.93ceeaabcf") : result ? i18nT("s.245f967bf0") : i18nT("s.2e02623966")}
      </Button>
      </div>
    </div>
  </div>;
}
