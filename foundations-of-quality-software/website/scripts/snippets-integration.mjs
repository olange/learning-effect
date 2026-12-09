// Keeps src/generated/snippets.json current: once when Astro starts or builds, and again in dev
// whenever a file under src/snippets changes. The page then reloads with the new diagnostics.
// Also packs workshop/ into the download zip (scripts/bundle.mjs) when Astro starts or builds.
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { bundle } from "./bundle.mjs"
import { generate } from "./diagnostics.mjs"

const snippets = fileURLToPath(new URL("../src/snippets", import.meta.url))

export default function snippetsIntegration() {
  return {
    name: "workshop-snippets",
    hooks: {
      "astro:config:setup": async ({ logger }) => {
        const { tool, snippets: all } = await generate({ quiet: true })
        logger.info(`${Object.keys(all).length} snippets checked with ${tool}`)
        const zip = await bundle({ quiet: true })
        logger.info(`${zip.file}: ${zip.files} files, ${(zip.bytes / 1e6).toFixed(1)} MB`)
      },
      "astro:server:setup": ({ server, logger }) => {
        server.watcher.add(snippets)
        let running = Promise.resolve()
        const regenerate = (file) => {
          if (!file.startsWith(snippets)) return
          running = running.then(() => generate({ quiet: true }))
            .then(() => logger.info(`snippets: ${file.slice(join(snippets, "..").length + 1)} rechecked`))
            .catch((error) => logger.error(String(error.message ?? error)))
        }
        server.watcher.on("change", regenerate)
        server.watcher.on("add", regenerate)
        server.watcher.on("unlink", regenerate)
      },
    },
  }
}
