// pnpm trial <name>                  a copy of the polling server with this trial's bugs
// pnpm trial <name> --check          the technique, run on the same bugs, timed
// pnpm trial evals ...               see trials/README.md
import { execFileSync, spawnSync } from "node:child_process"
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const here = import.meta.dirname
const host = join(here, "host")

/** Each trial: the patch that plants its bugs, the product notes for the reader, and the technique. */
const trials = {
  types: {
    notes: "three-tickets.md",
    javascript: true,
    check: { label: "tsc", run: ["pnpm", "exec", "tsc", "--noEmit", "-p", "."] }
  },
  errors: {
    notes: "three-tickets.md",
    check: { label: "tsc", run: ["pnpm", "exec", "tsc", "--noEmit", "-p", "."] }
  },
  lint: {
    notes: "move-and-cache.md",
    check: {
      label: "the strict type-aware lint",
      run: ["pnpm", "exec", "effect-tsgo", "oxlint", "--type-aware", "--disable-nested-config", "--no-error-on-unmatched-pattern"]
    }
  },
  properties: {
    notes: "three-tickets.md",
    hidden: ["Properties.test.ts"],
    check: { label: "the properties and the example tests", run: ["pnpm", "exec", "vitest", "run"] }
  },
  testing: {
    notes: "no-notes.md",
    check: { label: "the test suite", run: ["pnpm", "exec", "vitest", "run"] }
  }
}

const [name, flag] = process.argv.slice(2)
const trial = trials[name]
if (trial === undefined) {
  if (name === "evals") {
    await import("./evals/run.mjs")
    process.exit(0)
  }
  console.log(`pnpm trial <${[...Object.keys(trials), "evals"].join("|")}> [--check]`)
  process.exit(1)
}

const git = (cwd, ...args) => execFileSync("git", args, { cwd, stdio: "pipe" })

function copyHost(to, withModules) {
  rmSync(to, { recursive: true, force: true })
  execFileSync("rsync", ["-a", ...(withModules ? [] : ["--exclude", "node_modules"]), `${host}/`, `${to}/`])
  for (const part of ["apps/workshop/src", "packages/domain/src", "packages/domain/package.json"]) {
    rmSync(join(to, part), { recursive: true, force: true })
    cpSync(join(here, "trees", name, part), join(to, part), { recursive: true })
  }
  // A tree whose ticket added a telemetry name carries the test that pins the names, updated to match.
  const tests = join(here, "trees", name, "apps/workshop/test")
  if (existsSync(tests)) cpSync(tests, join(to, "apps/workshop/test"), { recursive: true })
}

const walk = (root) =>
  readdirSync(root).flatMap((n) => (statSync(join(root, n)).isDirectory() ? walk(join(root, n)) : [join(root, n)]))

function installHost() {
  if (existsSync(join(host, "node_modules"))) return
  console.log("Installing the server's dependencies once…")
  execFileSync("pnpm", ["install", "--frozen-lockfile", "--prefer-offline"], { cwd: host, stdio: "inherit" })
}

/**
 * Strip the types with the server's own TypeScript 7: each file on its own, nothing type-checked, comments kept.
 * It runs outside the copy, because a tsconfig.json next to it would be read instead of these options.
 */
function stripTypes(root, files) {
  const tsc = join(host, "node_modules", ".bin", "tsc")
  const options = ["--noCheck", "--isolatedModules", "--noResolve", "--skipLibCheck", "--target", "es2024", "--module", "esnext",
    "--moduleResolution", "bundler", "--allowImportingTsExtensions", "--rewriteRelativeImportExtensions",
    "--verbatimModuleSyntax", "false", "--removeComments", "false", "--rootDir", root, "--outDir", root]
  const result = spawnSync(tsc, [...options, ...files], { cwd: tmpdir(), encoding: "utf8" })
  if (result.status !== 0) throw new Error(`tsc could not strip the types:\n${result.stdout}${result.stderr}`)
  for (const file of files) {
    const js = file.replace(/\.ts$/, ".js")
    writeFileSync(js, readFileSync(js, "utf8").replace(/(from\s+"\.{1,2}\/[^"]+)\.ts"/g, '$1.js"').replace(/^export \{\};\n/m, ""))
    rmSync(file)
  }
}

/** The same code as JavaScript, the way a codebase without types would carry it. */
function toJavaScript(dir) {
  installHost()
  const parts = ["apps/workshop/src", "packages/domain/src"]
  stripTypes(dir, parts.flatMap((part) => walk(join(dir, part)).filter((f) => f.endsWith(".ts"))))
  rmSync(join(dir, "tsconfig.json"), { force: true })
  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"))
  delete pkg.scripts.typecheck
  const readme = join(dir, "README.md")
  writeFileSync(readme, readFileSync(readme, "utf8").split("\n").filter((line) => !line.includes("pnpm typecheck")).join("\n"))
  delete pkg.devDependencies.typescript
  writeFileSync(join(dir, "package.json"), JSON.stringify(pkg, null, 2) + "\n")
  const domain = join(dir, "packages/domain/package.json")
  writeFileSync(domain, readFileSync(domain, "utf8").replaceAll(".ts", ".js"))
}

function readerCopy() {
  const dir = join(tmpdir(), `quality-trial-${name}`)
  copyHost(dir, false)
  rmSync(join(dir, "apps/workshop/test"), { recursive: true, force: true })
  rmSync(join(dir, "vitest.config.ts"), { force: true })
  const readme = join(dir, "README.md")
  writeFileSync(
    readme,
    readFileSync(readme, "utf8")
      .split("\n")
      .filter((line) => !line.includes("apps/workshop/test/") && !line.includes("pnpm test"))
      .join("\n")
  )
  if (trial.javascript) toJavaScript(dir)
  git(dir, "init", "-q")
  git(dir, "add", "-A")
  git(dir, "-c", "user.name=dev", "-c", "user.email=dev@example.com", "commit", "-qm", "Polling server")
  console.log(`A copy of the server with this trial's bugs is in ${dir}.`)
  console.log(`What it is meant to do: its README.md, and the product notes in ${join(here, "notes", trial.notes)}.`)
}

function check() {
  installHost()
  const dir = join(tmpdir(), `quality-trial-${name}-check`)
  copyHost(dir, true)
  for (const file of trial.hidden ?? []) cpSync(join(here, "hidden", file), join(dir, "apps/workshop/test", file))
  const started = performance.now()
  const result = spawnSync(trial.check.run[0], trial.check.run.slice(1), { cwd: dir, encoding: "utf8" })
  const seconds = ((performance.now() - started) / 1000).toFixed(1)
  const output = `${result.stdout}${result.stderr}`
  const lines = output.split("\n")
  const findings =
    trial.check.run.includes("vitest")
      ? lines.filter((l) => /^\s*FAIL\s/.test(l))
      : lines.filter((l) => /error|✗|×|warning/i.test(l) && !/^\s*$/.test(l))
  if (trial.hidden !== undefined && findings.length > 0) {
    const hidden = (line) => trial.hidden.some((file) => line.includes(file))
    console.log(`What the properties report:\n${findings.filter(hidden).join("\n") || "  nothing"}`)
    console.log(`\nWhat the example tests report:\n${findings.filter((line) => !hidden(line)).join("\n") || "  nothing"}`)
  } else console.log(findings.join("\n") || output)
  console.log(`\n${trial.check.label}: exit ${result.status}, ${seconds} s, no model tokens.`)
}

if (flag === "--check") check()
else readerCopy()
