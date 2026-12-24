/**
 * Configurable External SEO Provider Adapter
 * Supports optional live keyword metric enrichment via SEO_API_KEY + SEO_API_ENDPOINT.
 * Never fabricates search volume, keyword difficulty, or traffic numbers.
 */

import { sanitizeUntrustedText } from "../security";

export interface SeoEnrichmentItem {
  keyword: string;
  metricSource: "verified" | "estimated";
  searchVolume: number | null;
  keywordDifficulty: number | null;
  provider: string;
  note: string;
}

export interface SeoProviderStatus {
  configured: boolean;
  providerName: string;
  endpointConfigured: boolean;
  note: string;
}

export function getSeoProviderStatus(): SeoProviderStatus {
  const key = Boolean(process.env.SEO_API_KEY);
  const endpoint = Boolean(process.env.SEO_API_ENDPOINT);
  if (key && endpoint) {
    return {
      configured: true,
      providerName: sanitizeUntrustedText(process.env.SEO_PROVIDER_NAME || "Configured SEO API", 60),
      endpointConfigured: true,
      note: "Live SEO provider credentials detected server-side.",
    };
  }
  if (key) {
    return {
      configured: false,
      providerName: "Unconfigured Endpoint",
      endpointConfigured: false,
      note: "SEO_API_KEY is set, but SEO_API_ENDPOINT is missing. Returning qualitative estimates only.",
    };
  }
  return {
    configured: false,
    providerName: "Qualitative Estimator",
    endpointConfigured: false,
    note: "No external SEO provider configured. Numeric search volume and KD remain unset (never fabricated).",
  };
}

function isAllowedHttpsEndpoint(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function enrichKeywordsWithProvider(
  keywords: string[]
): Promise<{
  providerStatus: SeoProviderStatus;
  results: SeoEnrichmentItem[];
}> {
  const cleaned = Array.from(
    new Set(
      keywords
        .map((k) => sanitizeUntrustedText(String(k || ""), 80).trim())
        .filter((k) => k.length >= 2)
    )
  ).slice(0, 25);

  const status = getSeoProviderStatus();
  const apiKey = process.env.SEO_API_KEY;
  const endpoint = process.env.SEO_API_ENDPOINT;

  const fallback = (note: string): { providerStatus: SeoProviderStatus; results: SeoEnrichmentItem[] } => ({
    providerStatus: { ...status, note },
    results: cleaned.map((keyword) => ({
      keyword,
      metricSource: "estimated",
      searchVolume: null,
      keywordDifficulty: null,
      provider: "Qualitative Estimator",
      note,
    })),
  });

  if (!apiKey || !endpoint || !cleaned.length) {
    return fallback(status.note);
  }

  if (!isAllowedHttpsEndpoint(endpoint)) {
    return fallback("SEO_API_ENDPOINT must be a public HTTPS URL. Falling back to qualitative estimates.");
  }

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ keywords: cleaned }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      return fallback(`SEO provider returned HTTP ${res.status}. Keeping qualitative estimates.`);
    }

    const payload = await res.json();
    const rawItems: Array<Record<string, unknown>> = Array.isArray(payload?.results)
      ? payload.results
      : Array.isArray(payload)
      ? payload
      : [];

    const byKeyword = new Map<string, Record<string, unknown>>();
    for (const item of rawItems) {
      if (typeof item.keyword === "string") {
        byKeyword.set(item.keyword.toLowerCase(), item);
      }
    }

    const results: SeoEnrichmentItem[] = cleaned.map((keyword) => {
      const match = byKeyword.get(keyword.toLowerCase());
      const vol = match && typeof match.searchVolume === "number" && Number.isFinite(match.searchVolume)
        ? Math.max(0, Math.round(match.searchVolume))
        : null;
      const kd = match && typeof match.keywordDifficulty === "number" && Number.isFinite(match.keywordDifficulty)
        ? Math.min(100, Math.max(0, Math.round(match.keywordDifficulty * 10) / 10))
        : null;

      if (vol !== null || kd !== null) {
        return {
          keyword,
          metricSource: "verified",
          searchVolume: vol,
          keywordDifficulty: kd,
          provider: status.providerName,
          note: "Returned by configured external SEO provider.",
        };
      }
      return {
        keyword,
        metricSource: "estimated",
        searchVolume: null,
        keywordDifficulty: null,
        provider: status.providerName,
        note: "Provider returned no numeric data for this term.",
      };
    });

    return { providerStatus: status, results };
  } catch {
    return fallback("External SEO provider request timed out or failed. Keeping qualitative estimates.");
  }
}
