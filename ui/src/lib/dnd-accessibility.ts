import type { Announcements, ScreenReaderInstructions } from "@dnd-kit/core";
import { t as i18nT } from "@/i18n";

/**
 * Localized screen-reader copy for @dnd-kit. The English strings match the
 * library defaults, so English output is unchanged.
 */
export function dndAccessibility(): { announcements: Announcements; screenReaderInstructions: ScreenReaderInstructions } {
  return {
    screenReaderInstructions: {
      draggable: i18nT("s.dnd_instructions"),
    },
    announcements: {
      onDragStart: ({ active }) => i18nT("s.dnd_picked_up", { id: String(active.id) }),
      onDragOver: ({ active, over }) => over
        ? i18nT("s.dnd_moved_over", { id: String(active.id), overId: String(over.id) })
        : i18nT("s.dnd_not_over", { id: String(active.id) }),
      onDragEnd: ({ active, over }) => over
        ? i18nT("s.dnd_dropped_over", { id: String(active.id), overId: String(over.id) })
        : i18nT("s.dnd_dropped", { id: String(active.id) }),
      onDragCancel: ({ active }) => i18nT("s.dnd_cancelled", { id: String(active.id) }),
    },
  };
}
