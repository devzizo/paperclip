import { describeError } from "@/api/errors";
import { useQuery } from "@tanstack/react-query";
import { grokBotApi } from "@/api/grokBot";
import { Link } from "@/lib/router";
import { t as i18nT } from "@/i18n";
/** Reports observed Paperclip activity; this is not a provider availability indicator. */
export function GrokBotWorkSummary({ companyId, agentId }: { companyId: string; agentId: string }) {
  const state = useQuery({ queryKey: ["grok-binding", companyId, agentId], queryFn: ({ signal }) => grokBotApi.connection(companyId, agentId, signal), refetchInterval: 10000 });
  const data = state.data, binding = data?.binding, routine = binding?.routine;
  return <div className="space-y-2 text-sm">
    {state.error && <p role="alert" className="text-destructive">{i18nT("s.1f0178e0eb")}{" "}{describeError(state.error).body}</p>}
    <p>{data?.recoveryNeeded ? i18nT("s.7bdda42c8d") : binding?.assignment?.status === "offered" ? i18nT("s.c351a0faa4") : binding?.assignment ? i18nT("s.7bcc2c4bcc") : routine?.verified ? i18nT("s.456c0a6183") : i18nT("s.e158852e7a")}</p>
    {data?.currentTask && <Link className="underline" to={`/issues/${data.currentTask.id}`}>{data.currentTask.identifier}: {data.currentTask.title}</Link>}
    <p className="text-muted-foreground">{i18nT("s.af08a7207d")}{" "}{data?.queuedTaskCount ?? i18nT("s.820d6004b0")}</p>
    <p className="text-muted-foreground">{i18nT("s.d26908a0df")}{" "}{routine?.lastContactAt ? new Date(routine.lastContactAt).toLocaleString() : i18nT("s.60ac63128e")}</p>
    <p className="text-xs text-muted-foreground">{i18nT("s.1254807efb")}</p>
  </div>;
}
