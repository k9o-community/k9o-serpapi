/**
 * The sandbox function for serpapi: `search`, over src/outbound.ts, with the route sender built for the call
 * (src/background.ts). The API key is placed by the platform (the `serpapi` issuer puts it in the `api_key` query parameter
 * after the extension's request leaves); no handler receives, reads or forwards it.
 */
import { search, type AuthenticatedSender, type SearchOptions } from "./outbound.ts";
import { ExtensionError, SerpapiErrorCode } from "./error.ts";

export type HandlerContext = { sender: AuthenticatedSender };

export const handlers = {
  search: (payload: unknown, ctx: HandlerContext) => {
    if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
      throw new ExtensionError(SerpapiErrorCode.VALIDATION_ERROR, "The payload must be a JSON object with a query.");
    }
    const opts = payload as Record<string, unknown>;
    if (typeof opts["query"] !== "string" || opts["query"].length === 0) {
      throw new ExtensionError(SerpapiErrorCode.VALIDATION_ERROR, "search requires a non-empty query string.");
    }
    return search(opts as unknown as SearchOptions, ctx.sender);
  },
} as const;

/** The API's fixed origin. The binding is held to this host (manifest `destination_hosts`) and to `/search.json`. */
export const SERPAPI_ORIGIN = "https://serpapi.com";
