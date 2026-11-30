/**
 * ExtensionError — typed error envelope.
 *
 * Extension-emitted errors carry a typed `<SLUG_SCREAMING>_*` code.
 * Tests using `.rejects.toThrow("<message>")` continue to pass because
 * ExtensionError extends Error and preserves the original message.
 *
 * Error code prefixes:
 *  - Extension errors use `<SLUG_SCREAMING_CASE>_*` prefix in code field
 *  - Gateway-substrate errors use `K9O_*` prefix (extension correctly doesn't emit those)
 */

export class ExtensionError extends Error {
  constructor(
    public readonly code: string,
    message?: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message ?? code);
    this.name = "ExtensionError";
  }
}

/**
 * SERPAPI_* codes emitted by this package. The first two keep the values the
 * pre-seam code used; CREDENTIAL_BROKER_UNAVAILABLE is returned by every
 * credential-handling entry point and by the production default sender.
 */
export const SerpapiErrorCode = {
  VALIDATION_ERROR: "SERPAPI_VALIDATION_ERROR",
  INTERNAL_ERROR: "SERPAPI_INTERNAL_ERROR",
  CREDENTIAL_BROKER_UNAVAILABLE: "SERPAPI_CREDENTIAL_BROKER_UNAVAILABLE",
} as const;
