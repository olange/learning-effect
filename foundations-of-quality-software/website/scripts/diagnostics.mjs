// Captures the real output of the TypeScript 7 compiler, the type-aware linter and Node for every
// teaching snippet in src/snippets, and writes it to src/generated/snippets.json.
//
// Snippets are real .ts files. A few comment lines at the top of a file say how to check it:
//
//   // @variant off: --strict false             tsc flags for a variant named "off"
//   // @variant on: lint typescript/no-explicit-any
//   // @variant on: lint typescript/consistent-type-assertions={"assertionStyle":"never"}
//   // @expect off 0                            fail the build unless "off" has exactly 0 diagnostics
//   // @run                                     run the file with Node and keep what it prints
//   // @emit                                    keep the JavaScript tsc emits for it
//
// With no @variant line, a file has one variant, "default", with the base flags only.
// In the body, a trailing "// @mark" numbers that line, and "// #region name" … "// #endregion"
// names a range of lines. All of these comments are removed from the code the site shows.
//
// Results are cached by content, so only changed snippets are checked again.

import { execFile } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync } from "node:fs"
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises"
import { availableParallelism } from "node:os"
import { basename, dirname, join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"

const run = promisify(execFile)
const root = fileURLToPath(new URL("..", import.meta.url))
const snippetsDir = join(root, "src", "snippets")
const outFile = join(root, "src", "generated", "snippets.json")
const bin = (name) => join(root, "node_modules", ".bin", name)

// Bump when the output format or the way snippets are checked changes, to drop the cache.
const FORMAT = 3

export const BASE_FLAGS = [
  "--noEmit",
  "--target", "es2024",
  "--module", "preserve",
  "--lib", "es2024",
  "--types", "node",
  "--moduleDetection", "force",
  "--skipLibCheck",
  "--ignoreConfig",
]

const ansi = /\x1b\[[0-9;]*m/g

async function exec(command, args, options) {
  try {
    const { stdout, stderr } = await run(command, args, { maxBuffer: 16 * 1024 * 1024, ...options })
    return { stdout, stderr, code: 0 }
  } catch (error) {
    if (typeof error.code !== "number") throw error
    return { stdout: error.stdout ?? "", stderr: error.stderr ?? "", code: error.code }
  }
}

/** Split a snippet into its header, the lines the site shows, marks and regions. */
export function parse(source, file) {
  const header = { variants: [], expect: [], run: false, emit: false }
  const shown = []
  const marks = []
  const regions = {}
  const open = []
  let inHeader = true
  const lines = source.replace(/\r\n/g, "\n").split("\n")
  lines.forEach((raw, index) => {
    const original = index + 1
    if (inHeader) {
      const directive = raw.match(/^\/\/ @(\w+)\b\s*(.*)$/)
      if (directive) {
        const [, name, rest] = directive
        if (name === "variant") {
          const parts = rest.match(/^([\w-]+):\s*(.*)$/)
          if (!parts) throw new Error(`${file}:${original}: write "// @variant name: flags"`)
          header.variants.push(parseVariant(parts[1], parts[2], `${file}:${original}`))
        } else if (name === "expect") {
          const parts = rest.match(/^([\w-]+)\s+(\d+)$/)
          if (!parts) throw new Error(`${file}:${original}: write "// @expect variant count"`)
          header.expect.push({ variant: parts[1], count: Number(parts[2]) })
        } else if (name === "run") header.run = true
        else if (name === "emit") header.emit = true
        else throw new Error(`${file}:${original}: unknown directive @${name}`)
        return
      }
      if (raw.trim() === "") return
      inHeader = false
    }
    const regionStart = raw.match(/^\s*\/\/ #region (\S+)\s*$/)
    if (regionStart) {
      open.push({ name: regionStart[1], start: shown.length + 1 })
      return
    }
    if (/^\s*\/\/ #endregion\b/.test(raw)) {
      const region = open.pop()
      if (!region) throw new Error(`${file}:${original}: #endregion without #region`)
      regions[region.name] = { start: region.start, end: shown.length }
      return
    }
    let text = raw
    const mark = raw.match(/\s*\/\/ @mark\s*$/)
    if (mark) {
      text = raw.slice(0, mark.index)
      marks.push({ line: shown.length + 1, n: marks.length + 1 })
    }
    shown.push({ text, original })
  })
  if (open.length > 0) throw new Error(`${file}: #region ${open[0].name} is never closed`)
  while (shown.length > 0 && shown.at(-1).text.trim() === "") shown.pop()
  if (header.variants.length === 0) header.variants.push({ name: "default", flags: [], lint: {} })
  const toShown = new Map(shown.map((line, index) => [line.original, index + 1]))
  return { header, code: shown.map((line) => line.text).join("\n"), marks, regions, toShown }
}

function parseVariant(name, rest, where) {
  const flags = []
  const lint = {}
  const tokens = rest.trim() === "" ? [] : rest.trim().split(/\s+/)
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]
    if (token === "lint") {
      const rule = tokens[++index]
      if (!rule) throw new Error(`${where}: "lint" needs a rule name`)
      const eq = rule.indexOf("=")
      lint[eq === -1 ? rule : rule.slice(0, eq)] = eq === -1 ? "error" : ["error", JSON.parse(rule.slice(eq + 1))]
    } else flags.push(token)
  }
  return { name, flags, lint }
}

/** Read tsc's --pretty output, which is the only form that carries the underlined range. */
export function parsePretty(output) {
  const lines = output.replace(ansi, "").split("\n")
  const found = []
  for (let index = 0; index < lines.length; index++) {
    const head = lines[index].match(/^(.+?):(\d+):(\d+) - error (TS\d+): (.*)$/)
    if (!head) continue
    const diagnostic = { line: Number(head[2]), col: Number(head[3]), code: head[4], message: head[5] }
    let cursor = index + 1
    while (cursor < lines.length && lines[cursor].startsWith("  ") && lines[cursor].trim() !== "") {
      diagnostic.message += `\n${lines[cursor].slice(2).trimEnd()}`
      cursor++
    }
    // The excerpt: "12 code" lines, each followed by a line of ~ under the range.
    let end = { line: diagnostic.line, col: diagnostic.col + 1 }
    let first = true
    while (cursor < lines.length && !/^(.+?):(\d+):(\d+) - error/.test(lines[cursor])) {
      const code = lines[cursor].match(/^(\d+) (.*)$/)
      const squiggle = lines[cursor + 1] ?? ""
      if (code && squiggle.includes("~")) {
        const gutter = code[1].length + 1
        const start = squiggle.indexOf("~")
        const length = squiggle.slice(start).match(/^~+/)[0].length
        const line = Number(code[1])
        if (first && line === diagnostic.line) diagnostic.col = start - gutter + 1
        end = { line, col: start - gutter + 1 + length }
        first = false
        cursor += 2
        continue
      }
      if (/^\s*$/.test(lines[cursor]) && !first) break
      cursor++
    }
    diagnostic.endLine = end.line
    diagnostic.endCol = end.col
    found.push(diagnostic)
    index = cursor - 1
  }
  return found
}

async function tsc(file, flags) {
  const { stdout } = await exec(bin("tsc"), [...BASE_FLAGS, "--pretty", "true", ...flags, basename(file)], {
    cwd: dirname(file),
    env: { ...process.env, FORCE_COLOR: "0" },
  })
  const found = parsePretty(stdout)
  const errors = stdout.replace(ansi, "").split("\n").filter((line) => /error TS\d+:/.test(line)).length
  if (errors !== found.length) throw new Error(`${basename(file)}: could not read tsc's output:\n${stdout.replace(ansi, "")}`)
  return found.map((d) => ({ ...d, source: "tsc" }))
}

async function lint(file, source, rules) {
  const names = Object.keys(rules)
  if (names.length === 0) return []
  const scratch = await mkdtemp(join(root, ".lint-"))
  try {
    const name = basename(file)
    await writeFile(join(scratch, name), source)
    await writeFile(join(scratch, "tsconfig.json"), JSON.stringify({
      compilerOptions: {
        target: "es2024", module: "preserve", lib: ["es2024"], types: ["node"],
        moduleDetection: "force", skipLibCheck: true, noEmit: true, strict: true,
      },
      files: [name],
    }))
    const plugins = [...new Set(names.map((rule) => rule.split("/")[0]))]
    await writeFile(join(scratch, "lint.json"), JSON.stringify({
      plugins,
      categories: { correctness: "off", suspicious: "off", pedantic: "off", perf: "off", style: "off", restriction: "off", nursery: "off" },
      rules,
    }))
    const { stdout } = await exec(bin("effect-tsgo"), ["oxlint", "--type-aware", "--disable-nested-config", "-c", "lint.json", "-f", "json", name], { cwd: scratch })
    const report = JSON.parse(stdout.slice(stdout.indexOf("{")))
    const bytes = Buffer.from(source)
    const position = (offset) => {
      const before = bytes.subarray(0, offset).toString()
      const line = before.split("\n").length
      return { line, col: before.length - before.lastIndexOf("\n") }
    }
    return report.diagnostics.map((d) => {
      const span = d.labels[0].span
      const start = position(span.offset)
      const end = position(span.offset + span.length)
      const message = [d.message, d.help].filter(Boolean).join("\n")
      return { line: start.line, col: start.col, endLine: end.line, endCol: end.col, code: d.code.replace(/^[\w-]+\((.*)\)$/, "$1"), message, source: "lint" }
    })
  } finally {
    await rm(scratch, { recursive: true, force: true })
  }
}

async function runNode(file) {
  const { stdout, stderr, code } = await exec(process.execPath, ["--no-warnings", basename(file)], { cwd: dirname(file), timeout: 10_000 })
  const clean = (text) => text.replaceAll(dirname(file), ".").replace(/\n+$/, "")
  const err = clean(stderr)
  const error = err.split("\n").find((line) => /^\w*(Error|Exception)\b/.test(line)) ?? null
  return { stdout: clean(stdout), stderr: err, exitCode: code, error }
}

async function emit(file) {
  const out = await mkdtemp(join(root, ".emit-"))
  try {
    await exec(bin("tsc"), ["--ignoreConfig", "--noCheck", "--target", "es2024", "--module", "preserve", "--moduleDetection", "force", "--removeComments", "false", "--outDir", out, basename(file)], { cwd: dirname(file) })
    return (await readFile(join(out, basename(file).replace(/\.tsx?$/, ".js")), "utf8")).replace(/\n+$/, "")
  } finally {
    await rm(out, { recursive: true, force: true })
  }
}

async function check(file, source, previous) {
  const key = relative(snippetsDir, file).replace(/\\/g, "/").replace(/\.tsx?$/, "")
  const hash = createHash("sha256").update(`${FORMAT}\n${toolVersion}\n${source}`).digest("hex").slice(0, 16)
  if (previous?.[key]?.hash === hash) return [key, previous[key]]
  const parsed = parse(source, key)
  const variants = {}
  for (const variant of parsed.header.variants) {
    const raw = [...(await tsc(file, variant.flags)), ...(await lint(file, source, variant.lint))]
    const diagnostics = raw.map((d) => {
      const line = parsed.toShown.get(d.line)
      const endLine = parsed.toShown.get(d.endLine) ?? line
      if (line === undefined) throw new Error(`${key}: a diagnostic falls on a hidden line ${d.line}: ${d.message}`)
      return { ...d, line, endLine }
    }).sort((a, b) => a.line - b.line || a.col - b.col)
    const lintRules = Object.keys(variant.lint)
    variants[variant.name] = { flags: [...variant.flags, ...lintRules.map((rule) => `lint ${rule}`)].join(" "), diagnostics }
  }
  for (const { variant, count } of parsed.header.expect) {
    const got = variants[variant]?.diagnostics.length
    if (got !== count) {
      const detail = (variants[variant]?.diagnostics ?? []).map((d) => `  ${d.line}:${d.col} ${d.code} ${d.message.split("\n")[0]}`).join("\n")
      throw new Error(`${key}: expected ${count} diagnostics in variant "${variant}", got ${got ?? "no such variant"}\n${detail}`)
    }
  }
  const entry = { hash, code: parsed.code, lang: file.endsWith(".tsx") ? "tsx" : "ts", marks: parsed.marks, regions: parsed.regions, variants }
  if (parsed.header.run) entry.run = await runNode(file)
  if (parsed.header.emit) entry.emit = await emit(file)
  return [key, entry]
}

async function listSnippets(dir) {
  if (!existsSync(dir)) return []
  const entries = await readdir(dir, { withFileTypes: true })
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return listSnippets(path)
    return /\.tsx?$/.test(entry.name) && !entry.name.endsWith(".d.ts") ? [path] : []
  }))
  return nested.flat().sort()
}

