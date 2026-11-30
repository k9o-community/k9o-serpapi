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

## Example

This builds the payload for `search` and reads the result. The gateway supplies the way to invoke a function.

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

For tasks in order, read the [usage guide](usage-guide.md). For ready-to-adapt code, see the [snippets](snippets/illustrative/).

## Data stored

None. The extension declares no tables.

## Settings

None.

## Permissions

`egress authenticated_send` on the `serpapi-api` role only.

## Where to go next

- [Usage guide](usage-guide.md): the tasks in order, with the checks and the errors.
- [snippets/illustrative](snippets/illustrative/): code for each function, with placeholders for your own values.
