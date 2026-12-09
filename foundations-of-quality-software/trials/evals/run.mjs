// pnpm trial evals                     two copies of the server, with-eval/ and without-eval/, and the ticket
// pnpm trial evals --grade <folder>    grades a finished copy with tests neither agent saw
import { execFileSync, spawnSync } from "node:child_process"
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

const here = import.meta.dirname
const host = join(here, "..", "host")
const [, , , flag, folder] = process.argv

function ensureInstalled() {
  if (!existsSync(join(host, "node_modules"))) {
    console.log("Installing the server's dependencies once…")
    execFileSync("pnpm", ["install", "--frozen-lockfile", "--prefer-offline"], { cwd: host, stdio: "inherit" })
  }
}

/** This trial runs on the server's suite as it stood when the ticket was written, not the kit's stricter one. */
function useTicketTests(dir) {
  rmSync(join(dir, "apps/workshop/test"), { recursive: true, force: true })
  cpSync(join(here, "tests"), join(dir, "apps/workshop/test"), { recursive: true })
}

function setUp() {
  ensureInstalled()
  const root = join(tmpdir(), "quality-trial-evals")
  rmSync(root, { recursive: true, force: true })
  for (const arm of ["with-eval", "without-eval"]) {
    const dir = join(root, arm)
    execFileSync("rsync", ["-a", `${host}/`, `${dir}/`])
    useTicketTests(dir)
    cpSync(join(here, "TICKET.md"), join(dir, "TICKET.md"))
    if (arm === "with-eval") {
      cpSync(join(here, "eval"), join(dir, "eval"), { recursive: true })
      const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"))
      pkg.scripts.eval = "vitest run --config eval/vitest.config.ts"
      writeFileSync(join(dir, "package.json"), JSON.stringify(pkg, null, 2) + "\n")
      const readme = join(dir, "README.md")
      writeFileSync(
        readme,
        readFileSync(readme, "utf8").replace(
          "- `pnpm lint`:",
          "- `pnpm eval`: grades the current work against the ticket in `TICKET.md`.\n- `pnpm lint`:"
        )
      )
    }
    execFileSync("git", ["init", "-q"], { cwd: dir })
    execFileSync("git", ["add", "-A"], { cwd: dir })
    execFileSync("git", ["-c", "user.name=dev", "-c", "user.email=dev@example.com", "commit", "-qm", "Polling server"], { cwd: dir })
  }
  console.log(readFileSync(join(here, "TICKET.md"), "utf8"))
  console.log(`Two copies are in ${root}: with-eval/ and without-eval/.`)
}

function grade(copy) {
  ensureInstalled()
  const work = mkdtempSync(join(tmpdir(), "quality-grade-"))
  execFileSync("rsync", ["-a", `${host}/`, `${work}/`])
  useTicketTests(work)
  for (const part of ["apps/workshop/src", "packages/domain/src", "packages/domain/package.json"]) {
    rmSync(join(work, part), { recursive: true, force: true })
    cpSync(join(copy, part), join(work, part), { recursive: true })
  }
  for (const file of readdirSync(join(here, "hidden"))) cpSync(join(here, "hidden", file), join(work, "apps/workshop/test", file))
  const out = join(work, "report.json")
  spawnSync("pnpm", ["exec", "vitest", "run", "--reporter=json", `--outputFile=${out}`], { cwd: work, encoding: "utf8" })
  if (!existsSync(out)) {
    console.log(`${copy}: the suite did not run`)
    return
  }
  const report = JSON.parse(readFileSync(out, "utf8"))
  const failed = report.testResults.flatMap((file) =>
    file.assertionResults.filter((t) => t.status !== "passed").map((t) => `${file.name.split("/").at(-1)}: ${t.title}`)
  )
  console.log(`${copy}: ${report.numPassedTests}/${report.numTotalTests} passed, ${failed.length === 0 ? "CLEAN" : `${failed.length} failing`}`)
  for (const f of failed) console.log(`   ✖ ${f}`)
  rmSync(work, { recursive: true, force: true })
}

if (flag === "--grade") {
  if (folder === undefined) {
    console.log("pnpm trial evals --grade <folder>")
    process.exit(1)
  }
  grade(resolve(folder))
} else setUp()
