import { useMemo } from "react";
import { parseCsv } from "@/lib/csv-preview";
import { t as i18nT } from "@/i18n";

const MAX_VISIBLE_ROWS = 500;
const MAX_VISIBLE_COLUMNS = 100;

export function CsvPreview({ text, title }: { text: string; title: string }) {
  const parsed = useMemo(() => {
    try { return { rows: parseCsv(text), error: null }; }
    catch (error) { return { rows: [], error: (error as Error).message }; }
  }, [text]);
  if (parsed.error) return <p role="alert" className="p-4 text-sm text-muted-foreground">{parsed.error}</p>;
  if (!parsed.rows.length) return <p className="p-4 text-sm text-muted-foreground">{i18nT("s.2846e066c0")}</p>;
  const [header, ...rows] = parsed.rows;
  const columnCount = parsed.rows.reduce((count, row) => Math.max(count, row.length), 0);
  const columns = Array.from({ length: Math.min(columnCount, MAX_VISIBLE_COLUMNS) }, (_, index) => index);
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2 text-xs text-muted-foreground" role="status">
        <span className="font-medium text-foreground">{i18nT("s.52a7434de0")}</span>
        <span>{rows.length.toLocaleString()} {rows.length === 1 ? i18nT("s.e8cdc05b34") : i18nT("s.6c30d26153")}</span>
        <span>{columnCount.toLocaleString()} {columnCount === 1 ? i18nT("s.aa60230ab0") : i18nT("s.4f1b1dbede")}</span>
        {(rows.length > MAX_VISIBLE_ROWS || columnCount > MAX_VISIBLE_COLUMNS) && <span>{i18nT("s.cb16f89901")}{" "}{Math.min(rows.length, MAX_VISIBLE_ROWS)}{" "}{i18nT("s.a01acb4176")}{" "}{columns.length}{" "}{i18nT("s.99bc658cb5")}</span>}
      </div>
      <div className="min-h-0 flex-1 overflow-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset" role="region" aria-label={i18nT("s.86ee7836b3", { title: title })} tabIndex={0}>
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{title}{" "}{i18nT("s.a119d59075")}</caption>
          <thead className="sticky top-0 z-10 bg-muted">
            <tr><th scope="col" className="w-10 border-b border-border px-3 py-3 text-end font-mono text-xs text-muted-foreground"><span className="sr-only">{i18nT("s.9bf7a8e890")}</span>#</th>
              {columns.map((column) => <th key={column} scope="col" className="whitespace-nowrap border-b border-border px-4 py-3 text-start font-medium">{header[column] || `Column ${column + 1}`}</th>)}
            </tr>
          </thead>
          <tbody>{rows.slice(0, MAX_VISIBLE_ROWS).map((row, index) => <tr key={index} className="even:bg-muted/30 hover:bg-accent/50">
            <th scope="row" className="border-b border-border/50 px-3 py-2 text-end font-mono text-xs font-normal text-muted-foreground">{index + 1}</th>
            {columns.map((column) => <td key={column} className="whitespace-pre-wrap border-b border-border/50 px-4 py-2 align-top">{row[column] ?? ""}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
