# SerpAPI

SerpAPI runs web searches through SerpAPI and returns the results to a workflow.

For: evaluators (sections 2 and 3), integrators (sections 1 and 4 and the usage guide), operators (sections 5 to 7).

## Contents

1. [Quick start](#1-quick-start)
2. [What it does and does not do](#2-what-it-does-and-does-not-do)
3. [Requirements](#3-requirements)
4. [Install and configure](#4-install-and-configure)
5. [Troubleshooting](#5-troubleshooting)
6. [What it stores and where it sends data](#6-what-it-stores-and-where-it-sends-data)
7. [Limits](#7-limits)
8. [Placeholders](#8-placeholders)
9. [Where to go next](#9-where-to-go-next)

## 1. Quick start

The extension has no quick start that runs from a clean project, because every call needs an installed extension, a bound credential role and a gateway.

Before you start, you need:

1. The extension installed in a project, with the role `serpapi-api` bound to your SerpAPI key.
2. A search term.

### Example

This builds the payload for `search` and reads the result. The gateway supplies the way to invoke a function. It is `snippets/illustrative/search.ts`.

Illustrative: shows the shape of the call. Replace the placeholders for your project.

```ts
// The payload for the function `search`, and the handling of its result.
// The gateway supplies the way to invoke a declared function. This file shows the payload and the result only.

type SearchPayload = {
  query: string; // not empty
  engine?: string; // default "google"
  gl?: string; // country code, default "us"
  hl?: string; // interface language, default "en"
  num?: number; // 1 to 100, default 10
  start?: number; // offset for the next page
};

type SearchResult = {
  search_metadata: { id: string; status: string };
  organic_results?: { position: number; title: string; link: string; snippet?: string }[];
};

const payload: SearchPayload = { query: "<search-terms>", num: 5 };

function interpret(result: SearchResult): void {
  for (const hit of result.organic_results ?? []) {
    console.log(hit.position, hit.title, hit.link);
  }
}

// A refusal arrives as an error with a code.
function interpretError(error: { code?: string; message?: string }): void {
  console.error(error.code, error.message);
}

console.log(JSON.stringify(payload));
export { interpret, interpretError };
```

For tasks in order, read the [usage guide](usage-guide.md). For more code, see the [snippets](snippets/illustrative/).

## 2. What it does and does not do

It does:

- Declare one function, `search`.
- Send `GET /search.json` with the non-secret query parameters you pass (`query`, `engine`, `gl`, `hl`, `num`, `start`).
- Return SerpAPI's JSON answer, including `search_metadata` and `organic_results`.
- Refuse a payload without a non-empty `query` with `SERPAPI_VALIDATION_ERROR` and send nothing.

| Function | What it does |
|---|---|
| `search` | Runs one SerpAPI search (`GET /search.json`) with the key bound to `serpapi-api`. Use SerpAPI's `engine` parameter and your `query` to pick the search engine and query. |

It does not:

- Build, name or forward the API key. SerpAPI takes it as the `api_key` query parameter, and the platform adds it to the URL after the request leaves the extension.
- Call any SerpAPI endpoint other than `/search.json`.
- Create tables or keep a copy of a result.

## 3. Requirements

- A credential role named `serpapi-api` (shape `bearer`), bound to your SerpAPI key.
- The host `serpapi.com`. The binding is limited to the path prefix `/search.json`.

## 4. Install and configure

The extension has no settings. At install, an operator binds the role `serpapi-api` to the SerpAPI key. The extension's permission is `egress authenticated_send` on that role, and nothing else.

## 5. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `SERPAPI_VALIDATION_ERROR` | `query` is missing or empty, or the payload is not a JSON object. | Pass a non-empty `query`. |
| `SERPAPI_INTERNAL_ERROR` | SerpAPI answered with a refusal, or its answer was not JSON. | Check the key bound to the role. The message holds the status SerpAPI returned. |
| `SERPAPI_CREDENTIAL_BROKER_UNAVAILABLE` | The platform could not send for the role. | Check that the role `serpapi-api` is bound. |

## 6. What it stores and where it sends data

**Stored.** Nothing. The extension declares no tables.

**Sent.** Each call sends one HTTPS `GET` to `serpapi.com` on the path `/search.json`, with the query parameters you passed. The platform adds the key to the URL. The extension grants no other host.

## 7. Limits

SerpAPI accepts `num` from 1 to 100 and the extension passes the value on. SerpAPI's own limits on searches per period and rate apply.

## 8. Placeholders

| Placeholder | Meaning |
|---|---|
| `<search-terms>` | The text to search for. |

## 9. Where to go next

- [usage-guide.md](usage-guide.md): run a search, page through results, and handle a refusal.
- [snippets/illustrative](snippets/illustrative/): code for each function, with placeholders for your own values.
