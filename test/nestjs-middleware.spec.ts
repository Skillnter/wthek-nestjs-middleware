import "reflect-metadata";
import {
  BadRequestException,
  Body,
  CanActivate,
  Controller,
  Get,
  HttpException,
  Logger,
  Module,
  Post,
  ServiceUnavailableException,
  UseGuards,
  ValidationPipe,
  type INestApplication,
} from "@nestjs/common";
import { APP_FILTER, NestFactory } from "@nestjs/core";
import { ExpressAdapter } from "@nestjs/platform-express";
import { FastifyAdapter } from "@nestjs/platform-fastify";
import { IsInt, IsString } from "class-validator";
import {
  BadRequestError,
  ForbiddenError,
  KitHttpError,
  KitHttpErrorConfig,
  NotFoundError,
  UnauthorizedError,
} from "http-error-kit";
import type { AddressInfo } from "node:net";
import {
  KitNestJsExceptionFilter,
  KitNestJsMiddleware,
  type IKitNestJsMiddlewareOptions,
} from "../src";
import { isHeadersSent } from "../src/utils";

class CreateUserDto {
  @IsString()
  name!: string;

  @IsInt()
  age!: number;
}

class DenyGuard implements CanActivate {
  canActivate(): boolean {
    throw new ForbiddenError("No access");
  }
}

let thrown: () => unknown = () => undefined;

@Controller()
class AppController {
  @Get("r")
  async route() {
    await Promise.resolve();
    return thrown();
  }

  @Post("users")
  create(@Body(new ValidationPipe()) dto: CreateUserDto) {
    return dto;
  }

  @Post("json")
  json(@Body() body: unknown) {
    return body;
  }

  @Get("guarded")
  @UseGuards(DenyGuard)
  guarded() {
    return "never";
  }
}

@Module({ controllers: [AppController] })
class AppModule {}

const adapters: [string, () => ExpressAdapter | FastifyAdapter][] = [
  ["Express", () => new ExpressAdapter()],
  ["Fastify", () => new FastifyAdapter({ bodyLimit: 50 })],
];

