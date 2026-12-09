// Typed access to src/generated/snippets.json, which scripts/diagnostics.mjs writes from the real
// output of tsc 7, the type-aware linter and Node. Never edit diagnostics by hand.
import generated from "../generated/snippets.json"

export interface Diagnostic {
  /** 1-based line and column in the code as shown, after directive comments are removed. */
  readonly line: number
  readonly col: number
  readonly endLine: number
  /** 1-based column just past the underlined range. */
  readonly endCol: number
  /** "TS2322" for the compiler, the rule name ("no-explicit-any") for the linter. */
  readonly code: string
  readonly message: string
  readonly source: "tsc" | "lint"
}

export interface Variant {
  readonly flags: string
  readonly diagnostics: ReadonlyArray<Diagnostic>
}

export interface Run {
  readonly stdout: string
  readonly stderr: string
  readonly exitCode: number
  /** The first line of stderr that names an error, such as "TypeError: …", or null. */
  readonly error: string | null
}

export interface Snippet {
  readonly code: string
  readonly lang: "ts" | "tsx"
  readonly marks: ReadonlyArray<{ readonly line: number; readonly n: number }>
  readonly regions: Readonly<Record<string, { readonly start: number; readonly end: number }>>
  readonly variants: Readonly<Record<string, Variant>>
  readonly run?: Run
  readonly emit?: string
}

const all = (generated as unknown as { tool: string; snippets: Record<string, Snippet> })

/** The compiler version that produced every diagnostic, such as "Version 7.0.2". */
export const toolVersion: string = all.tool

export function snippet(key: string): Snippet {
  const found = all.snippets[key]
  if (!found) throw new Error(`No snippet "${key}". Add src/snippets/${key}.ts.`)
  return found
}

/** The diagnostics of one variant. With no name, the only variant, or "default". */
export function variant(key: string, name?: string): Variant {
  const s = snippet(key)
  const names = Object.keys(s.variants)
  const chosen = name ?? (names.length === 1 ? names[0] : "default")
  const found = chosen === undefined ? undefined : s.variants[chosen]
  if (!found) throw new Error(`Snippet "${key}" has no variant "${String(chosen)}". It has: ${names.join(", ")}`)
  return found
}

/**
 * A slice of a snippet: a named region, or the whole file. Lines, marks and diagnostics are
 * renumbered so line 1 is the first line of the slice.
 */
export interface Slice {
  readonly code: string
  readonly lang: "ts" | "tsx"
  readonly marks: ReadonlyArray<{ readonly line: number; readonly n: number }>
  readonly variants: Readonly<Record<string, Variant>>
  /** The number of the slice's first line in the whole file. */
  readonly firstLine: number
}

export function slice(key: string, region?: string): Slice {
  const s = snippet(key)
  const lines = s.code.split("\n")
  const range = region === undefined ? { start: 1, end: lines.length } : s.regions[region]
  if (!range) throw new Error(`Snippet "${key}" has no region "${region}". It has: ${Object.keys(s.regions).join(", ")}`)
  const inside = (line: number) => line >= range.start && line <= range.end
  const shift = range.start - 1
  const variants: Record<string, Variant> = {}
  for (const [name, v] of Object.entries(s.variants)) {
    variants[name] = {
      flags: v.flags,
      diagnostics: v.diagnostics
        .filter((d) => inside(d.line))
        .map((d) => ({ ...d, line: d.line - shift, endLine: Math.min(d.endLine, range.end) - shift })),
    }
  }
  return {
    code: lines.slice(range.start - 1, range.end).join("\n"),
    lang: s.lang,
    marks: s.marks.filter((m) => inside(m.line)).map((m) => ({ ...m, line: m.line - shift })),
    variants,
    firstLine: range.start,
  }
}
