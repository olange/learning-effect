// @variant off:
// @variant on: lint typescript/switch-exhaustiveness-check
// @expect off 0
// @expect on 1
type Shape = { kind: "circle"; r: number } | { kind: "square"; side: number } | { kind: "dot" }

function area(shape: Shape): number {
  switch (shape.kind) {
    case "circle":
      return Math.PI * shape.r ** 2
    case "square":
      return shape.side ** 2
  }
  return 0
}
