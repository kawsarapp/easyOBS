/**
 * Strict sanitization & redaction helpers for easyOBS (@kawsar/shared).
 * Preserves Bengali Unicode range (\u0980-\u09FF), ZWJ (\u200D), and ZWNJ (\u200C)
 * which are mandatory for correct Bangla conjunct rendering (যুক্তবর্ণ).
 */

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const HTML_TAG_RE = /<[^>]*>/g;
const SCRIPT_PROTO_RE = /^\s*(javascript|vbscript|data):/i;

export function sanitizeText(input: string, maxLength = 500): string {
  if (typeof input !== "string") return "";
  const cleaned = input
    .replace(CONTROL_CHARS_RE, "")
    .replace(HTML_TAG_RE, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
}

export function sanitizeMultilineText(input: string, maxLength = 2000): string {
  if (typeof input !== "string") return "";
  const cleaned = input
    .replace(CONTROL_CHARS_RE, "")
    .replace(HTML_TAG_RE, "")
    .replace(/\r\n/g, "\n")
    .trim();
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
}

export function sanitizeUrl(input: string): string {
  if (typeof input !== "string") return "";
  const trimmed = input.trim();
  if (!trimmed) return "";
  if (SCRIPT_PROTO_RE.test(trimmed)) return "";

  // Allow safe internal relative paths for uploaded logos, ads, and bundled fonts
  if (trimmed.startsWith("/uploads/") || trimmed.startsWith("/assets/")) {
    if (trimmed.includes("..")) return "";
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

export function sanitizeFilename(input: string): string {
  const base = input.replace(/^.*[\\/]/, "");
  const cleaned = base
    .replace(CONTROL_CHARS_RE, "")
    .replace(/[<>:"/\\|?*]/g, "_")
    .replace(/\.{2,}/g, ".")
    .replace(/\s+/g, "_")
    .trim();
  return cleaned || `kawsar_easyobs_asset_${Date.now()}`;
}

export function sanitizeHexColor(input: string, fallback = "#b91c1c"): string {
  const trimmed = input.trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /(rtmps?:\/\/[^/\s]+\/[^/\s]+\/)([^\s"']+)/gi,
  /("?(?:password|streamKey|stream_key|token|secret|apiKey|api_key|authorization)"?\s*[:=]\s*"?)([^"\s,&}]+)/gi,
  /(x-kawsar-easyobs-token\s*[:=]\s*)([^\s,"']+)/gi,
  /\b(kawsar_tok_)[A-Za-z0-9_-]+/g
];

export function redactSecrets(raw: string): string {
  let output = raw;
  for (const pattern of SECRET_PATTERNS) {
    output = output.replace(pattern, "$1[REDACTED_KAWSAR_EASYOBS]");
  }
  return output;
}
