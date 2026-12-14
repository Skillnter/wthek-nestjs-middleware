import type { HttpServer } from "@nestjs/common";

/**
 * Whether the response has already started, so it can't be replaced. Uses the
 * adapter's `isHeadersSent()` (NestJS 9 and later); NestJS 8 adapters don't
 * have it, so the same check is made on the response: `headersSent` on
 * Express, `sent` on Fastify.
 *
 * @param {HttpServer} adapter - The HTTP adapter.
 * @param {unknown} response - The adapter's response object.
 * @returns {boolean} `true` once the response has started.
 */
export const isHeadersSent = (
  adapter: HttpServer,
  response: unknown,
): boolean => {
  const { isHeadersSent: check } = adapter as Partial<HttpServer>;
  if (typeof check === "function") {
    return check.call(adapter, response) === true;
  }
  const { headersSent, sent } = (response ?? {}) as {
    headersSent?: unknown;
    sent?: unknown;
  };
  return headersSent === true || sent === true;
};