describe.each(adapters)("NestJS on %s", (name, createAdapter) => {
  let app: INestApplication;

  const start = async (
    options?: IKitNestJsMiddlewareOptions,
    module: unknown = AppModule,
  ) => {
    app = await NestFactory.create(
      module as typeof AppModule,
      createAdapter(),
      {
        logger: false,
        bodyParser: true,
        rawBody: false,
      },
    );
    if (name === "Express") {
      (
        app as unknown as { useBodyParser: (t: string, o: object) => void }
      ).useBodyParser("json", { limit: 50 });
    }
    if (options !== null) KitNestJsMiddleware(app, options);
    await app.listen(0, "127.0.0.1");
    return app;
  };

  const call = async (path = "/r", init?: RequestInit) => {
    const { port } = app.getHttpServer().address() as AddressInfo;
    const res = await fetch(`http://127.0.0.1:${port}${path}`, init);
    const text = await res.text();
    return {
      status: res.status,
      type: res.headers.get("content-type") ?? "",
      headers: res.headers,
      text,
      json: () => JSON.parse(text),
    };
  };

  const postJson = (path: string, body: string) =>
    call(path, {
      method: "POST",
      body,
      headers: { "content-type": "application/json" },
    });

  afterEach(async () => {
    KitHttpErrorConfig.resetFormatter();
    jest.restoreAllMocks();
    thrown = () => undefined;
    // fetch keeps the connection alive; Node 18's close() waits for it.
    app?.getHttpServer().closeAllConnections?.();
    await app?.close();
  });

  describe("kit errors", () => {
    it("sends status and JSON body of a KitGeneralError", async () => {
      await start();
      thrown = () => {
        throw new BadRequestError("Invalid email", { field: "email" });
      };
      const res = await call();
      expect(res.status).toBe(400);
      expect(res.type).toMatch(/^application\/json/);
      expect(res.json()).toEqual({
        statusCode: 400,
        message: "Invalid email",
        details: { field: "email" },
      });
    });

    it("sends a KitHttpError with its formatter output", async () => {
      await start();
      thrown = () => {
        throw new KitHttpError(409, "Taken").setFormatter((s, m) => ({
          code: s,
          error: m,
        }));
      };
      const res = await call();
      expect(res.status).toBe(409);
      expect(res.json()).toEqual({ code: 409, error: "Taken" });
    });

    it("sends the error's headers", async () => {
      await start();
      thrown = () => {
        throw new UnauthorizedError("Token expired").setHeader(
          "WWW-Authenticate",
          'Bearer realm="api"',
        );
      };
      const res = await call();
      expect(res.status).toBe(401);
      expect(res.headers.get("www-authenticate")).toBe('Bearer realm="api"');
    });

    it("sends Problem Details as application/problem+json", async () => {
      KitHttpErrorConfig.useProblemDetails();
      await start();
      thrown = () => {
        throw new NotFoundError("User 42 not found", { userId: "42" });
      };
      const res = await call();
      expect(res.status).toBe(404);
      expect(res.type).toMatch(/^application\/problem\+json/);
      expect(res.json()).toMatchObject({
        title: "Not Found",
        status: 404,
        detail: "User 42 not found",
        userId: "42",
      });
    });

    it("answers kit errors thrown in guards", async () => {
      await start();
      const res = await call("/guarded");
      expect(res.status).toBe(403);
      expect(res.json()).toEqual({ statusCode: 403, message: "No access" });
    });

    it("works as an APP_FILTER created by Nest", async () => {
      @Module({
        controllers: [AppController],
        providers: [
          { provide: APP_FILTER, useClass: KitNestJsExceptionFilter },
        ],
      })
      class FilterModule {}
      await start(null as unknown as undefined, FilterModule);
      thrown = () => {
        throw new BadRequestError("Via DI");
      };
      const res = await call();
      expect(res.status).toBe(400);
      expect(res.json()).toEqual({ statusCode: 400, message: "Via DI" });
    });
  });

  describe("unknown errors without handleUnknownErrors", () => {
    it.each([
      ["an Error", () => new Error("SECRET")],
      ["a string", () => "SECRET"],
      ["null", () => null],
      ["an object", () => ({ status: 418, message: "SECRET" })],
    ])("leave %s to Nest, which masks it", async (_n, make) => {
      await start();
      thrown = () => {
        throw make();
      };
      const res = await call();
      expect(res.status).toBe(500);
      expect(res.json()).toEqual({
        statusCode: 500,
        message: "Internal server error",
      });
    });

    it("leave HttpException to Nest", async () => {
      await start();
      thrown = () => {
        throw new BadRequestException("Bad input");
      };
      const res = await call();
      expect(res.status).toBe(400);
      expect(res.json()).toEqual({
        statusCode: 400,
        message: "Bad input",
        error: "Bad Request",
      });
    });

    it("leave unknown routes to Nest", async () => {
      await start();
      const res = await call("/missing");
      expect(res.status).toBe(404);
      expect(res.json()).toMatchObject({ statusCode: 404, error: "Not Found" });
    });
  });

  describe("unknown errors with handleUnknownErrors", () => {
    const on = { handleUnknownErrors: true };

    it.each([
      ["an Error", () => new Error("SECRET")],
      ["a string", () => "SECRET"],
      ["null", () => null],
      ["an object", () => ({ status: 418, message: "SECRET" })],
    ])("mask %s as a 500", async (_n, make) => {
      await start(on);
      thrown = () => {
        throw make();
      };
      const res = await call();
      expect(res.status).toBe(500);
      expect(res.type).toMatch(/^application\/json/);
      expect(res.json()).toEqual({
        statusCode: 500,
        message: "Internal Server Error",
      });
    });

    it("are masked as Problem Details when that is on", async () => {
      KitHttpErrorConfig.useProblemDetails();
      await start(on);
      thrown = () => {
        throw new Error("SECRET");
      };
      const res = await call();
      expect(res.status).toBe(500);
      expect(res.type).toMatch(/^application\/problem\+json/);
      expect(res.text).not.toContain("SECRET");
    });

    it("keep a 4xx HttpException's status and message", async () => {
      await start(on);
      thrown = () => {
        throw new BadRequestException("Bad input");
      };
      const res = await call();
      expect(res.status).toBe(400);
      expect(res.json()).toEqual({ statusCode: 400, message: "Bad input" });
    });

    it("keep a 5xx HttpException's status but not its message", async () => {
      await start(on);
      thrown = () => {
        throw new ServiceUnavailableException("SECRET", {
          description: "SECRET too",
        });
      };
      const res = await call();
      expect(res.status).toBe(503);
      expect(res.json()).toEqual({
        statusCode: 503,
        message: "Service Unavailable",
      });
    });

    it("list ValidationPipe messages as issues", async () => {
      KitHttpErrorConfig.useProblemDetails();
      await start(on);
      const res = await postJson("/users", JSON.stringify({ age: "x" }));
      expect(res.status).toBe(400);
      expect(res.type).toMatch(/^application\/problem\+json/);
      const body = res.json();
      expect(body).toMatchObject({ status: 400, title: "Bad Request" });
      expect(body.detail).toBeUndefined();
      expect(body.invalidParams).toEqual(
        expect.arrayContaining([
          { message: "name must be a string" },
          { message: "age must be an integer number" },
        ]),
      );
    });

    it("answer unknown routes in the kit's format", async () => {
      await start(on);
      const res = await call("/missing");
      expect(res.status).toBe(404);
      expect(res.json()).toEqual({
        statusCode: 404,
        message: "Cannot GET /missing",
      });
    });

    it("keep 400 for malformed JSON", async () => {
      await start(on);
      const res = await postJson("/json", "{bad");
      expect(res.status).toBe(400);
      expect(res.json()).toMatchObject({ statusCode: 400 });
    });

    it("keep 413 for a body that is too large", async () => {
      await start(on);
      const res = await postJson(
        "/json",
        JSON.stringify({ a: "x".repeat(100) }),
      );
      expect(res.status).toBe(413);
      expect(res.json()).toMatchObject({ statusCode: 413 });
    });
  });

  describe("logging", () => {
    it("logs with Nest's Logger when log is true", async () => {
      const spy = jest
        .spyOn(Logger.prototype, "error")
        .mockImplementation(() => undefined);
      await start({ log: true });
      const error = new BadRequestError();
      thrown = () => {
        throw error;
      };
      await call();
      expect(spy).toHaveBeenCalledWith(error);
    });

    it("calls a custom logger with the error and the request", async () => {
      const log = jest.fn();
      await start({ log });
      const error = new BadRequestError();
      thrown = () => {
        throw error;
      };
      await call();
      expect(log).toHaveBeenCalledWith(error, expect.anything());
      expect(log.mock.calls[0][1]).toHaveProperty("url", "/r");
    });
  });
});

