import { googleWorkspaceToolTitle, type Agent } from "@paperclipai/shared";
import type { CompanyUserProfile } from "./company-members";
import { formatReviewPolicyValue } from "./review-policy";
import { t as i18nT } from "@/i18n";

type ActivityDetails = Record<string, unknown> | null | undefined;

type ActivityParticipant = {
  type: "agent" | "user";
  agentId?: string | null;
  userId?: string | null;
};

type ActivityIssueReference = {
  id?: string | null;
  identifier?: string | null;
  title?: string | null;
};

interface ActivityFormatOptions {
  agentMap?: Map<string, Agent>;
  userProfileMap?: Map<string, CompanyUserProfile>;
  currentUserId?: string | null;
}

const ACTIVITY_ROW_VERBS: Record<string, string> = {
  get "case.created"() { return i18nT("s.21c50805b5"); },
  get "case.updated"() { return i18nT("s.13a1891af7"); },
  get "case.fields_changed"() { return i18nT("s.193f7bbf08"); },
  get "case.status_changed"() { return i18nT("s.9653d60072"); },
  get "case.issue_linked"() { return i18nT("s.894d0f4e7e"); },
  get "case.issue_unlinked"() { return i18nT("s.995564b32b"); },
  get "case.child_linked"() { return i18nT("s.efdd683495"); },
  get "case.attachment_added"() { return i18nT("s.cacae1ef9d"); },
  get "case.label_added"() { return i18nT("s.afdbb3bab6"); },
  get "case.label_removed"() { return i18nT("s.006db3b1ab"); },
  get "case.document_revised"() { return i18nT("s.cf329ebbc2"); },
  get "case.handoff_requested"() { return i18nT("s.5b41aaa246"); },
  get "case.handoff_applied"() { return i18nT("s.8249f65135"); },
  get "case.handoff_delivered"() { return i18nT("s.68922fb78e"); },
  get "case.handoff_retry_requested"() { return i18nT("s.333b12f9c9"); },
  get "case.handoff_cancelled"() { return i18nT("s.9063db44e1"); },
  get "case.handoff_completed"() { return i18nT("s.231e564db4"); },
  get "issue.created"() { return i18nT("s.21c50805b5"); },
  get "issue.updated"() { return i18nT("s.13a1891af7"); },
  get "issue.read_marked"() { return i18nT("s.a7afddb682"); },
  get "issue.read_unmarked"() { return i18nT("s.d353ab0a38"); },
  get "issue.checked_out"() { return i18nT("s.65c54bb28c"); },
  get "issue.released"() { return i18nT("s.6cab07fc46"); },
  get "issue.comment_added"() { return i18nT("s.a32bb2202f"); },
  get "issue.comment_cancelled"() { return i18nT("s.f36ce8161e"); },
  get "issue.queued_comment_edited"() { return i18nT("s.930ef35d78"); },
  get "issue.queued_comments_reordered"() { return i18nT("s.bc1be5b7d4"); },
  get "issue.queued_comment_discarded"() { return i18nT("s.b38b73492b"); },
  get "issue.comment_deleted"() { return i18nT("s.e9677e3e62"); },
  get "issue.attachment_added"() { return i18nT("s.125a11e61d"); },
  get "issue.attachment_removed"() { return i18nT("s.7a77b5fb4d"); },
  get "issue.document_created"() { return i18nT("s.449eeb4176"); },
  get "issue.document_updated"() { return i18nT("s.450c327e61"); },
  get "issue.document_locked"() { return i18nT("s.c43df9df4e"); },
  get "issue.document_unlocked"() { return i18nT("s.e9f299c2c1"); },
  get "issue.document_deleted"() { return i18nT("s.5669aec837"); },
  get "issue.monitor_scheduled"() { return i18nT("s.876c868bbf"); },
  get "issue.monitor_triggered"() { return i18nT("s.01830225eb"); },
  get "issue.monitor_cleared"() { return i18nT("s.6ed87b5257"); },
  get "issue.monitor_skipped"() { return i18nT("s.330306ec09"); },
  get "issue.monitor_exhausted"() { return i18nT("s.1802985d56"); },
  get "issue.monitor_recovery_wake_queued"() { return i18nT("s.34e7880cc9"); },
  get "issue.monitor_recovery_issue_created"() { return i18nT("s.d211716701"); },
  get "issue.monitor_escalated_to_board"() { return i18nT("s.ea16a659c3"); },
  get "issue.commented"() { return i18nT("s.a32bb2202f"); },
  get "issue.deleted"() { return i18nT("s.b639f5cc71"); },
  get "issue.successful_run_handoff_required"() { return i18nT("s.79c739e68b"); },
  get "issue.successful_run_handoff_resolved"() { return i18nT("s.367b3bf26f"); },
  get "issue.successful_run_handoff_escalated"() { return i18nT("s.3db04a36af"); },
  get "issue.accepted_plan_decomposition_updated"() { return i18nT("s.b1d12dad3f"); },
  get "issue.recovery_action_opened"() { return i18nT("s.8f7cb45980"); },
  get "issue.workspace_recovered"() { return i18nT("s.057eaf91b6"); },
  get "issue.retry_continued_from_saved_work"() { return i18nT("s.a4066f16e2"); },
  get "issue.workspace_recovery_requested"() { return i18nT("s.bf57931c43"); },
  get "issue.previous_run_files_waiting"() { return i18nT("s.72cdc1e439"); },
  get "issue.previous_run_files_lost"() { return i18nT("s.cefe377c31"); },
  get "issue.recovery_action_resolved"() { return i18nT("s.542a9f6b69"); },
  get "issue.recovery_action_escalated"() { return i18nT("s.37f8a5273e"); },
  get "agent.created"() { return i18nT("s.21c50805b5"); },
  get "agent.updated"() { return i18nT("s.13a1891af7"); },
  get "agent.paused"() { return i18nT("s.11b1b5ec91"); },
  get "agent.resumed"() { return i18nT("s.8481cbac2a"); },
  get "agent.error_cleared"() { return i18nT("s.7ce22f93dd"); },
  get "agent.terminated"() { return i18nT("s.c64eb44f8c"); },
  get "agent.key_created"() { return i18nT("s.18f9314bb1"); },
  get "agent.budget_updated"() { return i18nT("s.03c6865900"); },
  get "agent.runtime_session_reset"() { return i18nT("s.bb4d7ec95a"); },
  get "heartbeat.invoked"() { return i18nT("s.c2933c48e7"); },
  get "heartbeat.cancelled"() { return i18nT("s.00521b540c"); },
  get "heartbeat.output_stale_source_resolved"() { return i18nT("s.727372f434"); },
  get "heartbeat.output_stale_recovery_recursion_refused"() { return i18nT("s.43d6aa0bac"); },
  get "approval.created"() { return i18nT("s.8348a7738a"); },
  get "approval.approved"() { return i18nT("s.c9560d94ee"); },
  get "approval.rejected"() { return i18nT("s.1f087a5954"); },
  // Interaction outcomes (PAP-16506). An agent may now resolve one — including a
  // review of its own work — so these must read as outcomes in the feed instead
  // of falling through to the raw "issue thread interaction accepted" action id.
  // `details.interactionKind` sharpens the wording; see INTERACTION_OUTCOME_LABELS.
  get "issue.thread_interaction_created"() { return i18nT("s.abd553f4a4"); },
  get "issue.thread_interaction_accepted"() { return i18nT("s.241c5ce297"); },
  get "issue.thread_interaction_rejected"() { return i18nT("s.ea374d068d"); },
  get "issue.thread_interaction_answered"() { return i18nT("s.19185e0b1d"); },
  get "issue.thread_interaction_withdrawn"() { return i18nT("s.a122572e91"); },
  get "issue.thread_interaction_cancelled"() { return i18nT("s.6a23d98b21"); },
  get "issue.thread_interaction_skipped"() { return i18nT("s.81653cb736"); },
  get "issue.thread_interaction_dismissed"() { return i18nT("s.5affda5602"); },
  get "issue.thread_interaction_expired"() { return i18nT("s.80709c94d2"); },
  get "issue.thread_interaction_item_verdicts_submitted"() { return i18nT("s.a10d3823e5"); },
  get "issue.stalled_review_decided"() { return i18nT("s.be62350b73"); },
  get "project.created"() { return i18nT("s.21c50805b5"); },
  get "project.updated"() { return i18nT("s.13a1891af7"); },
  get "project.deleted"() { return i18nT("s.b639f5cc71"); },
  get "goal.created"() { return i18nT("s.21c50805b5"); },
  get "goal.updated"() { return i18nT("s.13a1891af7"); },
  get "goal.deleted"() { return i18nT("s.b639f5cc71"); },
  get "cost.reported"() { return i18nT("s.b61de6c6f6"); },
  get "cost.recorded"() { return i18nT("s.2488f21d24"); },
  get "company.created"() { return i18nT("s.a52b43414b"); },
  get "company.updated"() { return i18nT("s.62251c75e1"); },
  get "company.archived"() { return i18nT("s.48f0f92b34"); },
  get "company.reactivated"() { return i18nT("s.fb8ef32692"); },
  get "company.budget_updated"() { return i18nT("s.03c6865900"); },
  get "audit.exported"() { return i18nT("s.80a1e30165"); },
  get "tool_app.connected"() { return i18nT("s.c5e23457aa"); },
  get "tool_app.oauth_connected"() { return i18nT("s.5848c72cf2"); },
  get "tool_app.oauth_failed"() { return i18nT("s.84993da183"); },
  get "tool_app.oauth_access_finalized"() { return i18nT("s.ebf6f732c7"); },
  get "tool_app.finished"() { return i18nT("s.2afff83a68"); },
  get "tool_app.reconnected"() { return i18nT("s.e12fbfd10e"); },
  get "tool_application.archived"() { return i18nT("s.69992f1747"); },
  get "tool_connection.created"() { return i18nT("s.21c50805b5"); },
  get "tool_connection.updated"() { return i18nT("s.13a1891af7"); },
  get "tool_connection.archived"() { return i18nT("s.69992f1747"); },
  get "tool_connection.sign_in_cancelled"() { return i18nT("s.a4570aa411"); },
  get "tool_connection.catalog_refresh"() { return i18nT("s.3375d54f9b"); },
  get "tool_connection.installs_synced"() { return i18nT("s.f7e3f044f6"); },
  get "tool_connection.install_access_extended"() { return i18nT("s.26ea2c44db"); },
  get "tool_connection.grant_audience_replaced"() { return i18nT("s.5278e26446"); },
  get "tool_connection.grant_added"() { return i18nT("s.1b884c66a0"); },
  get "tool_connection.grant_revoked"() { return i18nT("s.42c3cf0a4e"); },
  get "tool_connection.google_access_ended"() { return i18nT("s.ea8316ae50"); },
  get "tool_connection.google_access_not_ended"() { return i18nT("s.faff099791"); },
  get "tool_connection.grant_delegated"() { return i18nT("s.3dfc178119"); },
  get "tool_connection.grant_delegation_revoked"() { return i18nT("s.4e34dfbd91"); },
  get "tool_connection.content_deletion_requested"() { return i18nT("s.88c2472921"); },
  get "tool_connection.content_deletion_started"() { return i18nT("s.528592a857"); },
  get "tool_connection.content_deleted"() { return i18nT("s.e745f6d93d"); },
  get "issue.connection_content_deleted"() { return i18nT("s.de85421967"); },
  get "issue.connection_content_deletion_incomplete"() { return i18nT("s.5a63e48663"); },
};

