import { STATUS_CODES } from "node:http";
import { KitHttpError } from "http-error-kit";

/**
 * The parts of Nest's `HttpException` this package uses.
 */
interface IHttpExceptionLike extends Error {
  getStatus: () => number;
  getResponse: () => string | object;
}

/**
 * Whether a value is a Nest `HttpException`, recognised by its `getStatus()`
 * and `getResponse()` methods, so a second copy of `@nestjs/common` works too.
 *
 * @param {unknown} error - The thrown value.
 * @returns {boolean} `true` for an `HttpException`.
 */
export const isHttpExceptionLike = (
  error: unknown,
): error is IHttpExceptionLike =>
  error instanceof Error &&
  typeof (error as Partial<IHttpExceptionLike>).getStatus === "function" &&
  typeof (error as Partial<IHttpExceptionLike>).getResponse === "function";

/** Node's status phrases, keyed by code. */
const phrases = new Map(
  Object.entries(STATUS_CODES).map(([code, phrase]) => [Number(code), phrase]),
);

/**
 * The status phrase of a status code, or a generic one for unregistered codes.
 *
 * @param {number} status - The status code.
 * @returns {string} The phrase.
 */
const phraseOf = (status: number): string =>
  phrases.get(status) ?? (status < 500 ? "Client Error" : "Server Error");

/**
 * Turns a Nest `HttpException` into a kit error with the same status (500 if
 * it isn't a 4xx or 5xx code). A 4xx keeps its message; when the message is a
 * list (the `ValidationPipe`), the list becomes `details.issues` and the
 * message is the status phrase. A 5xx gets the status phrase, never its
 * message.
 *
 * @param {IHttpExceptionLike} error - The exception.
 * @returns {KitHttpError} The kit error.
 */
export const fromHttpException = (error: IHttpExceptionLike): KitHttpError => {
  const raw = error.getStatus();
  const status = Number.isInteger(raw) && raw >= 400 && raw <= 599 ? raw : 500;
  if (status >= 500) {
    return new KitHttpError(status, phraseOf(status));
  }
  const response = error.getResponse();
  const message =
    typeof response === "string"
      ? response
      : (response as { message?: unknown }).message;
  if (Array.isArray(message)) {
    return new KitHttpError(status, phraseOf(status), {
      issues: message.map((issue) => ({ message: issue })),
    });
  }
  return new KitHttpError(
    status,
    typeof message === "string" && message !== "" ? message : phraseOf(status),
  );
};
