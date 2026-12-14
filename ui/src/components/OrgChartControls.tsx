import type { ReactNode } from "react";
import { Maximize2, Minus, Plus } from "lucide-react";
import { Button } from "./ui/button";
import { t as i18nT } from "@/i18n";

export interface OrgChartActions {
  zoomIn: () => void;
  zoomOut: () => void;
  fit: () => void;
}

/** Shared camera controls can stay mounted while the chart view fades away. */
export function OrgChartControls({ zoomIn, zoomOut, fit, children }: OrgChartActions & { children?: ReactNode }) {
  return (
    <div className="org-chart-controls flex items-center gap-2" role="group" aria-label={i18nT("s.d67f810945")}>
      <div className="design-view-toggle" role="group" aria-label={i18nT("s.97a76e0042")}>
        <Button variant="ghost" size="icon-sm" className="design-toolbar-icon" aria-label={i18nT("s.a4ae4b24a1")} title={i18nT("s.a4ae4b24a1")} onClick={zoomOut}><Minus className="size-4" /></Button>
        <Button variant="ghost" size="icon-sm" className="design-toolbar-icon" aria-label={i18nT("s.4fc05f2763")} title={i18nT("s.4fc05f2763")} onClick={zoomIn}><Plus className="size-4" /></Button>
        <Button variant="ghost" size="icon-sm" className="design-toolbar-icon" aria-label={i18nT("s.f859f2dc4f")} title={i18nT("s.f859f2dc4f")} onClick={fit}><Maximize2 className="size-4" /></Button>
      </div>
      {children}
    </div>
  );
}
