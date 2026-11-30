/**
 * k9o-serpapi — core connector entry point.
 *
 * Install handling is RETIRED: no extension holds
 * a vendor credential, at install, at rest or at use. The SerpAPI key is
 * bound and attached by the platform; that authenticated-send verb is not
 * extension-callable yet, so install refuses and `search` (src/outbound.ts)
 * refuses with SERPAPI_CREDENTIAL_BROKER_UNAVAILABLE.
 *
 * Engine default: "google". Operators can specify any SerpAPI-supported engine
 * (bing, youtube, google_images, google_news, etc.) via the engine param.
 */

import { ExtensionError, SerpapiErrorCode } from "./error.ts";

export {
  search,
  refusingSender,
  SERPAPI_API_ROLE,
  type SearchOptions,
  type SearchResult,
  type OrganicResult,
  type AuthenticatedSender,
  type SenderRequest,
  type SenderResponse,
} from "./outbound.ts";

/** Why every credential-handling entry point refuses. */
export const RETIRED_MESSAGE =
  "SerpAPI install is retired until the platform's credential service is available. An extension may not hold a vendor API key, so the key is bound and attached by the platform, which does not offer authenticated send to extensions yet (ruling 2026-10-10).";

/** Retired: refuses. See RETIRED_MESSAGE. */
export async function install(..._args: unknown[]): Promise<never> {
  throw new ExtensionError(SerpapiErrorCode.CREDENTIAL_BROKER_UNAVAILABLE, RETIRED_MESSAGE);
}

/** Retired: nothing is held, so there is nothing to clear. */
export function uninstall(): void {}
