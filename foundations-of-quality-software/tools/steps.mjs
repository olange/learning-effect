import { spawn, spawnSync } from "node:child_process"
import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { availableParallelism } from "node:os"
import { delimiter, join } from "node:path"
import { fileURLToPath } from "node:url"

const workshop = fileURLToPath(new URL("..", import.meta.url))

/** Run one command. Never throws. A nested `node --test` must not inherit the parent's runner. */
export function run(command, args, cwd, { env, timeout = 120_000 } = {}) {
  const clean = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("NODE_TEST") && key !== "NODE_CHANNEL_FD")
  )
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    timeout,
    env: {
      ...clean,
      ...env,
      NO_COLOR: "1",
      PATH: `${join(workshop, "node_modules", ".bin")}${delimiter}${process.env.PATH}`
    }
  })
  if (result.error) return { ok: false, output: String(result.error) }
  return { ok: result.status === 0, output: `${result.stdout}${result.stderr}`.trim() }
}

export function types(cwd, project = "tsconfig.json") {
  const result = run("tsc", ["-p", project, "--pretty", "false"], cwd)
  if (!result.ok) throw new Error(result.output)
}

export function lint(cwd, paths = ["src"]) {
  const present = paths.filter((path) => existsSync(join(cwd, path)))
  const config = join(workshop, ".oxlintrc.json")
  const result = run("effect-tsgo", ["oxlint", "--type-aware", "--disable-nested-config", "-c", config, ...present], cwd)
  if (!result.ok) throw new Error(result.output)
}

export function tests(cwd, files, options) {
  const result = run("node", ["--test", "--test-reporter=spec", ...files], cwd, options)
  if (!result.ok) throw new Error(result.output)
  return result.output.split("\n").filter((line) => line.startsWith("⏱")).join("\n")
}

/** The example tests a project already has, whatever they are called. */
export function examples(cwd) {
  tests(cwd, ["--test-timeout=10000", "test/examples.test.ts"])
}

export function ensure(condition, message) {
  if (!condition) throw new Error(message)
}

/**
 * A test that has never failed proves nothing. Run it against the participant's code after `sabotage`
 * has changed a copy of `src/`, and require that it goes red.
 */
/**
 * Passes when `test` passes on your code and fails once `sabotage` has broken a copy of it.
 * A property draws random inputs, so one run can miss a break by chance. `attempts` reruns the
 * test on the broken copy until it fails, up to that many times, and passes the step on the first failure.
 */
