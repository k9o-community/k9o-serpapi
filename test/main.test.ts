import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { manifest } from "../manifest.ts";
import * as main from "../src/main.ts";
import { install, uninstall, RETIRED_MESSAGE } from "../src/main.ts";
import { SerpapiErrorCode } from "../src/error.ts";

describe("serpapi manifest", () => {
  test("slug is 'serpapi'", () => {
    expect(manifest.slug).toBe("serpapi");
  });

  test("attribution.trailblazer is omitted (platform-assigned)", () => {
    expect(manifest.attribution?.trailblazer).toBeUndefined();
  });

  test("pricing is omitted (Free)", () => {
    expect(manifest.pricing).toBeUndefined(); // Free: pricing is omitted (PO RULED 2026-10-21)
  });

  test("permissions are exactly one egress authenticated_send for serpapi-api", () => {
    expect(manifest.permissions).toEqual([{ domain: "egress", action: "authenticated_send", qualifier: ["serpapi-api"] }]);
  });

  test("declares no hooks and no webhookIngress", () => {
    expect((manifest as Record<string, unknown>)["hooks"]).toBeUndefined();
    expect((manifest as Record<string, unknown>)["webhookIngress"]).toBeUndefined();
  });

  test("declares the serpapi-api role on the serpapi issuer; no key-placement or PENDING text remains", () => {
    expect(manifest.requires?.map((r) => r.role)).toEqual(["serpapi-api"]);
    const text = readFileSync(join(import.meta.dir, "..", "manifest.ts"), "utf8");
    expect(text).not.toContain("PENDING platform support");
    expect(text).toContain("serpapi-api");
  });
});

describe("serpapi install (retired)", () => {
  test("refuses with SERPAPI_CREDENTIAL_BROKER_UNAVAILABLE whatever it is given", async () => {
    for (const args of [[], [{ config: { SERPAPI_API_KEY: "serpapi_live_key_test" } }], [{}, {}]]) {
      let err: unknown;
      try {
        await install(...args);
      } catch (e) {
        err = e;
      }
      expect((err as { code?: string }).code).toBe(SerpapiErrorCode.CREDENTIAL_BROKER_UNAVAILABLE);
      expect((err as Error).message).toBe(RETIRED_MESSAGE);
      expect((err as Error).message).not.toContain("serpapi_live_key_test");
    }
  });

  test("uninstall is a harmless no-op", () => {
    expect(uninstall()).toBeUndefined();
  });

  test("main.ts re-exports the seam and the operation", () => {
    for (const k of ["search", "refusingSender", "SERPAPI_API_ROLE"]) {
      expect((main as Record<string, unknown>)[k]).toBeDefined();
    }
  });

  test("search through main.ts refuses by default", async () => {
    await expect(main.search({ query: "x" })).rejects.toMatchObject({
      code: "SERPAPI_CREDENTIAL_BROKER_UNAVAILABLE",
    });
  });
});

describe("no vendor-credential custody in src", () => {
  const srcDir = join(import.meta.dir, "..", "src");
  const files = readdirSync(srcDir).filter((f) => f.endsWith(".ts"));

  test("src has files to check", () => {
    expect(files).toContain("outbound.ts");
  });

  test("no src file mentions kibo, client_secret, refresh_token, Authorization or process.env", () => {
    const offenders: string[] = [];
    for (const f of files) {
      const text = readFileSync(join(srcDir, f), "utf8");
      const needles = f === "route-sender.ts" ? [/kibo/i, /client_secret/i, /refresh_token/i, /process\.env/] : [/kibo/i, /client_secret/i, /refresh_token/i, /authorization/i, /process\.env/];
      for (const needle of needles) {
        if (needle.test(text)) offenders.push(`${f}: ${needle}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  test("no src code names a host or sets an api_key query parameter", () => {
    const offenders: string[] = [];
    for (const f of files) {
      const code = readFileSync(join(srcDir, f), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      // Allowed: the API origin (handlers.ts), the sender's origin check (route-sender.ts), the boot context's loopback (background.ts).
      const allowed = f === "handlers.ts" ? ["https://serpapi.com"] : f === "background.ts" ? ["http://127.0.0.1:0"] : f === "route-sender.ts" ? ["https://<host>"] : [];
      const urls = code.match(/https?:\/\/[^"\s]*/g) ?? [];
      if (JSON.stringify(urls) !== JSON.stringify(allowed)) offenders.push(`${f}: url ${urls.join(",")}`);
      if (/api_key/.test(code)) offenders.push(`${f}: api_key`);
    }
    expect(offenders).toEqual([]);
  });

  test("outbound.ts does not import the extension client or call fetch", () => {
    const text = readFileSync(join(srcDir, "outbound.ts"), "utf8");
    expect(text).not.toContain("@k9o/extension-runtime");
    expect(/\bfetch\s*\(/.test(text)).toBe(false);
  });
});
