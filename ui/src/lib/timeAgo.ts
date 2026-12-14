import { t as i18nT } from "@/i18n";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const MONTH = 30 * DAY;

export function timeAgo(date: Date | string): string {
  const now = Date.now();
  const then = new Date(date).getTime();
  const seconds = Math.round((now - then) / 1000);

  if (seconds < MINUTE) return i18nT("s.a7f8e7cc0d");
  if (seconds < HOUR) {
    const m = Math.floor(seconds / MINUTE);
    return i18nT("s.a0c0f6b159", { n: m });
  }
  if (seconds < DAY) {
    const h = Math.floor(seconds / HOUR);
    return i18nT("s.512091e144", { n: h });
  }
  if (seconds < WEEK) {
    const d = Math.floor(seconds / DAY);
    return i18nT("s.1203b99d64", { n: d });
  }
  if (seconds < MONTH) {
    const w = Math.floor(seconds / WEEK);
    return i18nT("s.fd331ea22a", { n: w });
  }
  const mo = Math.floor(seconds / MONTH);
  return i18nT("s.ab9bad28f0", { n: mo });
}
