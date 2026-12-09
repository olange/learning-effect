// Scales map a value to a percentage of the plot width.
export type Scale = (value: number) => number

export function linear([d0, d1]: readonly [number, number]): Scale {
  return (v) => ((v - d0) / (d1 - d0)) * 100
}

export function log([d0, d1]: readonly [number, number]): Scale {
  const a = Math.log10(d0)
  const b = Math.log10(d1)
  return (v) => ((Math.log10(Math.max(v, d0)) - a) / (b - a)) * 100
}

/** Powers of ten across a log domain: [1, 10, 100]. */
export function decades([d0, d1]: readonly [number, number]): number[] {
  const out: number[] = []
  for (let p = Math.ceil(Math.log10(d0)); p <= Math.floor(Math.log10(d1)); p++) out.push(10 ** p)
  return out
}

export type Series = "reader" | "check" | "neutral" | "accent"
