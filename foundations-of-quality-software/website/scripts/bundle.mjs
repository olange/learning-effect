// Packs workshop/ into public/downloads/foundations-of-quality-software.zip, so attendees can
// download the materials from the site. Runs when Astro starts or builds (see
// snippets-integration.mjs), and on its own with `pnpm --filter website bundle`.
//
// The zip holds everything needed to run every exercise, every trial and this site after
// `pnpm install`. It leaves out installed packages, build output and scratch files (EXCLUDED
// below). It is reproducible: entries are sorted, every timestamp is the same, and file modes
// are fixed, so the same files always give the same bytes.
//
// It also writes src/generated/download.json (file name, size, file count), which the site's
// header reads to show the download size.

import { createHash } from "node:crypto"
import { existsSync } from "node:fs"
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises"
import { dirname, join, relative, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { zipSync } from "fflate"

const website = fileURLToPath(new URL("..", import.meta.url))
const workshop = join(website, "..")

export const ZIP_NAME = "foundations-of-quality-software.zip"
export const TOP = "foundations-of-quality-software"
const zipFile = join(website, "public", "downloads", ZIP_NAME)
const infoFile = join(website, "src", "generated", "download.json")

// Bump when the zip layout changes, so an unchanged tree is still repacked.
const FORMAT = 1

/** Directory names left out wherever they appear. */
const EXCLUDED_NAMES = new Set(["node_modules", ".git", ".stryker-tmp", ".astro", ".vite", ".turbo", ".cache", "coverage"])
/** Name prefixes left out wherever they appear: scratch copies made by the checks and the snippet script. */
const EXCLUDED_PREFIXES = [".check-", ".lint-", ".emit-"]
/** Files left out wherever they appear. */
const EXCLUDED_FILES = new Set([".DS_Store", "Thumbs.db", "report.json", ".env"])
const EXCLUDED_SUFFIXES = [".log", ".zip", ".tgz"]
/** Paths relative to workshop/, left out entirely: build output, generated files and the zip itself. */
const EXCLUDED_PATHS = new Set([
  "website/dist",
  "website/src/generated",
  "website/public/downloads",
  "04-mutation-testing/reports",
])

function excluded(rel, name, isDir) {
  if (EXCLUDED_PATHS.has(rel)) return true
  if (EXCLUDED_PREFIXES.some((p) => name.startsWith(p))) return true
  if (isDir) return EXCLUDED_NAMES.has(name)
  return EXCLUDED_FILES.has(name) || EXCLUDED_SUFFIXES.some((s) => name.endsWith(s))
}

async function walk(dir, out = []) {
  const entries = (await readdir(dir, { withFileTypes: true })).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  for (const entry of entries) {
    const path = join(dir, entry.name)
    const rel = relative(workshop, path).split(sep).join("/")
    if (entry.isSymbolicLink()) continue
    if (excluded(rel, entry.name, entry.isDirectory())) continue
    if (entry.isDirectory()) await walk(path, out)
    else if (entry.isFile()) out.push(rel)
  }
  return out
}

/** Midnight on 2026-01-01 in local time, so the DOS timestamps fflate writes are the same in every time zone. */
const MTIME = new Date(2026, 0, 1, 0, 0, 0)

export async function bundle({ quiet = false } = {}) {
  const started = Date.now()
  const files = await walk(workshop)
  const hash = createHash("sha256").update(`${FORMAT}\n`)
  const contents = new Map()
  for (const rel of files) {
    const data = await readFile(join(workshop, rel))
    const mode = (await stat(join(workshop, rel))).mode & 0o111 ? 0o755 : 0o644
    contents.set(rel, { data, mode })
    hash.update(`${rel}\0${mode}\0`).update(data)
  }
  const digest = hash.digest("hex").slice(0, 16)

  const previous = existsSync(infoFile) ? JSON.parse(await readFile(infoFile, "utf8")) : undefined
  if (previous?.hash === digest && existsSync(zipFile)) {
    if (!quiet) console.log(`bundle: ${ZIP_NAME} is current (${files.length} files)`)
    return previous
  }

  const tree = {}
  for (const [rel, { data, mode }] of contents) {
    // os 3 is Unix; the high 16 bits of attrs are the file mode.
    tree[`${TOP}/${rel}`] = [new Uint8Array(data.buffer, data.byteOffset, data.byteLength), { level: 9, mtime: MTIME, os: 3, attrs: ((0o100000 | mode) << 16) >>> 0 }]
  }
  const zipped = zipSync(tree)
  await mkdir(dirname(zipFile), { recursive: true })
  await rm(zipFile, { force: true })
  await writeFile(zipFile, zipped)
  const info = { file: ZIP_NAME, path: `downloads/${ZIP_NAME}`, bytes: zipped.byteLength, files: files.length, hash: digest }
  await mkdir(dirname(infoFile), { recursive: true })
  await writeFile(infoFile, `${JSON.stringify(info, null, 1)}\n`)
  if (!quiet) console.log(`bundle: ${ZIP_NAME}, ${files.length} files, ${(zipped.byteLength / 1e6).toFixed(1)} MB, in ${((Date.now() - started) / 1000).toFixed(1)} s`)
  return info
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  bundle().catch((error) => {
    console.error(error.message ?? error)
    process.exitCode = 1
  })
}
