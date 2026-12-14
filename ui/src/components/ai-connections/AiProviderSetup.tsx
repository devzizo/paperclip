import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Network, Monitor } from "lucide-react";
import {
  aiConnectionCatalogSlug,
  aiProviderRoutingSchema,
  createAiConnectionSchema,
  type AiProvider,
  type AiProviderRouting,
  type AiConnectionBinding,
  type AiManagedConnectionSummary,
} from "@paperclipai/shared";
import { aiConnectionsApi } from "@/api/ai-connections";
import { agentsApi } from "@/api/agents";
import { describeError } from "@/api/errors";
import { QueryErrorState, useQueryView } from "@/components/QueryView";
import { ConnectionChoiceList } from "@/features/connections/ConnectionChoiceList";
import { ConnectionAccessDefaults, connectionDefaultSummarySentence } from "@/features/connections/ConnectionSetupFlow";
import { AccountProviderTiles } from "../onboarding/ModelSourceTiles";
import { PluginTile } from "@/pages/apps/PluginMarketplace";
import { AppLogo } from "@/pages/apps/AppLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AiConnectionCredentialStep } from "./AiConnectionCredentialStep";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { cn } from "@/lib/utils";
import { t as i18nT } from "@/i18n";

const providers = [
  {
    id: "openai",
    name: "OpenAI",
    description: "ChatGPT subscription or API key",
  },
  {
    id: "anthropic",
    name: "Anthropic",
    description: "Claude subscription or API key",
  },
  { id: "google", name: "Antigravity", description: "Antigravity sign-in or Gemini API key" },
  { id: "xai", name: "xAI", description: "Grok subscription or API key" },
  {
    id: "openrouter",
    name: "OpenRouter",
    description: "Models through one API key",
    advanced: true,
  },
  {
    id: "bedrock",
    name: "Amazon Bedrock",
    description: "Bedrock API key and AWS region",
    advanced: true,
  },
  {
    id: "gateway",
    name: "Custom gateway",
    description: "Emissary or another compatible endpoint",
    advanced: true,
  },
  {
    id: "local",
    name: "Local endpoint",
    description: "A model server in the agent’s environment",
    advanced: true,
  },
] as const;
type ProviderChoice = (typeof providers)[number]["id"] | "github";

