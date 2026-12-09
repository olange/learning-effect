import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

export default defineConfig({
  root: fileURLToPath(new URL("..", import.meta.url)),
  test: {
    include: ["eval/**/*.eval.ts"],
    reporters: ["verbose"],
    testTimeout: 30_000
  }
})