export function failsWhen(cwd, test, what, sabotage, { attempts = 1 } = {}) {
  ensure(existsSync(join(cwd, test)), `there is no ${test} yet`)
  const scratch = mkdtempSync(join(cwd, ".check-"))
  try {
    for (const name of ["src", "test"]) cpSync(join(cwd, name), join(scratch, name), { recursive: true })
    // A test that is red on your own code is red everywhere, and that says nothing about this case.
    ensure(run("node", ["--test", "--test-timeout=10000", test], scratch).ok, `${test} does not pass on your own code yet, so this cannot be judged`)
    sabotage(join(scratch, "src"))
    let result
    for (let attempt = 1; attempt <= attempts; attempt++) {
      result = run("node", ["--test", "--test-timeout=10000", test], scratch)
      if (!result.ok) break
    }
    ensure(
      !result.ok,
      attempts === 1
        ? `${test} still passes when ${what}`
        : `${test} still passes when ${what}, in each of ${attempts} runs. If it states the rule, it is not drawing inputs that reach this case often enough.`
    )
    ensure(
      !/ERR_MODULE_NOT_FOUND|does not provide an export named|ERR_INVALID_TYPESCRIPT_SYNTAX/.test(result.output),
      `${test} fails when ${what}, but only because it could not be loaded:\n${result.output}`
    )
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}
export function failsOnOriginal(cwd, test, file, options) {
  failsWhen(cwd, test, `src/${file} is the original`, (src) => cpSync(join(cwd, "check", "original", file), join(src, file)), options)
}

// Stack frames bury the line that says what is wrong. Leave them out.
const frame = /^\s+at |^\s*(code|generatedMessage|operator|failureType|exitCode|signal): /

const shorten = (text, limit = 60) => {
  const lines = text
    .split("\n")
    .filter((line) => !frame.test(line) && !/^\s*\{$|^\s*\}$/.test(line))
    .map((line) => (line.length > 300 ? `${line.slice(0, 300)}…` : line))
  return lines.length <= limit ? lines.join("\n") : `${lines.slice(0, limit).join("\n")}\n… ${lines.length - limit} more lines`
}

/** Run every step in order, print each, and leave the process red if one failed. */
export async function check(list) {
  let failed = 0
  let finished = false
  // Code under test can end this process with exit code 0. That is not a pass.
  process.on("exit", () => {
    if (finished) return
    console.log("✖ the check was ended before it finished. The code it was running called process.exit.")
    process.exitCode = 1
  })
  for (const [name, body] of list) {
    try {
      const note = await body()
      console.log(`✔ ${name}${note ? `\n    ${note}` : ""}`)
    } catch (error) {
      failed += 1
      console.log(`✖ ${name}\n${shorten(String(error.message ?? error)).replace(/^/gm, "    ")}\n`)
    }
  }
  finished = true
  console.log(failed === 0 ? "\nDone. The exercise is green." : `\n${failed} of ${list.length} still red.`)
  process.exitCode = failed === 0 ? 0 : 1
}

/**
 * Runs `node --test` on `files` (globs are fine) once per variant, each in its own scratch copy that holds
 * only `src/` and `test/`, with the variant's files (`{ "src/feedback.ts": "the text" }`) written over the copy.
 * Up to `concurrency` copies run at once. Never throws. Resolves to one `{ ok, output, unloadable }` per variant,
 * in order. `unloadable` is true when the tests failed only because they could not be loaded, which says
 * nothing about the code; treat it as the guard in `failsWhen` does.
 */
export async function testsInCopies(cwd, files, variants, { concurrency = Math.min(8, Math.max(2, availableParallelism() - 1)), timeout = 60_000 } = {}) {
  const results = new Array(variants.length)
  let next = 0
  const worker = async () => {
    while (next < variants.length) {
      const index = next++
      const scratch = mkdtempSync(join(cwd, ".check-"))
      try {
        for (const name of ["src", "test"]) {
          if (existsSync(join(cwd, name))) cpSync(join(cwd, name), join(scratch, name), { recursive: true })
        }
        for (const [path, text] of Object.entries(variants[index])) writeFileSync(join(scratch, path), text)
        const result = await runAsync("node", ["--test", "--test-reporter=spec", "--test-timeout=10000", ...files], scratch, timeout)
        results[index] = { ...result, unloadable: !result.ok && /ERR_MODULE_NOT_FOUND|does not provide an export named|ERR_INVALID_TYPESCRIPT_SYNTAX/.test(result.output) }
      } finally {
        rmSync(scratch, { recursive: true, force: true })
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, variants.length) }, worker))
  return results
}

/** `run`, without blocking, so several can go at once. A run that outlives `timeout` is killed and fails. */
function runAsync(command, args, cwd, timeout) {
  const clean = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("NODE_TEST") && key !== "NODE_CHANNEL_FD")
  )
  return new Promise((done) => {
    const child = spawn(command, args, {
      cwd,
      env: { ...clean, NO_COLOR: "1", PATH: `${join(workshop, "node_modules", ".bin")}${delimiter}${process.env.PATH}` },
      timeout,
      killSignal: "SIGKILL"
    })
    let output = ""
    child.stdout.on("data", (chunk) => (output += chunk))
    child.stderr.on("data", (chunk) => (output += chunk))
    child.on("error", (error) => done({ ok: false, output: String(error) }))
    child.on("close", (code, signal) => done({ ok: code === 0, output: signal ? `${output}\nkilled after ${timeout / 1000} s (${signal})`.trim() : output.trim() }))
  })
}
