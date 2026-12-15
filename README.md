# Official @wthek Extension – NestJS Exception Filter for `http-error-kit`

**Seamless NestJS Error Handling with @wthek**

_Built for applications powered by [http-error-kit][http-error-kit], this exception filter sends every `http-error-kit` error thrown in a NestJS app with its status code, headers and body, as JSON or RFC 9457 Problem Details._

> 💡 What the HEK?! Need a hassle-free way to manage error responses for `http-error-kit` errors in NestJS? `@wthek/nestjs-middleware` has got you covered!

✅ **Supports both Express and Fastify** underlying NestJS apps out of the box.

![GitHub Workflow Status](https://img.shields.io/github/actions/workflow/status/skillnter/wthek-nestjs-middleware/main.yml)
[![npm version](https://img.shields.io/npm/v/%40wthek%2Fnestjs-middleware?color=brightgreen)](https://www.npmjs.com/package/@wthek/nestjs-middleware)
[![GitHub license](https://img.shields.io/github/license/skillnter/wthek-nestjs-middleware?color=brightgreen)](LICENSE)
[![GitHub Issues](https://img.shields.io/github/issues/Skillnter/wthek-nestjs-middleware)](https://github.com/Skillnter/wthek-nestjs-middleware/issues)
[![Codacy Badge](https://app.codacy.com/project/badge/Coverage/06de705481ac4f9db62a08328b4af81b)](https://app.codacy.com/gh/Skillnter/wthek-nestjs-middleware/dashboard?utm_source=gh&utm_medium=referral&utm_content=&utm_campaign=Badge_coverage)
[![Codacy Badge](https://app.codacy.com/project/badge/Grade/06de705481ac4f9db62a08328b4af81b)](https://app.codacy.com/gh/Skillnter/wthek-nestjs-middleware/dashboard?utm_source=gh&utm_medium=referral&utm_content=&utm_campaign=Badge_grade)
![npms.io (final)](https://img.shields.io/npms-io/maintenance-score/%40wthek%2Fnestjs-middleware?color=brightgreen)
![npm](https://img.shields.io/npm/dy/%40wthek%2Fnestjs-middleware)
[![Bundle Size](https://img.shields.io/bundlejs/size/%40wthek%2Fnestjs-middleware)](https://bundlejs.com/?q=%40wthek%2Fnestjs-middleware)
![NPM Type Definitions](https://img.shields.io/npm/types/%40wthek%2Fnestjs-middleware)
[![Socket Badge](https://socket.dev/api/badge/npm/package/@wthek/nestjs-middleware/)](https://socket.dev/npm/package/@wthek/nestjs-middleware/overview/)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-121013?logo=github&logoColor=white)](https://skillnter.github.io/wthek-nestjs-middleware/)
[![Github Sponsors](https://img.shields.io/badge/GitHub%20Sponsors-30363D?&logo=GitHub-Sponsors&logoColor=EA4AAA)](https://github.com/sponsors/Skillnter)
[![Open Collective](https://img.shields.io/badge/Open%20Collective-3385FF?logo=open-collective&logoColor=white)](https://opencollective.com/skillnter)
[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?&logo=buy-me-a-coffee&logoColor=black)](https://www.buymeacoffee.com/skillnter)
[![Patreon](https://img.shields.io/badge/Patreon-F96854?logo=patreon&logoColor=white)](https://www.patreon.com/skillnter)
[![PayPal](https://img.shields.io/badge/PayPal-003087?logo=paypal&logoColor=fff)](https://www.paypal.me/skillnte)

## Features

- **Official `http-error-kit` Extension** – The recommended error handling for NestJS apps.
- **A real exception filter** – Kit errors thrown in controllers, services, guards, pipes and interceptors are answered with their status, headers and body.
- **Express and Fastify** – One filter for both NestJS adapters.
- **Problem Details** – With `KitHttpErrorConfig.useProblemDetails()`, responses are RFC 9457 Problem Details sent as `application/problem+json`.
- **Nest's own exceptions** – `HttpException` keeps its status; with `handleUnknownErrors` it is answered in the kit's format, and `ValidationPipe` messages become validation issues.
- **Nothing leaks** – Unknown errors become a 500 with only the status phrase.
- **Configurable Logging** – Nest's `Logger` or your own callback.
- **NestJS 8 to 11**, ES modules and CommonJS.

## Table of Content

- [Installation](#installation)
- [Usage](#usage)
- [Options](#options)
- [Responses](#responses)
- [How It Works](#how-it-works)
- [Why Use @wthek/nestjs-middleware?](#why-use-wtheknestjs-middleware)
- [Migrating from 1.x](#migrating-from-1x)
- [AI Agent Integration](#ai-agent-integration)
- [Explore More WTHek Extensions](#explore-more-wthek-extensions)
- [People](#people)
- [Donations](#donations)
- [License](#license)

## Installation

```console
npm install @wthek/nestjs-middleware http-error-kit
```

> **Peer dependencies:** `@nestjs/common` and `@nestjs/core` (8 to 11), and `http-error-kit` 2.x installed next to this package, as above. Your app and this package then share one copy of the kit, including its formatter configuration.

## Usage

Call `KitNestJsMiddleware(app)` in `main.ts`, before the server starts. It registers `KitNestJsExceptionFilter` as a global exception filter.

```typescript
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { KitNestJsMiddleware } from "@wthek/nestjs-middleware";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Works with the Express and the Fastify adapter
  KitNestJsMiddleware(app, {
    log: true, // Logs errors with Nest's Logger
    handleUnknownErrors: true, // Answers every error in the kit's format
  });

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
```

```typescript
// users.controller.ts
import { Controller, Get, Param } from "@nestjs/common";
import { NotFoundError } from "http-error-kit";

@Controller("users")
export class UsersController {
  @Get(":id")
  find(@Param("id") id: string) {
    throw new NotFoundError("User not found", { userId: id });
  }
}
```

**As a provider**

To register the filter in a module instead (for example so it also applies in end-to-end tests that build the app from the module), use `APP_FILTER`:

```typescript
import { Module } from "@nestjs/common";
import { APP_FILTER, HttpAdapterHost } from "@nestjs/core";
import { KitNestJsExceptionFilter } from "@wthek/nestjs-middleware";

@Module({
  providers: [
    {
      provide: APP_FILTER,
      useFactory: (host: HttpAdapterHost) =>
        new KitNestJsExceptionFilter(
          { handleUnknownErrors: true },
          host.httpAdapter,
        ),
      inject: [HttpAdapterHost],
    },
  ],
})
export class AppModule {}
```

With the default options, `{ provide: APP_FILTER, useClass: KitNestJsExceptionFilter }` is enough.

**Custom Logger**

```typescript
KitNestJsMiddleware(app, {
  log: (error, req) => {
    // req is an Express Request or a Fastify request
    console.error(error);
  },
});
```

## Options

| Option                | Type                                | Default | Description                                                                                                                                                                                                                                                                                                             |
| --------------------- | ----------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `log`                 | `boolean \| ((error, req) => void)` | `false` | When `true`, logs with Nest's `Logger` (context `KitNestJsExceptionFilter`). When a function, uses your custom callback.                                                                                                                                                                                                |
| `handleUnknownErrors` | `boolean`                           | `false` | When `true`, errors that aren't kit errors are answered in the kit's format: an `HttpException` keeps its status (and its message when 4xx), an error with a 4xx `statusCode` (body parsers) keeps it, anything else becomes a 500 with only the status phrase. When `false`, Nest's own exception filter handles them. |

## Responses

Kit errors are sent as `serializeKitError()` from `http-error-kit` returns them:

- **Status:** the error's status code.
- **Headers:** headers set on the error with `setHeader()` or `setHeaders()`, such as `WWW-Authenticate`, `Allow` or `Retry-After`.
- **Content type:** `application/problem+json` for Problem Details, otherwise `application/json`.
- **Body:** the error's JSON body.

```typescript
// Default
throw new NotFoundError("User not found");
// 404, application/json
// { "statusCode": 404, "message": "User not found" }

// With KitHttpErrorConfig.useProblemDetails()
throw new NotFoundError("User not found", { userId: "42" });
// 404, application/problem+json
// { "type": "https://www.rfc-editor.org/rfc/rfc9110.html#section-15.5.5",
//   "title": "Not Found", "status": 404, "detail": "User not found", "userId": "42" }
```

**Errors that aren't kit errors**

| Error                                                            | `handleUnknownErrors: true`                                                     | `handleUnknownErrors: false`        |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------- |
| `HttpException` 4xx (incl. unknown routes: "Cannot GET /x")      | Kit format, status and message kept                                             | Nest's response                     |
| `ValidationPipe` errors                                          | Kit format, 400, messages in `details.issues` (Problem Details `invalidParams`) | Nest's response                     |
| `HttpException` 5xx                                              | Kit format, status kept, message replaced by the status phrase                  | Nest's response                     |
| Other errors with a 4xx `statusCode` (malformed JSON, too large) | Kit format, status kept                                                         | Nest's response                     |
| Anything else (`Error`, strings, objects, `null`)                | Kit format, 500, "Internal Server Error"                                        | Nest's 500, "Internal server error" |

Unknown routes reach the filter as Nest's `NotFoundException`, so no extra not-found handler is needed.

## How It Works

- `KitNestJsExceptionFilter` extends Nest's `BaseExceptionFilter` and catches every exception (`@Catch()`) in HTTP requests.
- Kit errors (from either the ES module or the CommonJS build of `http-error-kit`) are sent through the Nest HTTP adapter with their status, headers, content type and body.
- Errors it doesn't answer, and errors after the response has started, go to `BaseExceptionFilter`, Nest's own handling.
- Microservice and WebSocket contexts are left to their own exception layers.

## Why Use `@wthek/nestjs-middleware`?

- **Works with Nest's exception layer** – Errors from controllers, guards, pipes and interceptors are all covered.
- **No manual error mapping** – Status codes and headers come from the error class.
- **Consistent API responses** – Kit errors and, with `handleUnknownErrors`, Nest's own exceptions have the same format.
- **Express or Fastify** – Switch adapters without changing error handling.

## Migrating from 1.x

- **Kit errors thrown in controllers are now answered.** 1.x registered Express or Fastify error middleware, which errors handled by Nest's exception layer never reach: Nest answered every kit error with 500 "Internal server error". 2.0.0 registers an exception filter.
- **Headers:** headers set on an error with `setHeader()` are sent.
- **Content type:** Problem Details responses are sent as `application/problem+json`.
- **Unknown errors without `handleUnknownErrors`** are handled by Nest's own filter (500 "Internal server error"; `HttpException` keeps its response).
- **`log: true`** logs with Nest's `Logger` instead of the engine's logger.
- **No more `FSTWRN004`:** on the Fastify adapter, 1.x replaced Nest's Fastify error handler, which Fastify reported with this warning.
- **New:** `KitNestJsExceptionFilter`, for `useGlobalFilters` or `APP_FILTER`.
- **Dependencies:** `@wthek/express-middleware` and `@wthek/fastify-middleware` are no longer dependencies. `@nestjs/core` is now a peer dependency (every Nest app has it). Requires `http-error-kit` 2.x.

## AI Agent Integration

When building with AI coding assistants (Claude Code, Cursor, GitHub Copilot, Antigravity, Devin), add the following directive to your project's `.cursorrules`, `.github/copilot-instructions.md`, or system prompt:

```markdown
### NestJS Error Handling Rule

- Always throw semantic error classes from `http-error-kit` (e.g., `BadRequestError`, `NotFoundError`, `UnauthorizedError`) in NestJS controllers, services, and guards.
- In `main.ts`, register `@wthek/nestjs-middleware` right after `NestFactory.create`: `KitNestJsMiddleware(app, { handleUnknownErrors: true })`.
- The filter works with the Express and the Fastify adapter; to register it in a module, provide `KitNestJsExceptionFilter` as `APP_FILTER`.
```

## Explore More WTHek Extensions

The WTHek ecosystem continues to grow with new extensions to simplify error handling across various frameworks and libraries. Stay updated with the latest tools that integrate seamlessly with `http-error-kit`.

**Check out the official list of extensions**: [Official Extensions List](https://github.com/Skillnter/http-error-kit/wiki/Official-Extensions-List)

## People

The original author of the project is [Himanshu Bansal][skillnter]

## Sponsorship & Support

`@wthek/nestjs-middleware` is free and open source. If it saves you time, here is how you can support its development.

### For companies

- **Sponsor the project:** [GitHub Sponsors](https://github.com/sponsors/Skillnter). Company sponsors get their logo in this README.
- **Enterprise support:** available as part of the [Tidelift Subscription](https://tidelift.com/funding/github/npm/@wthek/nestjs-middleware). Tidelift gives you commercial support and maintenance for the open-source dependencies you use, and pays the maintainers of the exact packages you depend on.

### For individuals

- [GitHub Sponsors](https://github.com/sponsors/Skillnter)
- [Buy Me A Coffee](https://www.buymeacoffee.com/skillnter)
- [PayPal](https://www.paypal.me/skillnte)
- [Patreon](https://www.patreon.com/skillnter)
- [Open Collective](https://opencollective.com/skillnter)

You can also use the following:

![BTC: bc1p22h4nsad5d8ketyhuvf0vyva6unttxwzzqvkty5r839as0mlclgs72d3mf](https://img.shields.io/badge/BTC-bc1p22h4nsad5d8ketyhuvf0vyva6unttxwzzqvkty5r839as0mlclgs72d3mf-brightgreen)

![ETH: 0x1D59a291391a3CE17C63D5dC50F258Dc0Ab62889](https://img.shields.io/badge/ETH-0x1D59a291391a3CE17C63D5dC50F258Dc0Ab62889-brightgreen)

![BNB: 0x1D59a291391a3CE17C63D5dC50F258Dc0Ab62889](https://img.shields.io/badge/BNB-0x1D59a291391a3CE17C63D5dC50F258Dc0Ab62889-brightgreen)

## License

`@wthek/nestjs-middleware` project is open-sourced software licensed under the [MIT license](LICENSE) by [Himanshu Bansal][skillnter].

[skillnter]: https://github.com/Skillnter/
[http-error-kit]: https://www.npmjs.com/package/http-error-kit
