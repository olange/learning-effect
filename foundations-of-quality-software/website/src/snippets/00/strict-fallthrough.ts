// @variant off:
// @variant on: --noFallthroughCasesInSwitch
// @expect off 0
// @expect on 1
function price(size: "small" | "large"): number {
  let cents = 0
  switch (size) {
    case "small":
      cents = 300
    case "large":
      cents = 500
  }
  return cents
}
