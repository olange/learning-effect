// Fails the check when an attribute in the built site was cut short by an unescaped double quote.
// In an .astro file, `question="... "a title" ..."` ends the attribute at the inner quote; the
// rest of the words become empty attributes such as `graders,=""`, and the build still passes.
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

const root = new URL("../dist/", import.meta.url).pathname
const known = new Set(["hidden", "disabled", "checked", "selected", "open", "async", "defer", "readonly", "required", "multiple", "novalidate", "autofocus", "inert"])
const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name)
  return statSync(path).isDirectory() ? walk(path) : path.endsWith(".html") ? [path] : []
})

const problems = []
for (const file of walk(root)) {
  const html = readFileSync(file, "utf8")
  for (const tag of html.match(/<[a-zA-Z][^<>]*>/g) ?? []) {
    for (const [, name] of tag.matchAll(/\s([^\s=>"'/]+)=""/g)) {
      if (known.has(name) || name.startsWith("data-") || name.startsWith("aria-")) continue
      if (/[^a-z-]/.test(name) || name.length > 20) problems.push(`${file.slice(root.length)}: "${name}" in ${tag.slice(0, 100)}`)
    }
  }
}

if (problems.length > 0) {
  console.error(`attributes: ${problems.length} cut short by a straight double quote inside an attribute value.`)
  console.error("Use curly quotes, or pass the text as an expression: question={`...`}.")
  for (const problem of problems) console.error(`  ${problem}`)
  process.exit(1)
}
console.log("attributes: none cut short")
