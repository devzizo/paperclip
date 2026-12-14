import { Button } from "@/components/ui/button";
import { t as i18nT } from "@/i18n";

export function AiConnectionLegacyNotice({
  onAdopt,
  readOnly = false,
}: {
  onAdopt: () => void;
  readOnly?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <h3 className="text-sm font-semibold">{i18nT("s.2c1af4b0d3")}</h3>
      <p className="text-sm text-muted-foreground">{i18nT("s.ae66ae6f5b")}</p>
      {!readOnly && (
        <Button variant="outline" className="self-start" onClick={onAdopt}>{i18nT("s.586d7ceac3")}</Button>
      )}
    </div>
  );
}
