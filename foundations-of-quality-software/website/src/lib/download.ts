// The workshop download, packed by scripts/bundle.mjs into public/downloads/. Its size and file
// count are read from src/generated/download.json, which the same script writes.
import info from "../generated/download.json"
import { url } from "./url.ts"

export const download = {
  href: url(info.path),
  file: info.file,
  bytes: info.bytes,
  files: info.files,
  /** "1.1 MB" */
  size: info.bytes >= 1e6 ? `${(info.bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(info.bytes / 1e3))} kB`,
} as const
