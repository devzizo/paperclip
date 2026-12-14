import type { MouseEvent } from "react";
import { Loader2, LogIn, LogOut } from "lucide-react";
import type { ResourceMembershipState } from "@paperclipai/shared";
import { Button } from "@/components/ui/button";
import { cn } from "../lib/utils";
import { t as i18nT } from "@/i18n";

interface MembershipActionProps {
  state: ResourceMembershipState;
  resourceName: string;
  pending?: boolean;
  pendingState?: ResourceMembershipState | null;
  compact?: boolean;
  onJoin: () => void;
  onLeave: () => void;
}

export function MembershipAction({
  state,
  resourceName,
  pending = false,
  pendingState = null,
  compact = false,
  onJoin,
  onLeave,
}: MembershipActionProps) {
  const isLeft = state === "left";
  const label = pending
    ? pendingState === "left" ? i18nT("s.08f850d598") : i18nT("s.757a266e75")
    : isLeft ? i18nT("s.e0d73143de") : i18nT("s.7e3520a973");
  const ariaLabel = `${isLeft ? "Join" : "Leave"} ${resourceName}`;
  const Icon = pending ? Loader2 : isLeft ? LogIn : LogOut;

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (pending) return;
    if (isLeft) onJoin();
    else onLeave();
  }

  return (
    <span
      className={cn(
        "flex w-(--sz-66px) shrink-0 justify-end",
        !isLeft && !compact
          ? "opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
          : "opacity-100",
      )}
    >
      <Button
        type="button"
        size="xs"
        variant="ghost"
        aria-label={ariaLabel}
        aria-busy={pending ? "true" : undefined}
        disabled={pending}
        onClick={handleClick}
        className="w-(--sz-66px)"
      >
        <Icon className={cn("h-3 w-3", pending && "motion-safe:animate-spin")} />
        <span>{label}</span>
      </Button>
    </span>
  );
}