describe("KitNestJsExceptionFilter without a server", () => {
  const httpHost = (headersSent: boolean) => {
    const adapter = {
      isHeadersSent: jest.fn(() => headersSent),
      end: jest.fn(),
      reply: jest.fn(),
      setHeader: jest.fn(),
    };
    const host = {
      getType: () => "http",
      switchToHttp: () => ({ getRequest: () => ({}), getResponse: () => ({}) }),
      getArgByIndex: () => ({}),
    };
    return { adapter, host };
  };

  it("rethrows outside HTTP contexts", () => {
    const filter = new KitNestJsExceptionFilter();
    const error = new BadRequestError();
    expect(() =>
      filter.catch(error, { getType: () => "rpc" } as never),
    ).toThrow(error);
  });

  it("hands the error to Nest once headers are sent", () => {
    const { adapter, host } = httpHost(true);
    const filter = new KitNestJsExceptionFilter(
      { handleUnknownErrors: true },
      adapter as never,
    );
    filter.catch(new BadRequestError(), host as never);
    expect(adapter.reply).not.toHaveBeenCalled();
    expect(adapter.end).toHaveBeenCalled();
  });

  it("answers on NestJS 8 adapters, which have no isHeadersSent", () => {
    const { adapter, host } = httpHost(false);
    const nest8 = { reply: adapter.reply, setHeader: adapter.setHeader };
    new KitNestJsExceptionFilter(undefined, nest8 as never).catch(
      new BadRequestError("Invalid"),
      host as never,
    );
    expect(adapter.reply).toHaveBeenCalledWith(
      expect.anything(),
      JSON.stringify({ statusCode: 400, message: "Invalid" }),
      400,
    );
  });

  it("treats an HttpException with an odd status as 500", () => {
    const { adapter, host } = httpHost(false);
    new KitNestJsExceptionFilter(
      { handleUnknownErrors: true },
      adapter as never,
    ).catch(new HttpException("x", 302), host as never);
    expect(adapter.reply).toHaveBeenCalledWith(
      expect.anything(),
      JSON.stringify({ statusCode: 500, message: "Internal Server Error" }),
      500,
    );
  });

  it("names unregistered codes by class and empty messages by phrase", () => {
    const { adapter, host } = httpHost(false);
    const filter = new KitNestJsExceptionFilter(
      { handleUnknownErrors: true },
      adapter as never,
    );
    filter.catch(new HttpException("x", 599), host as never);
    filter.catch(new HttpException("", 499), host as never);
    filter.catch(new HttpException({ other: 1 }, 404), host as never);
    expect(adapter.reply.mock.calls.map((c) => c[1])).toEqual([
      JSON.stringify({ statusCode: 599, message: "Server Error" }),
      JSON.stringify({ statusCode: 499, message: "Client Error" }),
      JSON.stringify({ statusCode: 404, message: "Not Found" }),
    ]);
  });
});

describe("isHeadersSent", () => {
  const nest8 = {} as never;

  it("uses the adapter's own check when it has one", () => {
    const adapter = { isHeadersSent: jest.fn(() => true) } as never;
    expect(isHeadersSent(adapter, {})).toBe(true);
  });

  it.each([
    ["an Express response that started", { headersSent: true }, true],
    ["a Fastify reply that was sent", { sent: true }, true],
    ["a response that hasn't started", { headersSent: false }, false],
    ["no response", undefined, false],
  ])("checks %s itself on NestJS 8", (_name, response, expected) => {
    expect(isHeadersSent(nest8, response)).toBe(expected);
  });
});