const ISSUE_ACTIVITY_LABELS: Record<string, string> = {
  get "issue.created"() { return i18nT("s.b47ab74f88"); },
  get "issue.updated"() { return i18nT("s.41b47b6779"); },
  get "issue.checked_out"() { return i18nT("s.b678fc7deb"); },
  get "issue.released"() { return i18nT("s.410b561781"); },
  get "issue.comment_added"() { return i18nT("s.089888cace"); },
  get "issue.comment_cancelled"() { return i18nT("s.0f4d334909"); },
  get "issue.queued_comment_edited"() { return i18nT("s.5f9c102050"); },
  get "issue.queued_comments_reordered"() { return i18nT("s.615b814403"); },
  get "issue.queued_comment_discarded"() { return i18nT("s.53086497f2"); },
  get "issue.comment_deleted"() { return i18nT("s.5380472e18"); },
  get "issue.feedback_vote_saved"() { return i18nT("s.f61f9353fc"); },
  get "issue.attachment_added"() { return i18nT("s.d9bbcf848f"); },
  get "issue.attachment_removed"() { return i18nT("s.7b02141d39"); },
  get "issue.document_created"() { return i18nT("s.4cd346e13d"); },
  get "issue.document_updated"() { return i18nT("s.4049183c96"); },
  get "issue.document_locked"() { return i18nT("s.d0c43b05ea"); },
  get "issue.document_unlocked"() { return i18nT("s.b7624f2063"); },
  get "issue.document_deleted"() { return i18nT("s.7d26b4cafe"); },
  get "issue.monitor_scheduled"() { return i18nT("s.66fcb14a8d"); },
  get "issue.monitor_triggered"() { return i18nT("s.f9b085ad34"); },
  get "issue.monitor_cleared"() { return i18nT("s.f5a89bbbd7"); },
  get "issue.monitor_skipped"() { return i18nT("s.e3fec22150"); },
  get "issue.monitor_exhausted"() { return i18nT("s.803f4d5815"); },
  get "issue.monitor_recovery_wake_queued"() { return i18nT("s.dca08418de"); },
  get "issue.monitor_recovery_issue_created"() { return i18nT("s.f33e1c65de"); },
  get "issue.monitor_escalated_to_board"() { return i18nT("s.0544c50029"); },
  get "issue.deleted"() { return i18nT("s.2d766116fd"); },
  get "issue.successful_run_handoff_required"() { return i18nT("s.1441269668"); },
  get "issue.successful_run_handoff_resolved"() { return i18nT("s.a90e4af6af"); },
  get "issue.successful_run_handoff_escalated"() { return i18nT("s.3edeebb61d"); },
  get "issue.cross_issue_influence_cap_rejected"() { return i18nT("s.c945487908"); },
  get "issue.cross_issue_influence_observed"() { return i18nT("s.66f289cee2"); },
  get "issue.attribution_spoof_rejected"() { return i18nT("s.50cbea886c"); },
  get "issue.recovery_action_opened"() { return i18nT("s.af7575855c"); },
  get "issue.workspace_recovered"() { return i18nT("s.00805c3f74"); },
  get "issue.retry_continued_from_saved_work"() { return i18nT("s.40de6236d5"); },
  get "issue.workspace_recovery_requested"() { return i18nT("s.99ecff9432"); },
  get "issue.previous_run_files_waiting"() { return i18nT("s.ec867accd0"); },
  get "issue.previous_run_files_lost"() { return i18nT("s.58ad41c91c"); },
  get "issue.recovery_action_resolved"() { return i18nT("s.98f3db6900"); },
  get "issue.recovery_action_escalated"() { return i18nT("s.0bcb0057e1"); },
  get "issue.accepted_plan_decomposition_updated"() { return i18nT("s.4fd59f0a84"); },
  get "agent.created"() { return i18nT("s.37338e6e03"); },
  get "agent.updated"() { return i18nT("s.ba8ba7f451"); },
  get "agent.paused"() { return i18nT("s.f6f0b34ea7"); },
  get "agent.resumed"() { return i18nT("s.3ef4376343"); },
  get "agent.error_cleared"() { return i18nT("s.58240bedb5"); },
  get "agent.terminated"() { return i18nT("s.f924ce644b"); },
  get "heartbeat.invoked"() { return i18nT("s.de003c631d"); },
  get "heartbeat.cancelled"() { return i18nT("s.e12df8d944"); },
  get "heartbeat.output_stale_source_resolved"() { return i18nT("s.f1e36177b8"); },
  get "heartbeat.output_stale_recovery_recursion_refused"() { return i18nT("s.cf295a667c"); },
  get "approval.created"() { return i18nT("s.8348a7738a"); },
  get "approval.approved"() { return i18nT("s.c9560d94ee"); },
  get "approval.rejected"() { return i18nT("s.1f087a5954"); },
  get "issue.thread_interaction_created"() { return i18nT("s.25ce6271cd"); },
  get "issue.thread_interaction_accepted"() { return i18nT("s.1d08c1ce69"); },
  get "issue.thread_interaction_rejected"() { return i18nT("s.29e4ddd5e9"); },
  get "issue.thread_interaction_answered"() { return i18nT("s.86641e334a"); },
  get "issue.thread_interaction_withdrawn"() { return i18nT("s.6ed843be80"); },
  get "issue.thread_interaction_cancelled"() { return i18nT("s.418051cfce"); },
  get "issue.thread_interaction_skipped"() { return i18nT("s.ec8eebef70"); },
  get "issue.thread_interaction_dismissed"() { return i18nT("s.3984f1f54c"); },
  get "issue.thread_interaction_expired"() { return i18nT("s.2aa4e96081"); },
  get "issue.thread_interaction_item_verdicts_submitted"() { return i18nT("s.d4297d55a5"); },
  get "issue.stalled_review_decided"() { return i18nT("s.aaf6ea1e34"); },
  get "issue.connection_content_deleted"() { return i18nT("s.1e50ee7cbb"); },
  get "issue.connection_content_deletion_incomplete"() { return i18nT("s.1f44ad353f"); },
};

