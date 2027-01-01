import { useEffect, useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Plug } from "lucide-react";
import { managementMcpPathSchema, type ManagementMcpAccess, type ManagementMcpSettings, type ManagementMcpToken, type ManagementMcpTokenSecret } from "@paperclipai/shared";
import { managementMcpApi } from "@/api/management-mcp";
import { describeError } from "@/api/errors";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { useCompany } from "@/context/CompanyContext";
import { copyTextToClipboard } from "@/lib/clipboard";
import { Link } from "@/lib/router";
import { formatDate, relativeTime } from "@/lib/utils";
import { t } from "@/i18n";

const m = (key: string, values?: Record<string, string>) => t(`managementMcp.${key}`, values);
const ACCESS: ManagementMcpAccess[] = ["read", "work", "manage"];
const EXPIRY_DAYS = ["30", "90", "365", "never"] as const;
const TOKEN_PLACEHOLDER = "YOUR_TOKEN";

function CopyButton({ text, label }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <Button type="button" variant="outline" size="sm" onClick={() => void copyTextToClipboard(text).then(() => setState("copied"), () => setState("failed"))}>
      {state === "copied" ? <Check /> : <Copy />}
      <span aria-live="polite">{state === "copied" ? m("copied") : state === "failed" ? m("copyFailed") : label ?? m("copy")}</span>
    </Button>
  );
}

/** Code always reads left to right, including in Arabic. */
function CodeBlock({ code }: { code: string }) {
  return (
    <div className="space-y-2">
      <pre dir="ltr" className="overflow-x-auto rounded-md border border-border bg-muted/40 p-3 text-start font-mono text-xs">{code}</pre>
      <CopyButton text={code} />
    </div>
  );
}

const ErrorText = ({ error }: { error: unknown }) => error ? <p role="alert" className="text-sm text-destructive">{describeError(error).body}</p> : null;

function AddressSection({ companyId, settings, origin }: { companyId: string; settings: ManagementMcpSettings; origin: string }) {
  const client = useQueryClient();
  const inputId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (path: string) => managementMcpApi.setPath(companyId, path),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ["management-mcp", companyId] }); setDraft(null); },
  });
  const parsed = managementMcpPathSchema.safeParse(draft ?? settings.path);
  const url = origin + settings.path;
  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold">{m("address.title")}</h2>
      <p className="text-sm text-muted-foreground">{m("address.description")}</p>
      {draft === null ? (
        <div className="flex flex-wrap items-center gap-2">
          <code dir="ltr" className="rounded-md border border-border bg-muted/40 px-3 py-2 font-mono text-sm break-all">{url}</code>
          <CopyButton text={url} />
          {settings.canEditPath && <Button type="button" variant="ghost" size="sm" onClick={() => setDraft(settings.path)}>{m("address.edit")}</Button>}
        </div>
      ) : (
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); if (parsed.success) save.mutate(parsed.data); }}>
          <label htmlFor={inputId} className="text-sm font-medium">{m("address.field")}</label>
          <div dir="ltr" className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm text-muted-foreground">{origin}</span>
            <Input id={inputId} autoFocus className="max-w-xs font-mono" value={draft} onChange={(event) => setDraft(event.target.value)}
              aria-invalid={!parsed.success} aria-describedby={`${inputId}-help`} />
          </div>
          <p id={`${inputId}-help`} className={parsed.success ? "text-xs text-muted-foreground" : "text-xs text-destructive"}>{m("address.rule")}</p>
          <p className="text-xs text-muted-foreground">{m("address.warning")}</p>
          <ErrorText error={save.error} />
          <div className="flex items-center justify-between gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => { setDraft(null); save.reset(); }}>{m("cancel")}</Button>
            <Button type="submit" size="sm" disabled={!parsed.success || save.isPending || parsed.data === settings.path}>{save.isPending ? m("saving") : m("address.save")}</Button>
          </div>
        </form>
      )}
    </section>
  );
}

