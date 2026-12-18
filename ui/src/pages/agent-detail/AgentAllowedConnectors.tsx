import { useMemo } from "react";
import { ArrowUpRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { toolsApi } from "@/api/tools";
import { AgentPanel } from "@/components/agent-detail/AgentPanels";
import { Button } from "@/components/ui/button";
import { Link } from "@/lib/router";
import { queryKeys } from "@/lib/queryKeys";
import { AppLogo } from "../apps/AppLogo";
import {
  appDefinitionDarkLogoUrl,
  appDefinitionLogoUrl,
  appDefinitionName,
  galleryEntryFor,
  type AppGalleryDisplayEntry,
} from "../apps/app-definition-display";
import { t as i18nT } from "@/i18n";

const SHOWN_LOGOS = 3;

export function AgentAllowedConnectors({ agentId, companyId }: { agentId: string; companyId: string }) {
  const effective = useQuery({
    queryKey: queryKeys.tools.effectiveProfilesForAgent(companyId, agentId),
    queryFn: () => toolsApi.getEffectiveProfilesForAgent(companyId, agentId),
  });
  const connections = useQuery({
    queryKey: queryKeys.tools.connections(companyId),
    queryFn: () => toolsApi.listConnections(companyId),
  });
  const applications = useQuery({
    queryKey: queryKeys.tools.applications(companyId),
    queryFn: () => toolsApi.listApplications(companyId),
  });
  const gallery = useQuery({
    queryKey: queryKeys.apps.gallery(companyId),
    queryFn: () => toolsApi.listGallery(companyId),
  });

  const apps = useMemo(() => {
    const connectionApp = new Map((connections.data?.connections ?? []).map((connection) => [connection.id, connection.applicationId]));
    const appById = new Map((applications.data?.applications ?? []).map((application) => [application.id, application]));
    const connectionById = new Map((connections.data?.connections ?? []).map((connection) => [connection.id, connection]));
    const galleryApps = (gallery.data?.apps ?? []) as AppGalleryDisplayEntry[];
    const seen = new Map<string, { id: string; name: string; entry: AppGalleryDisplayEntry | null }>();
    for (const tool of effective.data?.allowedTools ?? []) {
      const applicationId = connectionApp.get(tool.connectionId);
      const application = applicationId ? appById.get(applicationId) : undefined;
      if (!application || seen.has(application.id)) continue;
      const entry = galleryEntryFor(galleryApps, connectionById.get(tool.connectionId), application);
      seen.set(application.id, { id: application.id, name: application.name, entry });
    }
    return [...seen.values()];
  }, [applications.data?.applications, connections.data?.connections, effective.data?.allowedTools, gallery.data?.apps]);

  const loading = effective.isLoading || connections.isLoading || applications.isLoading || gallery.isLoading;
  const failed = effective.error || connections.error || applications.error;

  return (
    <AgentPanel
      title={i18nT("s.991f366c03")}
      aria-label={i18nT("s.991f366c03")}
      action={
        <Button variant="ghost" size="icon-xs" asChild>
          <Link to="/apps?source=installed" aria-label={i18nT("s.aa78c96bbc")} title={i18nT("s.aa78c96bbc")}>
            <ArrowUpRight className="size-4" />
          </Link>
        </Button>
      }
    >
      <div className="flex min-w-0 flex-1 flex-col justify-center px-(--agent-detail-module-inset) pb-(--agent-detail-module-inset)">
        {loading ? (
          <p role="status" className="text-xs text-muted-foreground">{i18nT("s.44ad85f8e6")}</p>
        ) : failed ? (
          <p role="alert" className="text-xs text-destructive">{i18nT("s.6fc8cc145b")}</p>
        ) : apps.length === 0 ? (
          <p className="text-xs text-muted-foreground">{i18nT("s.b2cade10da")}</p>
        ) : (
          <ul aria-label={i18nT("s.4b1e9501b9")} className="flex max-h-(--agent-detail-logo-rows-h) flex-wrap gap-3 overflow-hidden">
            {apps.slice(0, SHOWN_LOGOS).map((app) => (
              <li key={app.id} className="flex shrink-0" title={app.name}>
                <AppLogo
                  name={app.entry ? appDefinitionName(app.entry) : app.name}
                  logoUrl={appDefinitionLogoUrl(app.entry)}
                  darkLogoUrl={appDefinitionDarkLogoUrl(app.entry)}
                  size={24}
                  compact
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </AgentPanel>
  );
}
