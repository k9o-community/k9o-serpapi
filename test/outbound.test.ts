import { describe, expect, test } from "bun:test";
import {
  search,
  refusingSender,
  SERPAPI_API_ROLE,
  type AuthenticatedSender,
  type SenderRequest,
  type SenderResponse,
} from "../src/outbound.ts";
import { ExtensionError, SerpapiErrorCode } from "../src/error.ts";

type Call = { role: string; request: SenderRequest };

const OK_BODY = {
  search_metadata: { id: "s1", status: "Success", created_at: "2026-05-15 10:00:00 UTC", total_time_taken: 0.4 },
  search_parameters: { q: "kilimanjaro platform", engine: "google" },
  organic_results: [{ position: 1, title: "Kilimanjaro", link: "https://kilimanjaro.dev", snippet: "Sovereign backend." }],
};

function fakeSender(reply: Partial<SenderResponse> = {}): { sender: AuthenticatedSender; calls: Call[] } {
  const calls: Call[] = [];
  return {
    calls,
    sender: {
      async send(role, request) {
        calls.push({ role, request });
        return { status: 200, headers: {}, body: JSON.stringify(OK_BODY), ...reply };
      },
    },
  };
}

function parts(url: string): { path: string; q: URLSearchParams } {
  const i = url.indexOf("?");
  return { path: i < 0 ? url : url.slice(0, i), q: new URLSearchParams(i < 0 ? "" : url.slice(i + 1)) };
}

async function err(p: Promise<unknown>): Promise<ExtensionError> {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(ExtensionError);
    return e as ExtensionError;
  }
  throw new Error("expected rejection");
}

describe("request shape (fake sender)", () => {
  test("role is the pinned literal", () => {
    expect(SERPAPI_API_ROLE).toBe("serpapi-api");
  });

  test("default search: GET /search.json with q, engine, gl, hl, num, output only", async () => {
    const { sender, calls } = fakeSender();
    const r = await search({ query: "kilimanjaro platform" }, sender);
    expect(r.organic_results?.[0]?.title).toBe("Kilimanjaro");
    expect(calls).toHaveLength(1);
    const c = calls[0]!;
    expect(c.role).toBe(SERPAPI_API_ROLE);
    expect(c.request.method).toBe("GET");
    expect(c.request.body).toBeUndefined();
    const { path, q } = parts(c.request.url);
    expect(path).toBe("/search.json");
    expect(Object.fromEntries(q)).toEqual({
      q: "kilimanjaro platform",
      engine: "google",
      gl: "us",
      hl: "en",
      num: "10",
      output: "json",
    });
  });

  test("overrides and start are carried", async () => {
    const { sender, calls } = fakeSender();
    await search({ query: "x&api_key=evil", engine: "bing", gl: "gb", hl: "fr", num: 25, start: 30 }, sender);
    const { q } = parts(calls[0]!.request.url);
    expect(q.get("q")).toBe("x&api_key=evil");
    expect(q.get("engine")).toBe("bing");
    expect(q.get("gl")).toBe("gb");
    expect(q.get("hl")).toBe("fr");
    expect(q.get("num")).toBe("25");
    expect(q.get("start")).toBe("30");
    // the query value is encoded, so it cannot smuggle a parameter
    expect(q.has("api_key")).toBe(false);
  });

  test("start 0 is sent (not dropped)", async () => {
    const { sender, calls } = fakeSender();
    await search({ query: "x", start: 0 }, sender);
    expect(parts(calls[0]!.request.url).q.get("start")).toBe("0");
  });

  test("no start parameter when not given", async () => {
    const { sender, calls } = fakeSender();
    await search({ query: "x" }, sender);
    expect(parts(calls[0]!.request.url).q.has("start")).toBe(false);
  });

  test("url is path-relative; no api_key parameter, no credential headers", async () => {
    const { sender, calls } = fakeSender();
    await search({ query: "x" }, sender);
    const r = calls[0]!.request;
    expect(r.url.startsWith("/")).toBe(true);
    expect(r.url).not.toMatch(/^[a-z]+:\/\//i);
    expect(parts(r.url).q.has("api_key")).toBe(false);
    expect(r.headers).toEqual({ Accept: "application/json" });
  });
});

describe("response / error mapping", () => {
  test("non-2xx -> SERPAPI_INTERNAL_ERROR with status and body in the message", async () => {
    const { sender } = fakeSender({ status: 401, body: "Invalid API key" });
    const e = await err(search({ query: "x" }, sender));
    expect(e.code).toBe(SerpapiErrorCode.INTERNAL_ERROR);
    expect(e.code).toBe("SERPAPI_INTERNAL_ERROR");
    expect(e.message).toBe("SerpAPI error 401: Invalid API key");
  });

  test("2xx boundary: 199 rejected, 200 and 299 accepted, 300 rejected", async () => {
    expect((await err(search({ query: "x" }, fakeSender({ status: 199 }).sender))).code).toBe("SERPAPI_INTERNAL_ERROR");
    expect((await search({ query: "x" }, fakeSender({ status: 200 }).sender)).organic_results).toHaveLength(1);
    expect((await search({ query: "x" }, fakeSender({ status: 299 }).sender)).organic_results).toHaveLength(1);
    const e = await err(search({ query: "x" }, fakeSender({ status: 300 }).sender));
    expect(e.code).toBe("SERPAPI_INTERNAL_ERROR");
  });

  test("empty error body is reported as unreadable", async () => {
    const e = await err(search({ query: "x" }, fakeSender({ status: 500, body: "" }).sender));
    expect(e.message).toBe("SerpAPI error 500: (unreadable body)");
  });

  test("non-JSON 200 body -> SERPAPI_INTERNAL_ERROR", async () => {
    const e = await err(search({ query: "x" }, fakeSender({ body: "<html>" }).sender));
    expect(e.code).toBe("SERPAPI_INTERNAL_ERROR");
  });
});

describe("refusingSender", () => {
  test("rejects with the typed code and performs no fetch", async () => {
    const realFetch = globalThis.fetch;
    let fetched = 0;
    globalThis.fetch = (async () => {
      fetched++;
      return new Response("{}");
    }) as unknown as typeof fetch;
    try {
      const a = await err(refusingSender.send(SERPAPI_API_ROLE, { method: "GET", url: "/search.json" }));
      expect(a.code).toBe("SERPAPI_CREDENTIAL_BROKER_UNAVAILABLE");
      const b = await err(search({ query: "x" }));
      expect(b.code).toBe("SERPAPI_CREDENTIAL_BROKER_UNAVAILABLE");
      expect(fetched).toBe(0);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