const ENTITY_LABELS: Record<string, string> = {
  get company() { return i18nT("s.6727a9fd53"); },
  get agent() { return i18nT("s.14ff0384aa"); },
  get goal() { return i18nT("s.d32f3a5cf3"); },
  get project() { return i18nT("s.7a4eb11b46"); },
  get routine() { return i18nT("s.cb5e3a688f"); },
  get heartbeat_run() { return i18nT("s.d2d23b35aa"); },
  get approval() { return i18nT("s.91ebfbf640"); },
  get tool_connection() { return i18nT("s.539b1c8bbd"); },
  get tool_application() { return i18nT("s.bffc8dcb9b"); },
};

function readText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function googleProviderAccessResult(details: ActivityDetails): string | null {
  const access = asRecord(details?.providerAccess);
  return access?.provider === "google" ? readText(access.result) : null;
}

function formatToolLabel(details: ActivityDetails): string {
  const name = readText(details?.upstreamToolName)
    ?? readText(details?.tool)?.replace(/^(?:mcp|app)\.[^:]*:|^(?:mcp|app)\.[a-z0-9-]*-[0-9a-f]{8}\./, "").replace(/-[0-9a-f]{16}$/, "");
  const title = readText(details?.toolTitle);
  if (!name) return title ?? "an app action";
  return googleWorkspaceToolTitle(name, title) ?? name.replace(/[._-]+/g, " ");
}

