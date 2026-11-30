# SerpAPI

Runs web searches through SerpAPI and returns the results to a workflow.

## What it does

The `search` function sends `GET /search.json` with non-secret query parameters. SerpAPI takes the API key as the `api_key` query parameter. The platform adds it to the URL after the request leaves the extension, so no code in the extension builds, names or forwards it.

## What you need

- A credential role named `serpapi-api` (shape `bearer`), bound to your SerpAPI key.
- The host `serpapi.com`. The binding is limited to the path prefix `/search.json`.

## Functions

| Function | What it does |
|---|---|
| `search` | Runs one SerpAPI search (`GET /search.json`) with the key bound to `serpapi-api`. Use SerpAPI's `engine` and `q` parameters to pick the search engine and query. |

## Data stored

None. The extension declares no tables.

## Settings

None.

## Permissions

`egress authenticated_send` on the `serpapi-api` role only.
