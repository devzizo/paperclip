import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ResponsibilityArea } from "@paperclipai/shared";
import { describeError } from "@/api/errors";
import { responsibilityAreasApi } from "@/api/responsibilities";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useResolvedViewerId } from "@/hooks/useResolvedViewerId";
import { Input } from "@/components/ui/input";
import { queryKeys } from "@/lib/queryKeys";
import { t as i18nT, enOnly } from "@/i18n";

type AreaRef = Pick<ResponsibilityArea, "id" | "title" | "status">;

/** The viewer's areas that can take a responsibility (active and proposed). */
export function useResponsibilityAreas(companyId: string | null | undefined, enabled = true) {
  const { userId } = useResolvedViewerId({ enabled });
  return useQuery({
    queryKey: [...queryKeys.responsibilities.areas(companyId ?? "__none__"), userId],
    queryFn: () => responsibilityAreasApi.list(companyId!),
    enabled: enabled && !!companyId && !!userId,
  });
}

function useAreaMutationRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.responsibilities.all });
}

/** "Add an area": one name. An existing area with the same name is returned instead of a copy. */
export function AddAreaDialog({
  open,
  onOpenChange,
  companyId,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  onCreated?: (area: ResponsibilityArea) => void;
}) {
  const refresh = useAreaMutationRefresh();
  const [title, setTitle] = useState("");
  const create = useMutation({
    mutationFn: () => responsibilityAreasApi.create(companyId, { title: title.trim() }),
    onSuccess: (area) => {
      void refresh();
      onCreated?.(area);
      onOpenChange(false);
    },
  });
  const reset = create.reset;
  useEffect(() => {
    if (!open) return;
    setTitle("");
    reset();
  }, [open, reset]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || create.isPending) return;
    create.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form className="flex flex-col gap-5" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{i18nT("s.ee29dacb56")}</DialogTitle>
            <DialogDescription>{i18nT("s.5b641a1076")}</DialogDescription>
          </DialogHeader>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-foreground">{i18nT("s.709a23220f")}</span>
            <Input
              autoFocus
              value={title}
              maxLength={200}
              placeholder={i18nT("s.7360a2f641")}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          {create.error ? (
            <p role="alert" className="text-sm text-destructive">{i18nT("s.492a221d98")}{" "}{describeError(create.error).body}
            </p>
          ) : null}
          <DialogFooter className="items-center sm:justify-between">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>{i18nT("s.77dfd2135f")}</Button>
            <Button type="submit" disabled={!title.trim() || create.isPending}>
              {create.isPending ? i18nT("s.ffb2e628b0") : i18nT("s.09692bd011")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Rename an area. Areas are company-wide, so everyone sees the new name. */
export function RenameAreaDialog({
  area,
  onOpenChange,
}: {
  /** The area to rename; null closes the dialog. */
  area: AreaRef | null;
  onOpenChange: (open: boolean) => void;
}) {
  const refresh = useAreaMutationRefresh();
  const [title, setTitle] = useState("");
  const rename = useMutation({
    mutationFn: () => responsibilityAreasApi.update(area!.id, { title: title.trim() }),
    onSuccess: () => {
      void refresh();
      onOpenChange(false);
    },
  });
  const reset = rename.reset;
  useEffect(() => {
    if (!area) return;
    setTitle(area.title);
    reset();
  }, [area, reset]);

  const unchanged = !area || title.trim() === area.title;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || unchanged || rename.isPending) return;
    rename.mutate();
  };

  return (
    <Dialog open={area !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <form className="flex flex-col gap-5" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{i18nT("s.961b75ddbc")}</DialogTitle>
            <DialogDescription>{i18nT("s.d7f334cae3")}</DialogDescription>
          </DialogHeader>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-foreground">{i18nT("s.709a23220f")}</span>
            <Input autoFocus value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />
          </label>
          {rename.error ? (
            <p role="alert" className="text-sm text-destructive">{i18nT("s.56940acc15")}{" "}{describeError(rename.error).body}
            </p>
          ) : null}
          <DialogFooter className="items-center sm:justify-between">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>{i18nT("s.77dfd2135f")}</Button>
            <Button type="submit" disabled={!title.trim() || unchanged || rename.isPending}>
              {rename.isPending ? i18nT("s.56a2285c5b") : i18nT("s.8ce686405a")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Archive an area. Its responsibilities stay filed under it (the server keeps
 * them), so say so and point at moving them first.
 */
export function ArchiveAreaDialog({
  area,
  ownedHere,
  onOpenChange,
}: {
  area: AreaRef | null;
  /** How many of this person's responsibilities sit in it. */
  ownedHere: number;
  onOpenChange: (open: boolean) => void;
}) {
  const refresh = useAreaMutationRefresh();
  const archive = useMutation({
    mutationFn: () => responsibilityAreasApi.update(area!.id, { status: "archived" }),
    onSuccess: () => {
      void refresh();
      onOpenChange(false);
    },
  });
  const reset = archive.reset;
  useEffect(() => {
    if (area) reset();
  }, [area, reset]);

  return (
    <AlertDialog open={area !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{i18nT("s.2621c6fd51")}{" "}{area?.title}?</AlertDialogTitle>
          <AlertDialogDescription>{i18nT("s.53f7e9976d")}{ownedHere > 0
              ? i18nT("s.1b8755041e", { v0: ownedHere === 1 ? "responsibility" : `${ownedHere} responsibilities`, v1: enOnly(ownedHere === 1 ? "s" : ""), v2: ownedHere === 1 ? i18nT("s.6c5522ca8a") : i18nT("s.98910a6e9a") })
              : ""}{" "}{i18nT("s.7b6285e08d")}</AlertDialogDescription>
        </AlertDialogHeader>
        {archive.error ? (
          <p role="alert" className="text-sm text-destructive">{i18nT("s.efb5880b79")}{" "}{describeError(archive.error).body}
          </p>
        ) : null}
        <AlertDialogFooter className="items-center sm:justify-between">
          <AlertDialogCancel>{i18nT("s.d9f3692497")}</AlertDialogCancel>
          <Button disabled={archive.isPending} onClick={() => archive.mutate()}>
            {archive.isPending ? i18nT("s.b5a3d796a6") : i18nT("s.e110216e3d")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Restore an archived area (one click; errors are returned to the caller). */
export function useRestoreArea() {
  const refresh = useAreaMutationRefresh();
  return useMutation({
    mutationFn: (areaId: string) => responsibilityAreasApi.update(areaId, { status: "active" }),
    onSuccess: () => void refresh(),
  });
}