let toolVersion = ""

export async function generate({ quiet = false } = {}) {
  const started = Date.now()
  toolVersion = (await exec(bin("tsc"), ["-v"])).stdout.trim()
  const previous = existsSync(outFile) ? JSON.parse(await readFile(outFile, "utf8")).snippets : undefined
  const files = await listSnippets(snippetsDir)
  const results = []
  const queue = [...files]
  const workers = Array.from({ length: Math.max(2, Math.floor(availableParallelism() / 2)) }, async () => {
    while (queue.length > 0) {
      const file = queue.shift()
      results.push(await check(file, await readFile(file, "utf8"), previous))
    }
  })
  await Promise.all(workers)
  results.sort(([a], [b]) => a.localeCompare(b))
  const output = { tool: toolVersion, snippets: Object.fromEntries(results) }
  const text = `${JSON.stringify(output, null, 1)}\n`
  const current = existsSync(outFile) ? await readFile(outFile, "utf8") : ""
  if (text !== current) {
    await mkdir(dirname(outFile), { recursive: true })
    await writeFile(outFile, text)
  }
  if (!quiet) console.log(`snippets: ${files.length} checked with ${toolVersion} in ${((Date.now() - started) / 1000).toFixed(1)} s`)
  return output
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  generate().catch((error) => {
    console.error(error.message ?? error)
    process.exitCode = 1
  })
}