export function formatActivityEntityLabel(entityType: string, details?: Record<string, unknown> | null): string {
  const name = readText(details?.name);
  if (entityType === "tool_application" && name) return name;
  if (entityType === "tool_connection" && googleProviderAccessResult(details)) return "the Google Workspace connection";
  return ENTITY_LABELS[entityType] ?? entityType.replace(/[._]+/g, " ");
}

export function formatActivityOutcome(action: string, details?: Record<string, unknown> | null): string | null {
  if (action === "tool_application.archived" && details?.reason === "last_connection_removed") {
    return "Its last connection was removed.";
  }
  return null;
}

/**
 * `issue.stalled_review_decided` carries the verb the actor chose, so the line
 * names the verdict ("approved the review") rather than the generic action.
 * Mirrors `StalledReviewDecisionAction` in shared.
 */
const STALLED_REVIEW_DECISION_LABELS: Record<string, string> = {
  get approve() { return i18nT("s.9230ac3a54"); },
  get request_changes() { return i18nT("s.c2652e92ce"); },
  get send_back() { return i18nT("s.7aa98debd4"); },
};

/**
 * `issue.thread_interaction_accepted` / `_rejected` fire for *every* interaction
 * kind, not only for a review. A task suggestion or a question is accepted, not
 * approved, so the kind on the event picks the verb. Kinds absent from a map
 * keep the neutral "accepted the request" wording from the tables above, which
 * is also the fallback for an event that carries no kind.
 */
