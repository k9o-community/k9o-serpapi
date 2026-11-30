/**
 * k9o-serpapi — outbound SerpAPI operation behind the credential seam.
 *
 * No code in this file reads, stores, decrypts or forwards a vendor
 * credential, and none puts one in a URL. The request is handed to an
 * injected `AuthenticatedSender`, which mirrors the platform oracle verb
 * `authenticated_send(role, request)`: the extension builds the canonical
 * request (method, path-relative url with NON-SECRET query only, non-secret
 * headers); the platform attaches the credential inside its own boundary,
 * sends it to the destination the install binds (never one the extension
 * names) and returns only the downstream response.
 *
 * That verb is not extension-callable yet, and the platform has no
 * query-parameter injection primitive (see the manifest header: PENDING), so
 * the production default (`refusingSender`) refuses every call with
 * SERPAPI_CREDENTIAL_BROKER_UNAVAILABLE. It performs no network I/O.
 *
 * Operations: search (GET /search.json).
 */

import { ExtensionError, SerpapiErrorCode } from "./error.ts";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type SearchOptions = {
  query: string;
  /** SerpAPI engine slug. Default: "google". */
  engine?: string;
  /** Google location code (e.g. "us", "gb"). Default: "us". */
  gl?: string;
  /** Interface language (e.g. "en", "fr"). Default: "en". */
  hl?: string;
  /** Number of results (1-100). Default: 10. */
  num?: number;
  /** Start offset for pagination. */
  start?: number;
};

export type OrganicResult = {
  position: number;
  title: string;
  link: string;
  snippet: string;
  displayed_link?: string;
};

export type SearchResult = {
  search_metadata: {
    id: string;
    status: string;
    created_at: string;
    total_time_taken: number;
  };
  search_parameters: Record<string, string>;
  organic_results?: OrganicResult[];
  knowledge_graph?: Record<string, unknown>;
  answer_box?: Record<string, unknown>;
  [key: string]: unknown;
};

// ---------------------------------------------------------------------------
// Seam
// ---------------------------------------------------------------------------

/** Credential role name the install descriptor binds for SerpAPI calls. */
export const SERPAPI_API_ROLE = "serpapi-api";

export type SenderRequest = {
  method: string;
  /**
   * Path-relative request target including the non-secret query (e.g.
   * `/search.json?q=...&engine=google`). The destination host is bound by the
   * install; a sender must ignore any host. The API key is NOT part of this
   * url: the platform adds it as the `api_key` query parameter.
   */
  url: string;
  headers?: Record<string, string>;
  body?: string;
};

export type SenderResponse = {
  status: number;
  headers: Record<string, string>;
  body: string;
};

/** Mirrors the oracle verb `authenticated_send(role, request)`. */
export interface AuthenticatedSender {
  send(role: string, request: SenderRequest): Promise<SenderResponse>;
}

/** Production default: refuses until the platform verb exists. */
export const refusingSender: AuthenticatedSender = {
  async send(): Promise<SenderResponse> {
    throw new ExtensionError(
      SerpapiErrorCode.CREDENTIAL_BROKER_UNAVAILABLE,
      "SerpAPI calls require the platform's authenticated-send verb, which is not available yet. " +
        "No request was made.",
    );
  },
};

// ---------------------------------------------------------------------------
// search
// ---------------------------------------------------------------------------

/**
 * search — run a search query via SerpAPI.
 *
 * Builds the non-secret query (q, engine, gl, hl, num, output, start) and
 * hands GET /search.json to the sender. Returns the full SerpAPI JSON
 * response; downstream Workflow steps extract organic_results,
 * knowledge_graph, etc.
 */
export async function search(
  opts: SearchOptions,
  sender: AuthenticatedSender = refusingSender,
): Promise<SearchResult> {
  const params = new URLSearchParams({
    q: opts.query,
    engine: opts.engine ?? "google",
    gl: opts.gl ?? "us",
    hl: opts.hl ?? "en",
    num: String(opts.num ?? 10),
    output: "json",
  });
  if (opts.start !== undefined) {
    params.set("start", String(opts.start));
  }

  const res = await sender.send(SERPAPI_API_ROLE, {
    method: "GET",
    url: `/search.json?${params.toString()}`,
    headers: { Accept: "application/json" },
  });

  if (res.status < 200 || res.status >= 300) {
    const body = res.body || "(unreadable body)";
    throw new ExtensionError(SerpapiErrorCode.INTERNAL_ERROR, `SerpAPI error ${res.status}: ${body}`);
  }

  try {
    return JSON.parse(res.body) as SearchResult;
  } catch {
    throw new ExtensionError(
      SerpapiErrorCode.INTERNAL_ERROR,
      `SerpAPI returned a non-JSON response (${res.status}) at GET /search.json`,
    );
  }
}
