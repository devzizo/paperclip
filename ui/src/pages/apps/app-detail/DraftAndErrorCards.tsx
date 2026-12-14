import { useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import type { ToolConnection } from "@paperclipai/shared";
import { Link } from "@/lib/router";
import { AgentSelect, type AgentMultiSelectOption } from "@/components/AgentMultiSelect";
import { Button } from "@/components/ui/button";
import { describeError } from "@/api/errors";
import { t as i18nT } from "@/i18n";

export function FinishSetupCard({
  appName,
  connection,
  oauthHost,
  permissionsLoading = false,
  canSignIn,
  canRemove,
  signInUnavailableMessage,
  signInPending,
  awaitingCompletion,
  fallbackAction,
  errorMessage,
  continueHref,
  changeAuthHref,
  dedicatedAgentSelect = null,
  removing,
  onSignIn,
  onCancelWaiting,
  onRemove,
}: {
  appName: string;
  connection: ToolConnection;
  oauthHost: string | null;
  permissionsLoading?: boolean;
  canSignIn: boolean;
  canRemove: boolean;
  signInUnavailableMessage: string;
  signInPending: boolean;
  awaitingCompletion: boolean;
  fallbackAction: ReactNode;
  errorMessage: string | null;
  continueHref: string | null;
  changeAuthHref: string | null;
  dedicatedAgentSelect?: {
    agents: AgentMultiSelectOption[];
    value: string;
    onChange: (agentId: string) => void;
  } | null;
  removing: boolean;
  onSignIn: () => void;
  onCancelWaiting: () => void;
  onRemove: () => void;
}) {
  const [confirmRemove, setConfirmRemove] = useState(false);
  const isOAuth = connection.authKind === "oauth";
  const missingDedicatedAgent = Boolean(dedicatedAgentSelect && !dedicatedAgentSelect.value.trim());

  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-border bg-muted/40 p-6">
      <div className="space-y-1.5">
        <h2 className="text-base font-semibold text-foreground">{i18nT("s.1899b2cc9e")}{" "}{appName}
        </h2>
        <p className="text-sm text-muted-foreground">
          {isOAuth
            ? oauthHost
              ? i18nT("s.0b1e0d73a6", { oauthHost: oauthHost, appName: appName })
              : i18nT("s.32fc79ed27", { appName: appName })
            : i18nT("s.a8048ab16d", { appName: appName })}
        </p>
      </div>

      {isOAuth && dedicatedAgentSelect ? (
        <div className="space-y-1.5">
          <label htmlFor="draft-dedicated-agent" className="text-sm font-medium text-foreground">{i18nT("s.d3e04d5dc3")}</label>
          <AgentSelect
            id="draft-dedicated-agent"
            agents={dedicatedAgentSelect.agents}
            value={dedicatedAgentSelect.value}
            onChange={dedicatedAgentSelect.onChange}
            placeholder={i18nT("s.7d0464641b")}
            emptyMessage={i18nT("s.edba971963")}
            disabled={signInPending}
          />
          <p className="text-xs text-muted-foreground">{i18nT("s.b330661437")}</p>
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-(--status-task-todo)/30 bg-(--status-task-todo)/10 px-3.5 py-2.5 text-sm text-foreground"
        >
          {errorMessage}
        </div>
      ) : null}

      {awaitingCompletion ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
        >
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            <span>{i18nT("s.df589d4c9d")}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {fallbackAction}
            <Button type="button" size="sm" variant="ghost" onClick={onCancelWaiting}>{i18nT("s.77dfd2135f")}</Button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {isOAuth ? (
            permissionsLoading ? (
              <Button type="button" size="sm" disabled>
                <Loader2 className="me-1.5 size-3.5 animate-spin" aria-hidden />{i18nT("s.5d033b5d08")}{" "}{appName}
              </Button>
            ) : canSignIn ? (
              <Button
                type="button"
                size="sm"
                disabled={signInPending || missingDedicatedAgent}
                onClick={onSignIn}
              >
                {signInPending ? <Loader2 className="me-1.5 size-3.5 animate-spin" aria-hidden /> : null}
                {signInPending ? i18nT("s.fc76c487ce") : i18nT("s.b955fb6f83", { appName: appName })}
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">{signInUnavailableMessage}</p>
            )
          ) : continueHref ? (
            <Button size="sm" asChild>
              <Link to={continueHref}>{i18nT("s.7a4e54ca71")}</Link>
            </Button>
          ) : null}

          {changeAuthHref ? (
            <Button size="sm" variant="outline" asChild>
              <Link to={changeAuthHref}>{i18nT("s.909d8ed3c3")}</Link>
            </Button>
          ) : null}
        </div>

        {canRemove ? (
          confirmRemove ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={removing}
                onClick={() => setConfirmRemove(false)}
              >{i18nT("s.77dfd2135f")}</Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={removing}
                onClick={onRemove}
              >
                {removing ? <Loader2 className="me-1.5 size-3.5 animate-spin" aria-hidden /> : null}{i18nT("s.5289fd533b")}</Button>
            </div>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-muted-foreground hover:text-destructive"
              onClick={() => setConfirmRemove(true)}
            >{i18nT("s.e963907dac")}</Button>
          )
        ) : null}
      </div>
    </section>
  );
}

export function CatalogErrorActions({
  error,
  authFailure,
  canReconnect,
  reconnectPending,
  retrying,
  changeAuthHref,
  onReconnect,
  onRetry,
}: {
  error: unknown;
  authFailure: boolean;
  canReconnect: boolean;
  reconnectPending: boolean;
  retrying: boolean;
  changeAuthHref: string | null;
  onReconnect?: () => void;
  onRetry: () => void;
}) {
  const summary = describeError(error).body;
  return (
    <section
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-muted/40 p-5"
    >
      <div className="space-y-1">
        <h3 className="text-sm font-medium text-foreground">
          {authFailure ? i18nT("s.f7997dc5fa") : i18nT("s.cc9eb04018")}
        </h3>
        <p className="text-sm text-muted-foreground">{summary}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {authFailure && canReconnect && onReconnect ? (
          <Button type="button" size="sm" disabled={reconnectPending} onClick={onReconnect}>
            {reconnectPending ? <Loader2 className="me-1.5 size-3.5 animate-spin" aria-hidden /> : null}
            {reconnectPending ? i18nT("s.fc76c487ce") : i18nT("s.6988b16a8f")}
          </Button>
        ) : (
          <Button type="button" size="sm" variant="outline" disabled={retrying} onClick={onRetry}>
            {retrying ? <Loader2 className="me-1.5 size-3.5 animate-spin" aria-hidden /> : null}{i18nT("s.9f5cd8a2e8")}</Button>
        )}
        {changeAuthHref ? (
          <Button size="sm" variant="outline" asChild>
            <Link to={changeAuthHref}>{i18nT("s.909d8ed3c3")}</Link>
          </Button>
        ) : null}
      </div>
    </section>
  );
}
