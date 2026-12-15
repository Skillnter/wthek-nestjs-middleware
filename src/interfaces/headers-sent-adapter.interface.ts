/**
 * The part of Nest's `HttpServer` that `isHeadersSent` uses. `isHeadersSent`
 * is left untyped because NestJS 8 adapters don't have it; it's called only
 * once it's found to be a function.
 */
export interface IHeadersSentAdapter {
  isHeadersSent?: unknown;
}
