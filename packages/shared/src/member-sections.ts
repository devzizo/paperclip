import { z } from "zod";

/** The parts of a company that a member's access can be limited to. */
export const MEMBER_SECTIONS = [
  "dashboard",
  "inbox",
  "chats",
  "tasks",
  "routines",
  "agents",
  "plugins",
  "settings",
] as const;
export type MemberSection = (typeof MEMBER_SECTIONS)[number];

export const SECTION_ACCESS_DENIED_CODE = "section_access_denied";

/** `null` means every section. An empty list means none. */
export const memberSectionsSchema = z.array(z.enum(MEMBER_SECTIONS))
  .transform((values) => MEMBER_SECTIONS.filter((section) => values.includes(section)))
  .nullable();

/** Owners and admins always reach every section, so nobody can lock a company out. */
export function roleHasEverySection(role: string | null | undefined) {
  return role === "owner" || role === "admin";
}

/** The sections a membership is limited to, or `null` when it is not limited. */
export function limitedSections(
  membership: { membershipRole?: string | null; sections?: readonly MemberSection[] | null } | null | undefined,
): readonly MemberSection[] | null {
  if (!membership?.sections || roleHasEverySection(membership.membershipRole)) return null;
  return membership.sections;
}