export function AiProviderSetup({
  companyId,
  agentId,
  environmentId,
  initialProvider,
  initialProtocol,
  providerLabel,
  advancedOnly = false,
  providerGrid = false,
  hideCancel = false,
  hideProviderHeading = false,
  submitLabel,
  reconnect,
  onCancel,
  onComplete,
}: {
  companyId: string;
  agentId?: string;
  environmentId?: string;
  initialProvider?: ProviderChoice;
  initialProtocol?: AiProviderRouting["protocol"];
  providerLabel?: string;
  advancedOnly?: boolean;
  providerGrid?: boolean;
  hideCancel?: boolean;
  hideProviderHeading?: boolean;
  submitLabel?: string;
  reconnect?: AiManagedConnectionSummary;
  onCancel: () => void;
  onComplete: (
    binding: Exclude<AiConnectionBinding, { mode: "responsible_user" }>,
  ) => void;
}) {
  const [provider, setProvider] = useState<ProviderChoice | undefined>(
    reconnect
      ? reconnect.routing?.kind === "gateway" ||
        reconnect.routing?.kind === "local" ||
        reconnect.routing?.kind === "bedrock"
        ? reconnect.routing.kind
        : reconnect.provider
      : initialProvider,
  );
  const [step, setStep] = useState(
    reconnect || initialProvider ? "connect" : "provider",
  );
  const [ownershipChoice, setOwnership] = useState<"personal" | "shared">();
  const [allAgentsChoice, setAllAgents] = useState<boolean>();
  const [agentIds, setAgentIds] = useState(new Set(agentId ? [agentId] : []));
  const [protocol, setProtocol] = useState<AiProviderRouting["protocol"]>(
    reconnect?.routing?.protocol ?? initialProtocol ?? "responses",
  );
  const [auth, setAuth] = useState<AiProviderRouting["auth"]>(
    reconnect?.routing?.auth ?? "bearer",
  );
  const [baseUrl, setBaseUrl] = useState(reconnect?.routing?.baseUrl ?? "");
  const [region, setRegion] = useState(
    reconnect?.routing?.region ?? "us-east-1",
  );
  const [models, setModels] = useState(
    reconnect?.routing?.models.map((m) => m.id).join(", ") ?? "",
  );
  const [apiKey, setApiKey] = useState("");
  const client = useQueryClient();
  const accounts = useQuery({
    queryKey: ["ai-connections", companyId, agentId],
    queryFn: () => aiConnectionsApi.list(companyId, agentId),
  });
  const accountsView = useQueryView(accounts);
  const canManageConnections = accounts.data?.canManageConnections ?? false;
  const ownership = reconnect?.ownership ?? ownershipChoice ?? (!agentId && canManageConnections ? "shared" : "personal");
  const allAgents = allAgentsChoice ?? (!agentId && canManageConnections);
  const agents = useQuery({
    queryKey: ["agents", companyId, "provider-access"],
    queryFn: () => agentsApi.list(companyId),
  });
  const agentsView = useQueryView(agents);
  const label = providerLabel ?? providers.find((p) => p.id === provider)?.name ?? (provider === "github" ? i18nT("s.56a0e6151d") : "provider");
  const advanced = reconnect ? Boolean(reconnect.routing) : ["openrouter", "bedrock", "gateway", "local"].includes(provider ?? "");
  const nativeProvider: AiProvider =
    provider === "bedrock"
      ? "anthropic"
      : provider === "gateway" || provider === "local"
        ? protocol === "messages"
          ? "anthropic"
          : "openai"
        : (provider ?? "openai");
  const name =
    reconnect?.name ??
    `${ownership === "personal" ? "My" : "Company"} ${
      provider === "gateway" && baseUrl
        ? (() => {
            try {
              return new URL(baseUrl).hostname;
            } catch {
              return label;
            }
          })()
        : label
    }`;
  const complete = (result: {
    connectionId: string;
    grantId: string;
    method?: "api_key" | "subscription";
  }) => {
    void client.invalidateQueries({ queryKey: ["ai-connections", companyId] });
    void client.invalidateQueries({ queryKey: ["tools"] });
    onComplete({
      provider: nativeProvider,
      method: result.method ?? "api_key",
      mode: ownership === "shared" ? "shared" : "delegated",
      ...result,
    });
  };
  const save = useMutation({
    mutationFn: () => {
      const routing =
        reconnect?.routing ??
        aiProviderRoutingSchema.parse({
          kind: provider,
          protocol: provider === "bedrock" ? "bedrock" : protocol,
          auth: provider === "openrouter" ? "bearer" : auth,
          ...(provider === "bedrock"
            ? { region }
            : provider === "gateway" || provider === "local"
              ? { baseUrl }
              : {}),
          models: models
            .split(",")
            .map((id) => id.trim())
            .filter(Boolean)
            .map((id) => ({ id })),
        });
      return aiConnectionsApi.create(
        companyId,
        createAiConnectionSchema.parse({
          provider: nativeProvider,
          method: "api_key",
          name,
          ownership,
          allAgents,
          agentIds: [...agentIds],
          connectionId: reconnect?.id,
          routing,
          ...(auth !== "none" ? { apiKey } : {}),
        }),
      );
    },
    onSuccess: complete,
    onSettled: () => {
      setApiKey("");
    },
  });
  function selectProvider(id: string) {
    setProvider(id as ProviderChoice);
    setStep("connect");
    setApiKey("");
    setAuth("bearer");
    save.reset();
  }
  function choices(advancedFilter?: boolean) {
    const options = providers
      .filter(p => advancedFilter === undefined || ("advanced" in p) === advancedFilter)
      .map(p => ({
        ...p,
        icon: p.id === "gateway" || p.id === "local" ? (
          <span className="flex size-9 items-center justify-center rounded-lg bg-muted">
            {p.id === "gateway" ? <Network className="size-5" /> : <Monitor className="size-5" />}
          </span>
        ) : <AppLogo name={p.name} brandKey={aiConnectionCatalogSlug(p.id)} />,
      }));
    if (providerGrid) return (
      <div role="list" aria-label={i18nT("s.477169bbb4")} className="grid gap-2 sm:grid-cols-2">
        {options.map(p => <PluginTile key={p.id} slug={p.id} name={p.name}
          description={p.description} brandKey={p.id} icon={p.icon}
          state="available" statusLabel="" action={null} onOpen={() => selectProvider(p.id)} />)}
      </div>
    );
    return <ConnectionChoiceList choices={options} onSelect={selectProvider} />;
  }
  const modelSettings = (
    <label className="block space-y-2 text-xs text-muted-foreground">{i18nT("s.c67e79f8c2")}<Input
        aria-label={i18nT("s.f47692a6ab")}
        value={models}
        onChange={(e) => setModels(e.target.value)}
        disabled={Boolean(reconnect)}
      />
      <span className="block">{i18nT("s.d15f113c19")}</span>
    </label>
  );
  const accessDefaults = !reconnect ? (
    <ConnectionAccessDefaults
      flat={providerGrid}
      companyId={companyId}
      extra={advanced ? modelSettings : undefined}
      agents={agents.data ?? []}
      sentence={connectionDefaultSummarySentence({ grantKind: ownership === "shared" ? "organization" : "user", authKind: auth === "none" ? "none" : "api_key", installChoice: allAgents ? "all" : "specific", installCount: agentIds.size })}
      capabilities={{ canCreateOrganizationGrant: canManageConnections, canSetCompanyInstall: canManageConnections }}
      authKind={auth === "none" ? "none" : "api_key"}
      grantKind={ownership === "shared" ? "organization" : "user"}
      grantKinds={["user", "organization"]}
      setGrantKind={kind => setOwnership(kind === "organization" ? "shared" : "personal")}
      installChoice={allAgents ? "all" : "specific"}
      setInstallChoice={choice => setAllAgents(choice === "all")}
      installAgentIds={agentIds}
      setInstallAgentIds={setAgentIds}
      disabled={save.isPending}
      notice={!canManageConnections ? ["Only a connection manager can share this credential with everyone or give every agent access."] : undefined}
    />
  ) : undefined;
  const cancel = () => reconnect || initialProvider ? onCancel() : setStep("provider");
  if (!reconnect && (accounts.isPending || accountsView.kind === "reconnecting")) return <p role="status">{i18nT("s.a1e26ea264")}</p>;
  if (!reconnect && accountsView.kind === "error") return <QueryErrorState error={accounts.error} action="load connection permissions" onRetry={accountsView.retry} retrying={accountsView.isFetching} />;
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6" onSubmit={(event) => event.stopPropagation()}>
      {!(hideProviderHeading && (providerGrid || step === "provider")) && (
        <div className="space-y-2">
          <h2 className="text-xl font-semibold">
            {step === "provider"
              ? i18nT("s.3447ed6f13")
              : `${reconnect ? "Reconnect" : "Connect"} ${label}`}
          </h2>
        </div>
      )}
      {agentsView.kind === "error" && <QueryErrorState size="inline" error={agents.error} action="load agents" onRetry={agentsView.retry} retrying={agentsView.isFetching} />}
      {step === "provider" ? (
        <>
          {providerGrid ? choices(advancedOnly || undefined) : advancedOnly ? choices(true) : <>
          {choices(false)}
          <details>
            <summary className="cursor-pointer text-sm text-muted-foreground">{i18nT("s.376152abf4")}</summary>
            <div className="pt-4">{choices(true)}</div>
          </details>
          </>}
          {!hideCancel && (
            <Button type="button" variant="ghost" onClick={onCancel}>{i18nT("s.77dfd2135f")}</Button>
          )}
        </>
      ) : !advanced ? (
        <AiConnectionCredentialStep
          providerDialog={providerGrid}
          onOtherModels={providerGrid ? cancel : undefined}
          companyId={companyId}
          provider={nativeProvider}
          connectionId={reconnect?.id}
          initialMethod={reconnect?.method}
          fixedMethod={Boolean(reconnect)}
          name={name}
          hideName
          ownership={ownership}
          allAgents={allAgents}
          agentIds={[...agentIds]}
          environmentId={environmentId}
          onCancel={cancel}
          defaults={accessDefaults}
          disabled={!reconnect && ownership === "shared" && !allAgents && agentIds.size === 0}
          onComplete={complete}
        />
      ) : (
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          {providerGrid && provider && <AccountProviderTiles source={{ id: provider, label, icon: provider === "gateway" ? <Network /> : provider === "local" ? <Monitor /> : <AppLogo name={label} brandKey={aiConnectionCatalogSlug(provider)} /> }} mode={provider === "gateway" || provider === "local" ? "advanced" : "api"} onOtherModels={cancel} />}
          {(provider === "gateway" || provider === "local") && (
            <>
              <label className="block space-y-2 text-xs text-muted-foreground">{i18nT("s.de1f83e4a8")}<Input
                  aria-label={i18nT("s.de1f83e4a8")}
                  placeholder={
                    provider === "local"
                      ? "http://localhost:11434/v1"
                      : "https://gateway.example.com/v1"
                  }
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  disabled={Boolean(reconnect)}
                />
              </label>
              <label className="block space-y-2 text-xs text-muted-foreground">{i18nT("s.ba7636e47f")}<Select
                  value={protocol}
                  onValueChange={(v) => {
                    setProtocol(v as typeof protocol);
                    if (v !== "messages" && auth === "api_key")
                      setAuth("bearer");
                  }}
                  disabled={Boolean(reconnect) || Boolean(initialProtocol)}
                >
                  <SelectTrigger aria-label={i18nT("s.ba7636e47f")} className={cn("w-full", ANALYTICS_MASK_CLASS)}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={ANALYTICS_MASK_CLASS}>
                    <SelectItem value="responses">{i18nT("s.6369d1357f")}</SelectItem>
                    <SelectItem value="messages">{i18nT("s.f0cc2b361c")}</SelectItem>
                    <SelectItem value="chat">{i18nT("s.3c4e7f4018")}</SelectItem>
                  </SelectContent>
                </Select>
              </label>
            </>
          )}
          {provider === "bedrock" && (
            <label className="block space-y-2 text-xs text-muted-foreground">{i18nT("s.81664b8730")}<Input
                aria-label={i18nT("s.81664b8730")}
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                disabled={Boolean(reconnect)}
              />
            </label>
          )}
          {provider !== "openrouter" && (
            <label className="block space-y-2 text-xs text-muted-foreground">{i18nT("s.ee1acfa55e")}<Select
                value={auth}
                onValueChange={(v) => setAuth(v as typeof auth)}
                disabled={Boolean(reconnect)}
              >
                <SelectTrigger aria-label={i18nT("s.ee1acfa55e")} className={cn("w-full", ANALYTICS_MASK_CLASS)}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={ANALYTICS_MASK_CLASS}>
                  <SelectItem value="bearer">
                    {provider === "bedrock"
                      ? i18nT("s.59d65e8b57")
                      : i18nT("s.ffa64bcf39")}
                  </SelectItem>
                  {provider !== "bedrock" && (
                    <>
                      {protocol === "messages" && (
                        <SelectItem value="api_key">{i18nT("s.ded25be768")}</SelectItem>
                      )}
                      <SelectItem value="none">{i18nT("s.9cd50fe2db")}</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </label>
          )}
          {
            auth !== "none" && (
              <label className="block space-y-2 text-xs text-muted-foreground">{i18nT("s.cf678cab87")}<Input
                  aria-label={i18nT("s.cf678cab87")}
                  type="password"
                  autoComplete="new-password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                />
              </label>
            )
          }
          {reconnect && <details><summary className="cursor-pointer text-sm text-muted-foreground">{i18nT("s.d96087de9d")}</summary>{modelSettings}</details>}
          <p className="text-xs text-muted-foreground">{i18nT("s.e91446b9c7")}</p>
          {save.error && (
            <p role="alert" className="text-sm text-destructive">
              {save.error instanceof Error && save.error.name === "ZodError"
                ? i18nT("s.92b3eb6dcc")
                : describeError(save.error).body}
            </p>
          )}
          {accessDefaults}
          <div className={cn("flex items-center gap-3", providerGrid ? "justify-end" : "justify-between")}>
            {!providerGrid && <Button
              type="button"
              variant="ghost"
              onClick={cancel}
              disabled={save.isPending}
            >{i18nT("s.b52b36b726")}</Button>}
            <Button
              type="submit"
              disabled={
                save.isPending || accounts.isPending || accountsView.kind === "reconnecting" || accountsView.kind === "error" ||
                (!reconnect && ownership === "shared" && !allAgents && agentIds.size === 0) ||
                (auth !== "none" && !apiKey.trim())
              }
            >
              {save.isPending
                ? submitLabel ? i18nT("s.56a2285c5b") : i18nT("s.fd3e796994")
                : reconnect
                  ? i18nT("s.6988b16a8f")
                  : submitLabel ?? i18nT("s.b65463cb6a")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
