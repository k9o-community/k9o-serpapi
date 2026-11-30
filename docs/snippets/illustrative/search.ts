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
