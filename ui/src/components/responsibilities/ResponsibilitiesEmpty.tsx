import { Bot, Compass } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { usePrimaryAgentPresentation } from "@/components/primary-agent/PrimaryAgentPresentation";
import { Button } from "@/components/ui/button";
import { Link } from "@/lib/router";
import { agentRouteRef } from "@/lib/utils";
import { t as i18nT } from "@/i18n";

/** Nothing owned and nothing proposed yet: add a responsibility, or ask the primary agent to draft them. */
export function ResponsibilitiesEmpty({ companyId, onAdd }: { companyId: string; onAdd: () => void }) {
  const primary = usePrimaryAgentPresentation(companyId);
  const agent = primary?.primaryAgent ?? null;
  return (
    <div className="flex flex-col items-center gap-2">
      <EmptyState
        icon={Compass}
        title={i18nT("s.d0fd4e59d2")}
        message={i18nT("s.d2bf4e29be")}
        action="Add a responsibility"
        onAction={onAdd}
      />
      {agent ? (
        <Button asChild variant="ghost">
          <Link to={`/chats/${encodeURIComponent(agentRouteRef(agent))}`}>
            <Bot aria-hidden="true" />{i18nT("s.3562777bc6")}{" "}{agent.name}{" "}{i18nT("s.ec72380651")}</Link>
        </Button>
      ) : null}
    </div>
  );
}
