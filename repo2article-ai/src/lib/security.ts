/**
 * Security utilities for untrusted repository content handling,
 * secret redaction, and API rate limiting.
 */

const SECRET_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: "GitHub Token", regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{20,}\b/g },
  { name: "GitHub Fine-Grained Token", regex: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g },
  { name: "OpenAI Key", regex: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/g },
  { name: "Google API Key", regex: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { name: "AWS Access Key", regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: "Slack Token", regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g },
  { name: "Private Key Block", regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g },
  {
    name: "Generic Bearer/Secret Assignment",
    regex: /((?:api[_-]?key|secret|access[_-]?token|password|private[_-]?key)\s*[:=]\s*["'])([A-Za-z0-9/+._-]{16,})(["'])/gi,
  },
];

export interface RedactionResult {
  content: string;
  redactedCount: number;
}

/**
 * Redacts common credential patterns from untrusted repository files
 * before storing or inspecting them.
 */
export function redactSecrets(input: string): RedactionResult {
  if (!input) return { content: "", redactedCount: 0 };
  let output = input;
  let redactedCount = 0;

  for (const { regex } of SECRET_PATTERNS) {
    regex.lastIndex = 0;
    output = output.replace(regex, (...args) => {
      redactedCount += 1;
      // Preserve assignment prefix/quotes when present
      if (args.length >= 4 && typeof args[1] === "string" && typeof args[3] === "string") {
        return `${args[1]}[REDACTED]${args[3]}`;
      }
      return "[REDACTED_SECRET]";
    });
  }

  return { content: output, redactedCount };
}

/**
 * Validates that a relative repository file path has no traversal or control chars.
 */
export function isSafeRepoPath(filePath: string): boolean {
  if (!filePath || typeof filePath !== "string") return false;
  if (filePath.includes("\0") || filePath.startsWith("/") || filePath.startsWith("\\")) {
    return false;
  }
  const normalized = filePath.replace(/\\/g, "/");
  const segments = normalized.split("/");
  return segments.every((s) => s !== ".." && s !== ".");
}

/**
 * Simple in-memory sliding-window rate limiter keyed by client identifier.
 */
interface RateLimitBucket {
  timestamps: number[];
}

const globalForRate = globalThis as typeof globalThis & {
  __repo2articleRateLimit?: Map<string, RateLimitBucket>;
};
const buckets = globalForRate.__repo2articleRateLimit ?? new Map<string, RateLimitBucket>();
globalForRate.__repo2articleRateLimit = buckets;

export function checkRateLimit(
  key: string,
  options: { maxRequests?: number; windowMs?: number } = {}
): { allowed: boolean; retryAfterMs: number } {
  const maxRequests = options.maxRequests ?? 15;
  const windowMs = options.windowMs ?? 60_000;
  const now = Date.now();
  const cutoff = now - windowMs;

  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0];
    const retryAfterMs = Math.max(1000, windowMs - (now - oldest));
    buckets.set(key, bucket);
    return { allowed: false, retryAfterMs };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  return { allowed: true, retryAfterMs: 0 };
}

/**
 * Extracts a safe client identifier from incoming request headers.
 */
export function getClientKey(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim().slice(0, 64) || "unknown";
  }
  return headers.get("x-real-ip")?.trim().slice(0, 64) || "local";
}

/**
 * Truncates and strips unsafe control characters from repository-derived text.
 */
export function sanitizeUntrustedText(text: string | null | undefined, maxLength = 400): string {
  if (!text) return "";
  return text
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}
