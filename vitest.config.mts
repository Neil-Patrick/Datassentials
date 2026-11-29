import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Mirrors the "@/*" path in tsconfig.json.
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    // The analysis engine is pure TypeScript, so unit tests run in Node.
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
