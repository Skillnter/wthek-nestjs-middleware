/**
 * Configuration options for `KitNestJsMiddleware` and
 * `KitNestJsExceptionFilter`.
 *
 * @example
 * ```typescript
 * import type { IKitNestJsMiddlewareOptions } from "@wthek/nestjs-middleware";
 *
 * const options: IKitNestJsMiddlewareOptions = {
 *   log: true,
 *   handleUnknownErrors: true,
 * };
 * ```
 */
export interface IKitNestJsMiddlewareOptions {
  /**
   * Logs every error the filter sees. `true` logs with Nest's `Logger`
   * (context `KitNestJsExceptionFilter`); a function receives the error and
   * the request (an Express `Request` or a Fastify `FastifyRequest`).
   *
   * @default false
   */
  // eslint-disable-next-line no-unused-vars
  log?: boolean | ((error: unknown, req: unknown) => void);

  /**
   * Answers errors that aren't `http-error-kit` errors in the kit's format too.
   * A Nest `HttpException` keeps its status, and its message when it is 4xx
   * (validation messages become `details.issues`); an error with a 4xx
   * `statusCode` or `status` (body parsers) keeps it; anything else becomes a
   * 500 that reveals nothing.
   *
   * When `false`, those errors are handled by Nest's own exception filter.
   *
   * @default false
   */
  handleUnknownErrors?: boolean;
}