const INTERACTION_ACCEPTED_LABELS: Record<string, string> = {
  get request_confirmation() { return i18nT("s.b4c2a236d2"); },
  get request_checkbox_confirmation() { return i18nT("s.b4c2a236d2"); },
  get suggest_tasks() { return i18nT("s.9ad23cfc47"); },
  get ask_user_questions() { return i18nT("s.00bccc016f"); },
};

const INTERACTION_REJECTED_LABELS: Record<string, string> = {
  get request_confirmation() { return i18nT("s.29e4ddd5e9"); },
  get request_checkbox_confirmation() { return i18nT("s.29e4ddd5e9"); },
  get suggest_tasks() { return i18nT("s.81730c3263"); },
  get ask_user_questions() { return i18nT("s.ea2dbf4602"); },
};

/**
 * Kind-aware wording for an interaction outcome, or `null` when the tables
 * above already say it well enough.
 */
function formatInteractionOutcomeLabel(action: string, details: ActivityDetails): string | null {
  const table = action === "issue.thread_interaction_accepted"
    ? INTERACTION_ACCEPTED_LABELS
    : action === "issue.thread_interaction_rejected"
      ? INTERACTION_REJECTED_LABELS
      : null;
  if (!table) return null;
  const kind = typeof details?.interactionKind === "string" ? details.interactionKind : null;
  return kind ? table[kind] ?? null : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function humanizeValue(value: unknown): string {
  if (typeof value !== "string") return String(value ?? "none");
  return value.replace(/_/g, " ");
}

function isActivityParticipant(value: unknown): value is ActivityParticipant {
  const record = asRecord(value);
  if (!record) return false;
  return record.type === "agent" || record.type === "user";
}

function isActivityIssueReference(value: unknown): value is ActivityIssueReference {
  return asRecord(value) !== null;
}

function readParticipants(details: ActivityDetails, key: string): ActivityParticipant[] {
  const value = details?.[key];
  if (!Array.isArray(value)) return [];
  return value.filter(isActivityParticipant);
}

function readIssueReferences(details: ActivityDetails, key: string): ActivityIssueReference[] {
  const value = details?.[key];
  if (!Array.isArray(value)) return [];
  return value.filter(isActivityIssueReference);
}

function formatUserLabel(userId: string | null | undefined, options: ActivityFormatOptions = {}): string {
  if (!userId) return "User";
  if (userId === "local-board") return options.userProfileMap?.get(userId)?.label ?? "Local user";
  if (options.currentUserId && userId === options.currentUserId) return "You";
  const profile = options.userProfileMap?.get(userId);
  if (profile) return profile.label;
  return `user ${userId.slice(0, 5)}`;
}

function formatParticipantLabel(participant: ActivityParticipant, options: ActivityFormatOptions): string {
  if (participant.type === "agent") {
    const agentId = participant.agentId ?? "";
    return options.agentMap?.get(agentId)?.name ?? "agent";
  }
  return formatUserLabel(participant.userId, options);
}

function formatIssueReferenceLabel(reference: ActivityIssueReference): string {
  if (reference.identifier) return reference.identifier;
  if (reference.title) return reference.title;
  if (reference.id) return reference.id.slice(0, 8);
  return "task";
}

function formatChangedEntityLabel(
  singular: string,
  plural: string,
  labels: string[],
): string {
  if (labels.length <= 0) return plural;
  if (labels.length === 1) return `${singular} ${labels[0]}`;
  return `${labels.length} ${plural}`;
}

function readNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return null;
}

