import { Loader2 } from "lucide-react";
import { t as i18nT } from "@/i18n";

export function InteractionPreparationNotice() {
  return (
    <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 aria-hidden className="h-4 w-4 animate-spin" />{i18nT("s.5f42579d15")}</div>
  );
}
