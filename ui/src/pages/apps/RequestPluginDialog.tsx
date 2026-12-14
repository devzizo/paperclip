import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createUuid } from "@/lib/uuid";
import { describeError } from "@/api/errors";
import { issuesApi } from "@/api/issues";
import { useCompany } from "@/context/CompanyContext";
import { queryKeys } from "@/lib/queryKeys";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { captureProductAnalyticsEvent } from "@/lib/analytics/product-analytics";
import { t as i18nT } from "@/i18n";

interface PluginRequestSubmission {
  idempotencyKey: string;
  companyId: string;
  title: string;
  description: string;
  hasWebsite: boolean;
  notificationOptIn: boolean;
}

export function RequestPluginDialog({ searchedName }: { searchedName: string }) {
  const { selectedCompanyId } = useCompany();
  const queryClient = useQueryClient();
  const submission = useMutation({
    mutationFn: ({ companyId, title, description, idempotencyKey }: PluginRequestSubmission) =>
      issuesApi.create(companyId, { title, description, status: "backlog", allowDuplicate: true, idempotencyKey }),
    onSuccess: (_, { companyId, hasWebsite, notificationOptIn }) => {
      captureProductAnalyticsEvent("plugin_request_submitted", {
        source: "plugins_empty_search",
        has_website: String(hasWebsite),
        notification_opt_in: String(notificationOptIn),
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.issues.list(companyId) });
    },
  });
  const [open, setOpen] = useState(false);
  const [notify, setNotify] = useState(false);

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (submission.isPending) return;
      if (next) {
        submission.reset();
        setNotify(false);
      }
      setOpen(next);
    }}>
      <DialogTrigger asChild><Button size="sm">{i18nT("s.0bf2cd102e")}</Button></DialogTrigger>
      <DialogContent className={ANALYTICS_MASK_CLASS} showCloseButton={!submission.isPending}>
        {submission.isSuccess ? <>
          <DialogHeader>
            <DialogTitle>{i18nT("s.43dc47b255")}</DialogTitle>
            <DialogDescription>{i18nT("s.bfce8ef619")}{" "}{submission.data.identifier}.</DialogDescription>
          </DialogHeader>
          <DialogFooter><DialogClose asChild><Button>{i18nT("s.e9b450d14b")}</Button></DialogClose></DialogFooter>
        </> : <>
        <DialogHeader>
          <DialogTitle>{i18nT("s.53e419d106")}</DialogTitle>
          <DialogDescription>{i18nT("s.e7c886fb1d")}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-5" onSubmit={(event) => {
          event.preventDefault();
          if (!selectedCompanyId || submission.isPending) return;
          const data = new FormData(event.currentTarget);
          const name = String(data.get("name") ?? "").trim();
          const url = String(data.get("url") ?? "").trim();
          const description = [
            url && `Website: ${url}`,
            notify && `Email me when available: ${data.get("email")}`,
          ].filter(Boolean).join("\n\n");
          const title = name ? i18nT("s.bb33eaa12c", { name: name }) : i18nT("s.0bf2cd102e");
          const previous = submission.variables;
          const idempotencyKey = previous?.companyId === selectedCompanyId
            && previous.title === title && previous.description === description
            ? previous.idempotencyKey : createUuid();
          submission.mutate({
            idempotencyKey,
            companyId: selectedCompanyId,
            title,
            description,
            hasWebsite: Boolean(url),
            notificationOptIn: notify,
          });
        }}>
          <div className="grid gap-2">
            <Label htmlFor="requested-plugin-name">{i18nT("s.2b1d1da235")}</Label>
            <Input id="requested-plugin-name" name="name" defaultValue={searchedName.trim()} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="requested-plugin-url">{i18nT("s.e397cb2490")}</Label>
            <Input id="requested-plugin-url" name="url" type="url" placeholder="https://example.com" />
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="requested-plugin-notify" checked={notify} onCheckedChange={(checked) => setNotify(checked === true)} />
            <Label htmlFor="requested-plugin-notify">{i18nT("s.ebca840826")}</Label>
          </div>
          {notify && <div className="grid gap-2">
            <Label htmlFor="requested-plugin-email">{i18nT("s.be5effc384")}</Label>
            <Input id="requested-plugin-email" name="email" type="email" autoComplete="email" required />
          </div>}
          {submission.error && <p role="alert" className="text-sm text-destructive">{i18nT("s.dea6416e3a")}{" "}{describeError(submission.error).body}
          </p>}
          <DialogFooter className="flex-row items-center justify-between sm:justify-between">
            <DialogClose asChild><Button type="button" variant="ghost" disabled={submission.isPending}>{i18nT("s.77dfd2135f")}</Button></DialogClose>
            <Button type="submit" disabled={!selectedCompanyId || submission.isPending}>
              {submission.isPending ? i18nT("s.25bdf9860e") : i18nT("s.8a9051c613")}
            </Button>
          </DialogFooter>
        </form>
        </>}
      </DialogContent>
    </Dialog>
  );
}