function readStringArrayLength(value: unknown): number {
  if (!Array.isArray(value)) return 0;
  return value.filter((entry) => typeof entry === "string" && entry.length > 0).length;
}

function formatAcceptedPlanDecompositionDetail(details: ActivityDetails): string | null {
  if (!details) return null;
  const status = typeof details.status === "string" ? details.status : null;
  const requested = readNumber(details.requestedChildCount);
  const totalChildren = readStringArrayLength(details.childIssueIds);
  const newlyCreated = readStringArrayLength(details.newlyCreatedChildIssueIds);
  const reused = Math.max(0, totalChildren - newlyCreated);
  const parts: string[] = [];
  if (newlyCreated > 0) parts.push(`created ${newlyCreated} new`);
  if (reused > 0) parts.push(`reused ${reused} existing`);
  if (parts.length === 0 && requested !== null) parts.push(`${requested} requested`);
  const summary = parts.length > 0 ? parts.join(", ") : null;
  if (status === "completed" && summary) return `decomposition completed (${summary})`;
  if (status === "completed") return "decomposition completed";
  if (status === "in_flight" && summary) return `decomposition in flight (${summary})`;
  return summary;
}

function formatIssueUpdatedVerb(details: ActivityDetails): string | null {
  if (!details) return null;
  const previous = asRecord(details._previous) ?? {};
  if (details.status !== undefined) {
    const from = previous.status;
    const to = humanizeValue(details.status === "in_review" && details.externalConversationState === "waiting" ? "idle" : details.status);
    return from
      ? `changed status from ${humanizeValue(from)} to ${to} on`
      : `changed status to ${to} on`;
  }
  if (details.priority !== undefined) {
    const from = previous.priority;
    return from
      ? `changed priority from ${humanizeValue(from)} to ${humanizeValue(details.priority)} on`
      : `changed priority to ${humanizeValue(details.priority)} on`;
  }
  return null;
}

