/**
 * k9o-serpapi — SerpAPI search enrichment connector.
 *
 * Pattern A: Simple API connector (outbound GET enrichment; no project data).
 * Runtime: search() → GET /search.json through an injected AuthenticatedSender.
 *
 * Primary use cases: Scout persona data enrichment (competitor intel,
 * SERP rank tracking, keyword research), Warden compliance checks
 * (brand monitoring, content audit).
 *
 *
 * This package holds NO vendor credential. search() builds a canonical request (path + non-secret
 * query only) and hands it to an AuthenticatedSender; in the deployed function (src/background.ts) that is the route sender
 * (src/route-sender.ts), which asks the platform to send it with the credential bound to the role `serpapi-api`. Install handling
 * is retired.
 *
 * CREDENTIAL: `requires` declares `serpapi-api` (issuer `serpapi`, shape `bearer`, host `serpapi.com`, path prefix `/search.json`).
 * SerpAPI takes the key as the query parameter `api_key`; the issuer registry places it on the URL after the extension's request
 * leaves, so no code here builds, names or forwards that parameter.
 *
 * No `hooks` declared: the validator refuses hooks without
 * surfaces.runtime_api.function, which this package does not have (its
 * runtime_api is null).
 */

import type { Manifest } from "@k9o/extension-manifest";
import { MANIFEST_VERSION_V2_LAUNCH } from "@k9o/extension-manifest";

export const manifest: Manifest = {
  manifest_version: MANIFEST_VERSION_V2_LAUNCH,
  slug: "serpapi",
  name: "SerpAPI",
  version: "1.0.4",
  publisher: {
    name: "Kilimanjaro",
    url: "https://kilimanjaro.dev"
  },
  description:
    "SerpAPI search enrichment: run Google, Bing, YouTube, and 100+ search engines from Pathmaker Workflows. Competitor research, rank tracking, keyword intel — automated and Kibo-secured.",
  permissions: [{ domain: "egress", action: "authenticated_send", qualifier: ["serpapi-api"] }],
  requires: [
    {
      role: "serpapi-api",
      issuer: "serpapi",
      shape: "bearer",
      destination_hosts: ["serpapi.com"],
      // Search only: the binding is held to the search endpoint.
      destination_path_prefix: "/search.json",
    },
  ],
  surfaces: {
    console: null,
    runtime_api: null,
    background_logic: {
      runtime_tier: "wasm",
      functions: [
        {
          name: "search",
          runtime: "bun",
          tier: "sandbox",
          entry_point: "src/background.ts",
          description: "Runs one SerpAPI search (GET /search.json) with the API key the platform binds to the serpapi-api role.",
        },
      ],
    },
  },
  attribution: {
    built_by: "Kilimanjaro",
    function_category: "data-enrichment",
  },
};