function CreateTokenForm({ companyId, onCreated, onCancel }: { companyId: string; onCreated: (token: ManagementMcpTokenSecret) => void; onCancel?: () => void }) {
  const id = useId();
  const [name, setName] = useState("");
  const [access, setAccess] = useState<ManagementMcpAccess>("work");
  const [expiry, setExpiry] = useState<(typeof EXPIRY_DAYS)[number]>("90");
  const create = useMutation({
    mutationFn: () => managementMcpApi.createToken(companyId, { name: name.trim(), access, expiresInDays: expiry === "never" ? null : Number(expiry) }),
    onSuccess: onCreated,
  });
  return (
    <form className="space-y-4 rounded-md border border-border p-4" onSubmit={(event) => { event.preventDefault(); create.mutate(); }}>
      <div className="space-y-2">
        <label htmlFor={`${id}-name`} className="text-sm font-medium">{m("tokens.name")}</label>
        <Input id={`${id}-name`} value={name} maxLength={100} placeholder={m("tokens.namePlaceholder")} onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="space-y-2">
        <label htmlFor={`${id}-access`} className="text-sm font-medium">{m("tokens.access")}</label>
        <NativeSelect id={`${id}-access`} value={access} onChange={(event) => setAccess(event.target.value as ManagementMcpAccess)}>
          {ACCESS.map((level) => <option key={level} value={level}>{m(`access.${level}`)}</option>)}
        </NativeSelect>
        <p className="text-xs text-muted-foreground">{m(`accessHelp.${access}`)}</p>
      </div>
      <div className="space-y-2">
        <label htmlFor={`${id}-expiry`} className="text-sm font-medium">{m("tokens.expiry")}</label>
        <NativeSelect id={`${id}-expiry`} value={expiry} onChange={(event) => setExpiry(event.target.value as typeof expiry)}>
          {EXPIRY_DAYS.map((days) => <option key={days} value={days}>{m(`expiry.${days}`)}</option>)}
        </NativeSelect>
      </div>
      <ErrorText error={create.error} />
      <div className="flex items-center justify-between gap-2">
        {onCancel ? <Button type="button" variant="ghost" size="sm" onClick={onCancel}>{m("cancel")}</Button> : <span />}
        <Button type="submit" size="sm" disabled={!name.trim() || create.isPending}>{create.isPending ? m("saving") : m("tokens.create")}</Button>
      </div>
    </form>
  );
}