function formatAssigneeName(details: ActivityDetails, options: ActivityFormatOptions): string | null {
  if (!details) return null;
  const agentId = details.assigneeAgentId;
  const userId = details.assigneeUserId;
  if (typeof agentId === "string" && agentId) {
    return options.agentMap?.get(agentId)?.name ?? "agent";
  }
  if (typeof userId === "string" && userId) {
    return formatUserLabel(userId, options);
  }
  return null;
}

function formatIssueUpdatedAction(details: ActivityDetails, options: ActivityFormatOptions = {}): string | null {
  if (!details) return null;
  const previous = asRecord(details._previous) ?? {};
  const parts: string[] = [];

  if (details.status !== undefined) {
    const from = previous.status;
    const to = humanizeValue(details.status === "in_review" && details.externalConversationState === "waiting" ? "idle" : details.status);
    parts.push(
      from
        ? `changed the status from ${humanizeValue(from)} to ${to}`
        : `changed the status to ${to}`,
    );
  }
  if (details.priority !== undefined) {
    const from = previous.priority;
    parts.push(
      from
        ? `changed the priority from ${humanizeValue(from)} to ${humanizeValue(details.priority)}`
        : `changed the priority to ${humanizeValue(details.priority)}`,
    );
  }
  if (details.assigneeAgentId !== undefined || details.assigneeUserId !== undefined) {
    const assigneeName = formatAssigneeName(details, options);
    parts.push(assigneeName ? `made ${assigneeName} responsible for the task` : "cleared the responsible");
  }
  if (details.reviewPolicy !== undefined) {
    // `null` is the default ("anyone can approve"), so it must not read as
    // "changed the review policy to none" (PAP-16506).
    parts.push(`changed who can approve to ${formatReviewPolicyValue(details.reviewPolicy)}`);
  }
  if (details.title !== undefined) parts.push("updated the title");
  if (details.description !== undefined) parts.push("updated the description");

  return parts.length > 0 ? parts.join(", ") : null;
}

function formatStructuredIssueChange(input: {
  action: string;
  details: ActivityDetails;
  options: ActivityFormatOptions;
  forIssueDetail: boolean;
}): string | null {
  const details = input.details;
  if (!details) return null;

  if (input.action === "issue.blockers_updated") {
    const added = readIssueReferences(details, "addedBlockedByIssues").map(formatIssueReferenceLabel);
    const removed = readIssueReferences(details, "removedBlockedByIssues").map(formatIssueReferenceLabel);
    if (added.length > 0 && removed.length === 0) {
      const changed = formatChangedEntityLabel("blocker", "blockers", added);
      return input.forIssueDetail ? `added ${changed}` : `added ${changed} to`;
    }
    if (removed.length > 0 && added.length === 0) {
      const changed = formatChangedEntityLabel("blocker", "blockers", removed);
      return input.forIssueDetail ? `removed ${changed}` : `removed ${changed} from`;
    }
    return input.forIssueDetail ? "updated blockers" : "updated blockers on";
  }

  if (input.action === "issue.reviewers_updated" || input.action === "issue.approvers_updated") {
    const added = readParticipants(details, "addedParticipants").map((participant) => formatParticipantLabel(participant, input.options));
    const removed = readParticipants(details, "removedParticipants").map((participant) => formatParticipantLabel(participant, input.options));
    const singular = input.action === "issue.reviewers_updated" ? "reviewer" : "approver";
    const plural = input.action === "issue.reviewers_updated" ? "reviewers" : "approvers";
    if (added.length > 0 && removed.length === 0) {
      const changed = formatChangedEntityLabel(singular, plural, added);
      return input.forIssueDetail ? `added ${changed}` : `added ${changed} to`;
    }
    if (removed.length > 0 && added.length === 0) {
      const changed = formatChangedEntityLabel(singular, plural, removed);
      return input.forIssueDetail ? `removed ${changed}` : `removed ${changed} from`;
    }
    return input.forIssueDetail ? `updated ${plural}` : `updated ${plural} on`;
  }

  return null;
}

