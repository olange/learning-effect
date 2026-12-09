// @ts-check
import preact from "@astrojs/preact"
import { defineConfig } from "astro/config"
import snippets from "./scripts/snippets-integration.mjs"

// The site may be served from a subpath, such as GitHub Pages at https://<user>.github.io/<repo>/.
// Set SITE_BASE at build time ("/<repo>/"); it defaults to "/". Every internal link goes through
// url() in src/lib/url.ts, which reads it back as import.meta.env.BASE_URL.
const base = process.env.SITE_BASE ? `/${process.env.SITE_BASE.replace(/^\/+|\/+$/g, "")}/`.replace(/^\/\/$/, "/") : "/"

export default defineConfig({
  output: "static",
  base,
  ...(process.env.SITE_URL ? { site: process.env.SITE_URL } : {}),
  trailingSlash: "always",
  devToolbar: { enabled: false },
  server: { port: 4321, host: "127.0.0.1" },
  integrations: [snippets(), preact()],
})