function TokenRow({ companyId, token, onSecret, onChanged }: {
  companyId: string; token: ManagementMcpToken; onSecret: (token: ManagementMcpTokenSecret) => void; onChanged: () => void;
}) {
  const [confirming, setConfirming] = useState<"rotate" | "revoke" | null>(null);
  const [name, setName] = useState<string | null>(null);
  const update = useMutation({
    mutationFn: (input: { name?: string; access?: ManagementMcpAccess }) => managementMcpApi.updateToken(companyId, token.id, input),
    onSuccess: () => { setName(null); onChanged(); },
  });
  const rotate = useMutation({ mutationFn: () => managementMcpApi.rotateToken(companyId, token.id), onSuccess: (secret) => { onSecret(secret); onChanged(); } });
  const revoke = useMutation({ mutationFn: () => managementMcpApi.revokeToken(companyId, token.id), onSuccess: onChanged });
  const busy = update.isPending || rotate.isPending || revoke.isPending;
  return (
    <li className="space-y-3 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          {name === null ? <p className="text-sm font-medium break-words">{token.name}</p> : (
            <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => { event.preventDefault(); update.mutate({ name: name.trim() }); }}>
              <Input autoFocus aria-label={m("tokens.name")} className="w-auto" value={name} maxLength={100} onChange={(event) => setName(event.target.value)} />
              <Button type="submit" size="sm" disabled={!name.trim() || busy}>{m("save")}</Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setName(null)}>{m("cancel")}</Button>
            </form>
          )}
          <p className="text-xs text-muted-foreground">
            <code dir="ltr" className="font-mono">pcp_mng_…{token.hint}</code>
            {" · "}{token.lastUsedAt ? m("tokens.lastUsed", { time: relativeTime(token.lastUsedAt) }) : m("tokens.neverUsed")}
            {" · "}{token.expiresAt ? m("tokens.expires", { date: formatDate(token.expiresAt) }) : m("tokens.noExpiry")}
            {!token.isOwn && token.userName ? <>{" · "}{m("tokens.owner", { name: token.userName })}</> : null}
          </p>
        </div>
        {token.isOwn ? (
          <NativeSelect aria-label={m("tokens.access")} className="w-auto" value={token.access} disabled={busy}
            onChange={(event) => update.mutate({ access: event.target.value as ManagementMcpAccess })}>
            {ACCESS.map((level) => <option key={level} value={level}>{m(`access.${level}`)}</option>)}
          </NativeSelect>
        ) : <span className="text-sm text-muted-foreground">{m(`access.${token.access}`)}</span>}
      </div>
      <div className="flex flex-wrap gap-2">
        {token.isOwn && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setConfirming("rotate")}>{m("tokens.rotate")}</Button>}
        {token.isOwn && name === null && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setName(token.name)}>{m("tokens.rename")}</Button>}
        <Button type="button" variant="ghost" size="sm" className="text-destructive" disabled={busy} onClick={() => setConfirming("revoke")}>{m("tokens.revoke")}</Button>
      </div>
      <ErrorText error={update.error ?? rotate.error ?? revoke.error} />
      <AlertDialog open={confirming !== null} onOpenChange={(open) => { if (!open) setConfirming(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirming === "revoke" ? m("tokens.revokeTitle") : m("tokens.rotateTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{confirming === "revoke" ? m("tokens.revokeHelp") : m("tokens.rotateHelp")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{m("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => (confirming === "revoke" ? revoke : rotate).mutate()}>
              {confirming === "revoke" ? m("tokens.revoke") : m("tokens.rotate")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}

function TokensSection({ companyId, settings, secret, onSecret }: {
  companyId: string; settings: ManagementMcpSettings; secret: ManagementMcpTokenSecret | null; onSecret: (token: ManagementMcpTokenSecret | null) => void;
}) {
  const client = useQueryClient();
  const [adding, setAdding] = useState(false);
  const refresh = () => void client.invalidateQueries({ queryKey: ["management-mcp", companyId] });
  const showForm = adding || (settings.tokens.length === 0 && !secret);
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{m("tokens.title")}</h2>
        {!showForm && <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}>{m("tokens.add")}</Button>}
      </div>
      <p className="text-sm text-muted-foreground">{m("tokens.description")}</p>
      {secret && (
        <div role="status" className="space-y-3 rounded-md border border-primary p-4">
          <p className="text-sm font-medium">{m("tokens.secretTitle", { name: secret.name })}</p>
          <p className="text-xs text-muted-foreground">{m("tokens.secretHelp")}</p>
          <code dir="ltr" className="block font-mono text-sm break-all">{secret.token}</code>
          <div className="flex items-center justify-between gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => onSecret(null)}>{m("tokens.secretDone")}</Button>
            <CopyButton text={secret.token} label={m("tokens.copySecret")} />
          </div>
        </div>
      )}
      {showForm && <CreateTokenForm companyId={companyId} onCancel={adding ? () => setAdding(false) : undefined}
        onCreated={(token) => { setAdding(false); onSecret(token); refresh(); }} />}
      {settings.tokens.length > 0 && (
        <ul className="divide-y divide-border border-y border-border">
          {settings.tokens.map((token) => <TokenRow key={token.id} companyId={companyId} token={token} onSecret={onSecret}
            onChanged={() => { if (secret?.id === token.id) onSecret(null); refresh(); }} />)}
        </ul>
      )}
    </section>
  );
}

function InstructionsSection({ url, token }: { url: string; token: string | null }) {
  const value = token ?? TOKEN_PLACEHOLDER;
  const clients = [
    { id: "claude", label: "Claude Code", code: `claude mcp add --transport http --scope user paperclip ${url} \\\n  --header "Authorization: Bearer ${value}"` },
    { id: "codex", label: "Codex", code: `# ~/.codex/config.toml\n[mcp_servers.paperclip]\nurl = "${url}"\nbearer_token_env_var = "PAPERCLIP_MCP_TOKEN"\n\n# Terminal\nexport PAPERCLIP_MCP_TOKEN="${value}"` },
    { id: "json", label: m("instructions.other"), code: JSON.stringify({ mcpServers: { paperclip: { type: "http", url, headers: { Authorization: `Bearer ${value}` } } } }, null, 2) },
  ];
  return (
    <section className="space-y-4">
      <h2 className="text-base font-semibold">{m("instructions.title")}</h2>
      <ol className="list-decimal space-y-1 ps-5 text-sm">
        {["step1", "step2", "step3"].map((step) => <li key={step}>{m(`instructions.${step}`)}</li>)}
      </ol>
      <Tabs defaultValue="claude">
        <TabsList>{clients.map((item) => <TabsTrigger key={item.id} value={item.id}>{item.label}</TabsTrigger>)}</TabsList>
        {clients.map((item) => <TabsContent key={item.id} value={item.id} className="pt-2"><CodeBlock code={item.code} /></TabsContent>)}
      </Tabs>
      <p className="text-xs text-muted-foreground">{token ? m("instructions.filled") : m("instructions.placeholder", { placeholder: TOKEN_PLACEHOLDER })}</p>
      <p className="text-xs text-muted-foreground">{m("instructions.webNote")} <Link to="/apps/assistant-connection" className="underline">{t("s.a953e3f28c")}</Link></p>
      <div className="space-y-2">
        <h3 className="text-sm font-medium">{m("instructions.agentTitle")}</h3>
        <p className="text-sm text-muted-foreground">{m("instructions.agentHelp")}</p>
        <p className="rounded-md border border-border bg-muted/40 p-3 text-sm whitespace-pre-line">{m("instructions.agentText")}</p>
        <CopyButton text={m("instructions.agentText")} />
      </div>
    </section>
  );
}

function ToolsSection({ tools }: { tools: ManagementMcpSettings["tools"] }) {
  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold">{m("tools.title")}</h2>
      <p className="text-sm text-muted-foreground">{m("tools.description")}</p>
      {ACCESS.map((level) => {
        const items = tools.filter((tool) => tool.access === level);
        return (
          <details key={level} className="border-b border-border pb-3">
            <summary className="cursor-pointer text-sm font-medium">{m(`access.${level}`)} ({items.length})</summary>
            <p className="pt-2 text-sm text-muted-foreground">{m(`accessHelp.${level}`)}</p>
            <ul dir="ltr" className="space-y-2 pt-3 text-start">
              {items.map((tool) => (
                <li key={tool.name} className="text-xs text-muted-foreground"><code className="font-mono text-foreground">{tool.name}</code> {tool.description}</li>
              ))}
            </ul>
          </details>
        );
      })}
    </section>
  );
}

