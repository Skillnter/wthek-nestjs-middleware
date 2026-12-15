/**
 * The parts of Nest's `HttpException` this package uses.
 */
export interface IHttpExceptionLike extends Error {
  getStatus: () => number;
  getResponse: () => string | object;
}
