import { useCallback } from "react";
import { getWorktreeUiBranding } from "../lib/worktree-branding";
import { useCopyAction } from "../lib/use-copy-action";
import { t as i18nT } from "@/i18n";

export function WorktreeBanner() {
  const branding = getWorktreeUiBranding();
  const { copied, failed, copy } = useCopyAction();

  const handleCopyName = useCallback(() => {
    if (!branding) return;
    void copy(branding.name);
  }, [branding, copy]);

  if (!branding) return null;

  return (
    <div
      className="relative overflow-hidden border-b px-3 py-1.5 text-(length:--text-micro) font-medium tracking-(--tracking-caps) uppercase"
      style={{
        backgroundColor: branding.color,
        color: branding.textColor,
        borderColor: `${branding.textColor}22`,
        boxShadow: `inset 0 -1px 0 ${branding.textColor}18`,
        backgroundImage: `linear-gradient(90deg, ${branding.textColor}14, transparent 28%, transparent 72%, ${branding.textColor}12), repeating-linear-gradient(135deg, transparent 0 10px, ${branding.textColor}08 10px 20px)`,
      }}
    >
      <div className="flex items-center gap-2 overflow-hidden whitespace-nowrap">
        <span className="shrink-0 opacity-70">{i18nT("s.fad0554cb2")}</span>
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70" aria-hidden="true" />
        <button
          type="button"
          onClick={handleCopyName}
          title={i18nT("s.e6a8f0819a")}
          className="truncate font-semibold tracking-(--tracking-eyebrow) cursor-pointer hover:opacity-80 transition-opacity bg-transparent border-none p-0 text-current uppercase text-(length:--text-micro)"
        >
          {copied ? i18nT("s.b7c3ca0ee3") : failed ? i18nT("s.bd5acbff63") : branding.name}
        </button>
      </div>
    </div>
  );
}
