// Every internal link, asset and download goes through url(), so the site works at the root of a
// domain and under a subpath (SITE_BASE, see astro.config.mjs) alike.
const base = import.meta.env.BASE_URL.endsWith("/") ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`

/** A site path such as "/sources/#x" or "downloads/file.zip", prefixed with the base path. */
export function url(path: string): string {
  return `${base}${path.replace(/^\/+/, "")}`
}
