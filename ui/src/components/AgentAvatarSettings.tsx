import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, LoaderCircle, Trash2 } from "lucide-react";
import { agentsApi } from "@/api/agents";
import type { AgentDetail as AgentDetailRecord } from "@paperclipai/shared";
import { describeError } from "@/api/errors";
import { Button } from "@/components/ui/button";
import { queryKeys } from "@/lib/queryKeys";
import { AgentCharacter } from "@/components/AgentCharacter";

const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_SOURCE_BYTES = 5 * 1024 * 1024;
const OUTPUT_SIDE = 512;
// Server limit: 512 KiB of base64-encoded image bytes.
const MAX_OUTPUT_BASE64 = Math.floor(512 * 1024 * 4 / 3);

/** Decode a picked file, scale it to fit 512px and return plain base64 PNG bytes. */
async function fileToPngBase64(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("تعذّر قراءة الصورة"));
      img.src = url;
    });
    const scale = Math.min(1, OUTPUT_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("المتصفح لا يدعم معالجة الصورة");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/png");
    const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
    if (base64.length > MAX_OUTPUT_BASE64) throw new Error("الصورة كبيرة جداً بعد المعالجة، جرّب صورة أبسط");
    return base64;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Per-agent image control: upload a new picture or revert to the generated character. */
export function AgentAvatarSettings({ agent }: { agent: AgentDetailRecord }) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const hasCustomImage = Boolean(agent.appearance?.customAvatarAssetId);

  const avatarMutation = useMutation({
    mutationFn: async (imageBase64: string | null) => agentsApi.setAvatar(agent.companyId, agent.id, imageBase64),
    onSuccess: () => {
      setError(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.agents.detail(agent.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.agents.list(agent.companyId) });
    },
    onError: (err) => setError(describeError(err).body),
  });

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("استخدم صورة PNG أو JPEG أو WebP");
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      setError("حجم الصورة يتجاوز 5 ميغابايت");
      return;
    }
    try {
      const base64 = await fileToPngBase64(file);
      avatarMutation.mutate(base64);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر معالجة الصورة");
    }
  }

  return (
    <section className="flex items-center gap-4 rounded-lg border border-border p-4" aria-label="صورة الوكيل">
      <AgentCharacter agent={agent} size={96} state="idle" motion="still" />
      <div className="flex flex-col gap-2">
        <div className="text-sm font-medium">صورة الوكيل</div>
        <div className="text-xs text-muted-foreground">تظهر في المخطط وفي صفحة الوكيل. الصيغ المقبولة: PNG أو JPEG أو WebP.</div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={avatarMutation.isPending}
            onClick={() => inputRef.current?.click()}
          >
            {avatarMutation.isPending ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : <Camera className="mr-2 size-4" />}
            تغيير الصورة
          </Button>
          {hasCustomImage && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={avatarMutation.isPending}
              onClick={() => avatarMutation.mutate(null)}
            >
              <Trash2 className="mr-2 size-4" />
              إزالة الصورة المخصصة
            </Button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES.join(",")}
          className="hidden"
          onChange={(event) => {
            void handleFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      </div>
    </section>
  );
}