export function ManagementMcpSettingsPage() {
  const { selectedCompany, selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  // The value exists only here, until the person leaves the page.
  const [secret, setSecret] = useState<{ companyId: string; token: ManagementMcpTokenSecret } | null>(null);
  const settings = useQuery({
    queryKey: ["management-mcp", selectedCompanyId],
    queryFn: () => managementMcpApi.settings(selectedCompanyId!),
    enabled: Boolean(selectedCompanyId),
  });
  useEffect(() => {
    setBreadcrumbs([
      { label: selectedCompany?.name ?? "", href: "/dashboard" },
      { label: t("nav.settings"), href: "/company/settings" },
      { label: m("title") },
    ]);
  }, [setBreadcrumbs, selectedCompany?.name]);

  if (!selectedCompanyId || settings.isPending) return <p className="text-sm text-muted-foreground">{m("loading")}</p>;
  if (settings.error) {
    return (
      <div className="space-y-2">
        <ErrorText error={settings.error} />
        <Button variant="outline" size="sm" onClick={() => void settings.refetch()}>{m("retry")}</Button>
      </div>
    );
  }
  const visibleSecret = secret?.companyId === selectedCompanyId ? secret.token : null;
  const origin = window.location.origin;
  return (
    <div className="max-w-3xl space-y-8">
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Plug className="h-5 w-5 text-muted-foreground" />
          <h1 className="text-lg font-semibold">{m("title")}</h1>
        </div>
        <p className="text-sm text-muted-foreground">{m("intro")}</p>
      </div>
      <AddressSection key={`address-${selectedCompanyId}`} companyId={selectedCompanyId} settings={settings.data} origin={origin} />
      <TokensSection key={`tokens-${selectedCompanyId}`} companyId={selectedCompanyId} settings={settings.data} secret={visibleSecret}
        onSecret={(token) => setSecret(token ? { companyId: selectedCompanyId, token } : null)} />
      <InstructionsSection url={origin + settings.data.path} token={visibleSecret?.token ?? null} />
      <ToolsSection tools={settings.data.tools} />
    </div>
  );
}
