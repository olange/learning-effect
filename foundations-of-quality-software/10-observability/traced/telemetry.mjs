// Every span of the last production run, one JSON object a line, in telemetry.jsonl.
import { Exit, Tracer } from "effect"
import { appendFileSync, rmSync } from "node:fs"

// The check sends its own runs elsewhere, so the recorded afternoon stays as it was.
const file = process.env.TELEMETRY_FILE ?? new URL("./telemetry.jsonl", import.meta.url)
rmSync(file, { force: true })
let traces = 0
let spans = 0
const ids = new WeakMap()

class Span extends Tracer.NativeSpan {
  constructor(options) {
    super(options)
    const parent = options.parent._tag === "Some" ? ids.get(options.parent.value) : undefined
    ids.set(this, { trace: parent?.trace ?? `t${++traces}`, span: ++spans, parent: parent?.span })
  }
  end(endTime, exit) {
    super.end(endTime, exit)
    const failure = Exit.isFailure(exit) ? String(Exit.findErrorOption(exit).value?._tag ?? "defect") : undefined
    const line = { ...ids.get(this), name: this.name, error: failure, ...Object.fromEntries(this.attributes) }
    appendFileSync(file, `${JSON.stringify(line)}\n`)
  }
}

export const tracer = Tracer.make({ span: (options) => new Span(options) })