export function formatActivityVerb(
  action: string,
  details?: Record<string, unknown> | null,
  options: ActivityFormatOptions = {},
): string {
  if (action.startsWith("tool_gateway.")) {
    const tool = formatToolLabel(details);
    const isTest = details?.source === "test";
    if (action === "tool_gateway.call_completed") return `${isTest ? "tested" : "used"} ${tool} on`;
    if (action === "tool_gateway.call_allowed") return `${isTest ? "started a test of" : "was allowed to use"} ${tool} on`;
    if (action === "tool_gateway.call_denied") return `was blocked from using ${tool} on`;
    if (action === "tool_gateway.approval_requested") return `asked to use ${tool} on`;
    if (action === "tool_gateway.call_failed") return `could not ${isTest ? "test" : "use"} ${tool} on`;
    if (action === "tool_gateway.call_deferred") return `could not finish ${isTest ? "testing" : "using"} ${tool} on`;
    if (action === "tool_gateway.session_created") return "opened an app session for";
    if (action === "tool_gateway.session_rejected") return "was blocked from opening an app session for";
    if (action === "tool_gateway.discovery") return "discovered app actions for";
  }

  if (action === "issue.updated") {
    const issueUpdatedVerb = formatIssueUpdatedVerb(details);
    if (issueUpdatedVerb) return issueUpdatedVerb;
  }

  if (action === "issue.stalled_review_decided") {
    const decision = typeof details?.action === "string" ? details.action : null;
    const label = decision ? STALLED_REVIEW_DECISION_LABELS[decision] : null;
    if (label) return `${label} on`;
  }

  const outcomeLabel = formatInteractionOutcomeLabel(action, details);
  if (outcomeLabel) return `${outcomeLabel} on`;

  const structuredChange = formatStructuredIssueChange({
    action,
    details,
    options,
    forIssueDetail: false,
  });
  if (structuredChange) return structuredChange;

  return ACTIVITY_ROW_VERBS[action] ?? action.replace(/[._]/g, " ");
}

export function formatIssueActivityAction(
  action: string,
  details?: Record<string, unknown> | null,
  options: ActivityFormatOptions = {},
): string {
  if (action === "issue.updated") {
    const issueUpdatedAction = formatIssueUpdatedAction(details, options);
    if (issueUpdatedAction) return issueUpdatedAction;
  }

  const structuredChange = formatStructuredIssueChange({
    action,
    details,
    options,
    forIssueDetail: true,
  });
  if (structuredChange) return structuredChange;

  if (action === "issue.accepted_plan_decomposition_updated") {
    const detail = formatAcceptedPlanDecompositionDetail(details);
    if (detail) return detail;
  }

  if (action === "issue.stalled_review_decided") {
    const decision = typeof details?.action === "string" ? details.action : null;
    const label = decision ? STALLED_REVIEW_DECISION_LABELS[decision] : null;
    if (label) return label;
  }

  const outcomeLabel = formatInteractionOutcomeLabel(action, details);
  if (outcomeLabel) return outcomeLabel;

  if (action.startsWith("issue.monitor_") && details) {
    const serviceName = typeof details.serviceName === "string" && details.serviceName.trim()
      ? details.serviceName.trim()
      : null;
    const base = ISSUE_ACTIVITY_LABELS[action] ?? action.replace(/[._]/g, " ");
    return serviceName ? `${base} for ${serviceName}` : base;
  }

  if (
    (
      action === "issue.document_created" ||
      action === "issue.document_updated" ||
      action === "issue.document_locked" ||
      action === "issue.document_unlocked" ||
      action === "issue.document_deleted"
    ) &&
    details
  ) {
    const key = typeof details.key === "string" ? details.key : "document";
    const title = typeof details.title === "string" && details.title ? ` (${details.title})` : "";
    return `${ISSUE_ACTIVITY_LABELS[action] ?? action} ${key}${title}`;
  }

  return ISSUE_ACTIVITY_LABELS[action] ?? action.replace(/[._]/g, " ");
}
