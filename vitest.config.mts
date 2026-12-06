import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/**/*.test.ts"],
    // Modules that import the db create a lazy client; no connection is made in unit tests.
    env: { DATABASE_URL: "postgres://test:test@127.0.0.1:1/test" },
  },
});
