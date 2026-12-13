import type { Config } from "jest";

const config: Config = {
  // Decorators for the test controllers; native classes, as Nest's are.
  transform: {
    "^.+\\.[tj]s$": [
      "ts-jest",
      {
        tsconfig: {
          target: "es2022",
          experimentalDecorators: true,
          emitDecoratorMetadata: true,
          allowJs: true,
        },
      },
    ],
  },
  // ES-module-only packages the Fastify adapter loads.
  transformIgnorePatterns: [
    "/node_modules/(?!(@fastify/middie/node_modules/)?(path-to-regexp|cookie)/)",
  ],
  testEnvironment: "node",
  roots: ["<rootDir>/test"],
  testMatch: ["<rootDir>/test/**/*.spec.ts"],
  collectCoverage: true,
  coverageDirectory: "coverage",
  moduleFileExtensions: ["ts", "tsx", "js"],
  verbose: true,
  collectCoverageFrom: ["src/**/*.ts"],
};

export default config;
