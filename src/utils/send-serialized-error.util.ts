import type { HttpServer } from "@nestjs/common";
import type { ISerializedKitError } from "http-error-kit";

/**
 * Sends the response `serializeKitError` built through the Nest HTTP adapter
 * (Express or Fastify): its status, headers, content type
 * (`application/problem+json` under Problem Details) and JSON body.
 *
 * @param {HttpServer} adapter - The application's HTTP adapter.
 * @param {unknown} response - The platform response object.
 * @param {ISerializedKitError} out - The serialized error.
 * @returns {void} Does not return a value.
 */
export const sendSerializedError = (
  adapter: HttpServer,
  response: unknown,
  out: ISerializedKitError,
): void => {
  for (const [name, value] of Object.entries(out.headers)) {
    adapter.setHeader(response, name, value);
  }
  adapter.setHeader(response, "Content-Type", out.contentType);
  adapter.reply(response, JSON.stringify(out.body), out.status);
};
