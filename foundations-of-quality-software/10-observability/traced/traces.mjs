// node traces.mjs            every kind of span, how many, and how many ended in an error
// node traces.mjs <name>     the traces in which that span ended in an error
// node traces.mjs <trace>    one trace, as a tree
import { readFileSync } from "node:fs"

const spans = readFileSync(new URL("./telemetry.jsonl", import.meta.url), "utf8").trim().split("\n").map((line) => JSON.parse(line))
const query = process.argv[2]
const show = ({ trace: _trace, span: _span, parent: _parent, name, error, ...attributes }) =>
  `${name}${error ? ` ERROR ${error}` : ""}  ${Object.entries(attributes).map(([key, value]) => `${key}=${value}`).join(" ")}`
const tree = (trace, parent, depth) => {
  for (const span of spans.filter((span) => span.trace === trace && span.parent === parent).sort((a, b) => a.span - b.span)) {
    console.log("  ".repeat(depth) + show(span))
    tree(trace, span.span, depth + 1)
  }
}

if (query === undefined) {
  for (const name of new Set(spans.map((span) => span.name))) {
    const all = spans.filter((span) => span.name === name)
    console.log(`${name}  ${all.length} spans, ${all.filter((span) => span.error).length} errors`)
  }
} else if (/^t\d+$/.test(query)) {
  tree(query, undefined, 0)
} else {
  for (const span of spans.filter((span) => span.name === query && span.error)) console.log(`${span.trace}  ${show(span)}`)
}
