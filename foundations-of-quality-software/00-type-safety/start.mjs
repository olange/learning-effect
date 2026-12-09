import { existsSync } from "node:fs"

const typescript = new URL("./src/main.ts", import.meta.url)
await import(existsSync(typescript) ? typescript.href : new URL("./src/main.js", import.meta.url).href)
