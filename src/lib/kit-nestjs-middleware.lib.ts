import type { INestApplication } from "@nestjs/common";
import type { IKitNestJsMiddlewareOptions } from "../interfaces";
import { KitNestJsExceptionFilter } from "./kit-nestjs-exception-filter.lib";

/**
 * Registers `KitNestJsExceptionFilter` as a global exception filter on the
 * NestJS application, on the Express or the Fastify adapter.
 *
 * @param {INestApplication} app - The NestJS application instance.
 * @param {IKitNestJsMiddlewareOptions} [options] - Logging and unknown-error handling.
 * @returns {void} Does not return a value.
 *
 * @example
 * ```typescript
 * import { NestFactory } from "@nestjs/core";
 * import { KitNestJsMiddleware } from "@wthek/nestjs-middleware";
 * import { AppModule } from "./app.module";
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *   KitNestJsMiddleware(app, { log: true, handleUnknownErrors: true });
 *   await app.listen(process.env.PORT ?? 3000);
 * }
 * bootstrap();
 * ```
 */
export function KitNestJsMiddleware(
  app: INestApplication,
  options?: IKitNestJsMiddlewareOptions,
): void {
  app.useGlobalFilters(
    new KitNestJsExceptionFilter(options, app.getHttpAdapter()),
  );
}
