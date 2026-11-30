# SerpAPI usage guide

Tasks in order. The code is in [snippets/illustrative](snippets/illustrative/).

## Contents

1. [Run a search](#1-run-a-search)
2. [Page through results](#2-page-through-results)
3. [Read the result and handle a refusal](#3-read-the-result-and-handle-a-refusal)

## 1. Run a search

**Goal**: Get search results back in a workflow.

**Before you start**: The extension is installed in the project, with the role `serpapi-api` bound to your SerpAPI key.

**Steps**:

1. Build the payload for `search`: `query` (not empty), and optionally `engine` (default `google`), `gl` (country, default `us`), `hl` (language, default `en`) and `num` (1 to 100, default 10).
2. Invoke `search` the way your gateway gives for a declared function.

**Check**: `search_metadata.status` is `Success`, and `organic_results` lists the hits with `position`, `title` and `link`.

Code: [search.ts](snippets/illustrative/search.ts).

## 2. Page through results

**Steps**: Invoke `search` again with the same payload and `start` set to the offset of the next page.

## 3. Read the result and handle a refusal

A refusal arrives as an error with a code:

- `SERPAPI_VALIDATION_ERROR`: the payload was refused and nothing was sent. The message names the problem.
- `SERPAPI_INTERNAL_ERROR`: SerpAPI answered with a refusal, or the answer could not be read. Check the key bound to the role.
- `SERPAPI_CREDENTIAL_BROKER_UNAVAILABLE`: the platform could not send for the role. Check that the role is bound.
