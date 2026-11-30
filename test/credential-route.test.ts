import { describe, expect, test } from "bun:test";
import { manifest } from "../manifest.ts";
import { handlers } from "../src/handlers.ts";
import { createRouteSender } from "../src/route-sender.ts";
import type { AuthenticatedSender, SenderRequest } from "../src/outbound.ts";

const CRED = /authorization|api[-_]?key|token|secret|bearer/i;

const OK = JSON.stringify({ search_metadata: { id: "1", status: "Success", created_at: "t", total_time_taken: 1 }, search_parameters: {} });

function fake() {
  const seen: { role: string; request: SenderRequest }[] = [];
  const sender: AuthenticatedSender = {
    async send(role, request) {
      seen.push({ role, request });
      return { status: 200, headers: {}, body: OK };
    },
  };
  return { sender, seen };
}

describe("serpapi credential route", () => {
  test("requires pins the serpapi-api role on the serpapi issuer, exactly", () => {
    expect(manifest.requires).toEqual([
      { role: "serpapi-api", issuer: "serpapi", shape: "bearer", destination_hosts: ["serpapi.com"], destination_path_prefix: "/search.json" },
    ]);
    expect(JSON.stringify(manifest.requires)).not.toContain("purpose");
  });

  test("the egress grant list is exactly one authenticated_send for serpapi-api, and nothing else is granted", () => {
    expect(manifest.permissions.filter((p) => p.domain === "egress")).toEqual([{ domain: "egress", action: "authenticated_send", qualifier: ["serpapi-api"] }]);
    expect(manifest.permissions).toHaveLength(1);
  });

  test("search is a declared sandbox function on src/background.ts, one per handler", () => {
    const fns = manifest.surfaces.background_logic!.functions!;
    expect(fns.map((f) => f.name)).toEqual(Object.keys(handlers));
    expect(fns.every((f) => f.tier === "sandbox" && f.runtime === "bun" && f.entry_point === "src/background.ts")).toBe(true);
  });

  test("the search request carries no key in URL, header or body, even for a hostile query", async () => {
    const { sender, seen } = fake();
    await handlers.search({ query: "x&api_key=evil", engine: "bing", num: 5 }, { sender });
    expect(seen).toHaveLength(1);
    const { role, request } = seen[0]!;
    expect(role).toBe("serpapi-api");
    expect(request.method).toBe("GET");
    const u = new URL(request.url, "https://placeholder.invalid");
    expect(u.pathname).toBe("/search.json");
    expect([...u.searchParams.keys()].sort()).toEqual(["engine", "gl", "hl", "num", "output", "q"]);
    expect(u.searchParams.has("api_key")).toBe(false);
    expect(Object.keys(request.headers ?? {}).map((h) => h.toLowerCase())).toEqual(["accept"]);
    expect(request.body).toBeUndefined();
  });

  test("a payload without a query is refused before any request", async () => {
    const { sender, seen } = fake();
    expect(() => handlers.search({}, { sender })).toThrow();
    expect(() => handlers.search(null, { sender })).toThrow();
    expect(seen).toHaveLength(0);
  });

  test("the route sender posts only method, url and headers to the platform route; the host is fixed", async () => {
    const posts: { url: string; init: { method: string; headers: Record<string, string>; body: string } }[] = [];
    const sender = createRouteSender(
      { baseUrl: "https://api.example.test", projectSlug: "p", extensionSlug: "serpapi", pluginToken: "plugin-token" },
      "https://serpapi.com",
      async (url, init) => {
        posts.push({ url, init });
        return { ok: true, status: 200, text: async () => JSON.stringify({ data: { status: 200, headers: {}, body: OK, bodyEncoding: "utf8" } }) };
      },
    );
    await handlers.search({ query: "coffee" }, { sender });
    expect(posts[0]!.url).toBe("https://api.example.test/@p/extensions/serpapi/credentials/serpapi-api/send");
    const sent = JSON.parse(posts[0]!.init.body);
    expect(Object.keys(sent).sort()).toEqual(["headers", "method", "url"]);
    expect(sent.url.startsWith("https://serpapi.com/search.json?")).toBe(true);
    expect(sent.url).not.toMatch(CRED);
    expect(JSON.stringify(sent.headers)).not.toMatch(CRED);
  });

  test("the route sender refuses a target naming a host before any call", async () => {
    let called = false;
    const sender = createRouteSender({ baseUrl: "https://x.test", projectSlug: "p", extensionSlug: "serpapi", pluginToken: "t" }, "https://serpapi.com", async () => {
      called = true;
      return { ok: true, status: 200, text: async () => "{}" };
    });
    await expect(sender.send("serpapi-api", { method: "GET", url: "//evil.test/x" })).rejects.toThrow();
    expect(called).toBe(false);
  });
});
