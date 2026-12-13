import {
  Catch,
  Logger,
  type ArgumentsHost,
  type HttpServer,
} from "@nestjs/common";
import { BaseExceptionFilter } from "@nestjs/core";
import { serializeKitError } from "http-error-kit";
import type { IKitNestJsMiddlewareOptions } from "../interfaces";
import {
  fromHttpException,
  isHttpExceptionLike,
  sendSerializedError,
} from "../utils";

/**
 * A global NestJS exception filter for `http-error-kit`. Kit errors thrown in
 * controllers, guards, pipes and interceptors are sent with their status,
 * headers, content type and body (Problem Details when
 * `KitHttpErrorConfig.useProblemDetails()` is on), on the Express and the
 * Fastify adapter. Errors from either build of the kit (ES module or
 * CommonJS) are recognised.
 *
 * Errors it doesn't answer go to Nest's own `BaseExceptionFilter`.
 * `KitNestJsMiddleware(app)` registers it; to register it yourself, see the
 * examples.
 *
 * @example
 * ```typescript
 * // main.ts
 * const app = await NestFactory.create(AppModule);
 * app.useGlobalFilters(
 *   new KitNestJsExceptionFilter({ handleUnknownErrors: true }, app.getHttpAdapter()),
 * );
 *
 * // or as a provider in AppModule
 * providers: [
 *   {
 *     provide: APP_FILTER,
 *     useFactory: (host: HttpAdapterHost) =>
 *       new KitNestJsExceptionFilter({ handleUnknownErrors: true }, host.httpAdapter),
 *     inject: [HttpAdapterHost],
 *   },
 * ]
 * ```
 */
export class KitNestJsExceptionFilter extends BaseExceptionFilter {
  private static readonly kitLogger = new Logger("KitNestJsExceptionFilter");

  private readonly options: Required<IKitNestJsMiddlewareOptions>;

  /**
   * @param {IKitNestJsMiddlewareOptions} [options] - Logging and unknown-error handling.
   * @param {HttpServer} [applicationRef] - The HTTP adapter, `app.getHttpAdapter()`.
   * Not needed when Nest creates the filter (`APP_FILTER` with `useClass`).
   */
  constructor(
    options?: IKitNestJsMiddlewareOptions,
    applicationRef?: HttpServer,
  ) {
    super(applicationRef);
    this.options = {
      log: options?.log ?? false,
      handleUnknownErrors: options?.handleUnknownErrors ?? false,
    };
  }

  /**
   * Answers an exception, or hands it to Nest's `BaseExceptionFilter`.
   *
   * @param {unknown} exception - The thrown value.
   * @param {ArgumentsHost} host - The execution context.
   * @returns {void} Does not return a value.
   */
  catch(exception: unknown, host: ArgumentsHost): void {
    // Microservices and WebSockets have their own exception layers.
    if (host.getType() !== "http") {
      throw exception;
    }

    const http = host.switchToHttp();
    const { log, handleUnknownErrors } = this.options;
    if (typeof log === "function") {
      log(exception, http.getRequest());
    } else if (log) {
      KitNestJsExceptionFilter.kitLogger.error(exception);
    }

    const adapter = (this.applicationRef ??
      this.httpAdapterHost?.httpAdapter) as HttpServer;
    const response: unknown = http.getResponse();

    const out =
      adapter.isHeadersSent(response) === true
        ? undefined
        : handleUnknownErrors
          ? serializeKitError(
              isHttpExceptionLike(exception)
                ? fromHttpException(exception)
                : exception,
              { handleUnknownErrors: true },
            )
          : serializeKitError(exception);

    if (!out) {
      super.catch(exception, host);
      return;
    }
    sendSerializedError(adapter, response, out);
  }
}

// Applied by hand so the package builds without decorator support.
Catch()(KitNestJsExceptionFilter);
