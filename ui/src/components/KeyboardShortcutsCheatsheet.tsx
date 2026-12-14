import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { t as i18nT } from "@/i18n";

interface ShortcutEntry {
  keys: string[];
  label: string;
  /** Render keys as a simultaneous chord (joined with "+") rather than a
   *  "then" sequence. */
  combo?: boolean;
}

interface ShortcutSection {
  title: string;
  shortcuts: ShortcutEntry[];
}

const sections: ShortcutSection[] = [
  {
    title: "Inbox",
    shortcuts: [
      { keys: ["j"], get label() { return i18nT("s.260ff8ae71"); } },
      { keys: ["↓"], get label() { return i18nT("s.260ff8ae71"); } },
      { keys: ["k"], get label() { return i18nT("s.b4f57cd0cd"); } },
      { keys: ["↑"], get label() { return i18nT("s.b4f57cd0cd"); } },
      { keys: ["←"], get label() { return i18nT("s.a03b4f0932"); } },
      { keys: ["→"], get label() { return i18nT("s.2782c7b013"); } },
      { keys: ["Enter"], get label() { return i18nT("s.8daad27b53"); } },
      { keys: ["a"], get label() { return i18nT("s.431393945d"); } },
      { keys: ["y"], get label() { return i18nT("s.431393945d"); } },
      { keys: ["r"], get label() { return i18nT("s.c1ee860bc3"); } },
      { keys: ["U"], get label() { return i18nT("s.5eeffe7d45"); } },
    ],
  },
  {
    title: "Task detail",
    shortcuts: [
      { keys: ["y"], get label() { return i18nT("s.951d5d3345"); } },
      { keys: ["g", "i"], get label() { return i18nT("s.5f9aa7f3e0"); } },
      { keys: ["g", "c"], get label() { return i18nT("s.07e205c213"); } },
    ],
  },
  {
    title: "Decisions",
    shortcuts: [
      { keys: ["j"], get label() { return i18nT("s.260ff8ae71"); } },
      { keys: ["↓"], get label() { return i18nT("s.260ff8ae71"); } },
      { keys: ["k"], get label() { return i18nT("s.b4f57cd0cd"); } },
      { keys: ["↑"], get label() { return i18nT("s.b4f57cd0cd"); } },
      { keys: ["Enter"], get label() { return i18nT("s.1eb7863a79"); } },
      { keys: ["x"], get label() { return i18nT("s.23b115f9de"); } },
    ],
  },
  {
    title: "Global",
    shortcuts: [
      { keys: ["/"], get label() { return i18nT("s.b6208acd99"); } },
      { keys: ["c"], get label() { return i18nT("s.17b2b838c5"); } },
      { keys: ["["], get label() { return i18nT("s.8b9b1bbd66"); } },
      { keys: ["]"], get label() { return i18nT("s.5cb5c9c469"); } },
      { keys: ["?"], get label() { return i18nT("s.9855e6634e"); } },
    ],
  },
];

function KeyCap({ children }: { children: string }) {
  return (
    <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-border bg-muted px-1.5 font-mono text-xs font-medium text-foreground shadow-(--shadow-extract-10)">
      {children}
    </kbd>
  );
}

export function KeyboardShortcutsCheatsheetContent() {
  return (
    <>
      <div className="divide-y divide-border border-t border-border">
        {sections.map((section) => (
          <div key={section.title} className="px-5 py-3">
            <h3 className="mb-2 text-(length:--text-micro) font-semibold uppercase tracking-wider text-muted-foreground">
              {section.title}
            </h3>
            <div className="space-y-1.5">
              {section.shortcuts.map((shortcut) => (
                <div
                  key={shortcut.label + shortcut.keys.join()}
                  className="flex items-center justify-between gap-4"
                >
                  <span className="text-sm text-foreground/90">{shortcut.label}</span>
                  <div className="flex items-center gap-1">
                    {shortcut.keys.map((key, i) => (
                      <span key={key} className="flex items-center gap-1">
                        {i > 0 && (
                          <span className="text-xs text-muted-foreground">
                            {shortcut.combo ? "+" : "then"}
                          </span>
                        )}
                        <KeyCap>{key}</KeyCap>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="border-t border-border px-5 py-3">
        <p className="text-xs text-muted-foreground">{i18nT("s.ea683ad616")}{" "}<KeyCap>{i18nT("s.1f7a4f9e2f")}</KeyCap>{" "}{i18nT("s.c98d9e3c3f")}</p>
      </div>
    </>
  );
}

export function KeyboardShortcutsCheatsheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md gap-0 p-0 overflow-hidden" showCloseButton={false}>
        <DialogHeader className="px-5 pt-5 pb-3">
          <DialogTitle className="text-base">{i18nT("s.266695479a")}</DialogTitle>
        </DialogHeader>
        <KeyboardShortcutsCheatsheetContent />
      </DialogContent>
    </Dialog>
  );
}
