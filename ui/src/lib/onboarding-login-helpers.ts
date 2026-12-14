import { isValidBrowserCode } from "@paperclipai/shared";
import { t as i18nT } from "@/i18n";

/**
 * Clean up pasted authorization codes from mobile/desktop clipboards:
 * - Strip surrounding quotes/backticks and leading/trailing whitespace.
 * - Strip embedded line breaks (common when wrapping long codes on mobile).
 * - If the user pasted the full OAuth callback URL instead of just the code,
 *   extract the `code` query parameter (and `#state` if present).
 */
export function normalizeSubmittedBrowserCode(raw: string): string {
  const withoutNewlines = raw.replace(/[\r\n]+/g, "").trim();
  const unwrapped = withoutNewlines.replace(/^["'`]+|["'`]+$/g, "").trim();
  if (!unwrapped) return "";

  if (/^https?:\/\//i.test(unwrapped)) {
    try {
      const parsed = new URL(unwrapped);
      const code = parsed.searchParams.get("code")?.trim();
      if (code) {
        const stateFromQuery = parsed.searchParams.get("state")?.trim();
        const stateFromHash = parsed.hash.replace(/^#/, "").trim();
        const state = stateFromQuery || stateFromHash;
        return state && !code.includes("#") ? `${code}#${state}` : code;
      }
    } catch {
      // Fall through to raw string so validation reports the bad format.
    }
  }

  return unwrapped;
}

/**
 * Returns a user-facing inline validation error when a non-empty pasted or
 * submitted browser code cannot be sent to the login runner, or null if valid.
 */
export function validateSubmittedBrowserCode(raw: string): string | null {
  const normalized = normalizeSubmittedBrowserCode(raw);
  if (!normalized) {
    return i18nT("s.ee965e375b");
  }
  if (!isValidBrowserCode(normalized)) {
    return i18nT("s.2980047194");
  }
  return null;
}

/** Strip surrounding whitespace and embedded newlines/tabs from a pasted API key. */
export function normalizeApiKeyInput(raw: string): string {
  return raw.replace(/[\r\n\t]+/g, "").trim();
}

export interface MismatchedApiKeyProvider {
  targetAdapterType: "claude_local" | "codex_local" | "grok_local" | "antigravity_runtime";
  detectedLabel: string;
}

/**
 * Detect obvious provider mismatches before submitting an API key so users
 * pasting an Anthropic, OpenAI, xAI, or Google AI Studio key into the wrong
 * provider get a 1-click fix.
 */
export function detectMismatchedApiKeyProvider(
  rawKey: string,
  currentAdapterType: string,
): MismatchedApiKeyProvider | null {
  const key = normalizeApiKeyInput(rawKey);
  if (key.length < 10) return null;

  if (key.startsWith("xai-") && currentAdapterType !== "grok_local") {
    return { targetAdapterType: "grok_local", detectedLabel: "xAI" };
  }
  if (key.startsWith("sk-ant-") && currentAdapterType !== "claude_local") {
    return { targetAdapterType: "claude_local", detectedLabel: "Anthropic" };
  }
  if (
    currentAdapterType !== "codex_local" &&
    (key.startsWith("sk-proj-") || (key.startsWith("sk-") && !key.startsWith("sk-ant-") && !key.startsWith("sk-or-")))
  ) {
    return { targetAdapterType: "codex_local", detectedLabel: "OpenAI" };
  }
  if (key.startsWith("AIza") && currentAdapterType !== "antigravity_runtime") {
    return { targetAdapterType: "antigravity_runtime", detectedLabel: "Antigravity" };
  }
  return null;
}

export interface ProviderApiKeysHelp {
  url: string;
  label: string;
  hint: string;
}

export function providerApiKeysHelp(adapterType: string): ProviderApiKeysHelp | null {
  switch (adapterType) {
    case "codex_local":
      return {
        url: "https://platform.openai.com/api-keys",
        get label() { return i18nT("s.53b748bf43"); },
        get hint() { return i18nT("s.b66bd3d1c1"); },
      };
    case "claude_local":
      return {
        url: "https://console.anthropic.com/settings/keys",
        get label() { return i18nT("s.f933534dc4"); },
        get hint() { return i18nT("s.fecee70454"); },
      };
    case "grok_local":
      return {
        url: "https://console.x.ai",
        get label() { return i18nT("s.be804cbe9c"); },
        get hint() { return i18nT("s.0df7fa680c"); },
      };
    case "gemini_local":
    case "antigravity_runtime":
      return {
        url: "https://aistudio.google.com/apikey",
        get label() { return i18nT("s.3e4cb43a8d"); },
        get hint() { return i18nT("s.060fd32662"); },
      };
    default:
      return null;
  }
}
