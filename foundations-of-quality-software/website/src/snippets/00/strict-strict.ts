// @variant off: --strict false
// @variant on:
// @expect off 0
// @expect on 2
function shout(text) {
  return text.toUpperCase()
}
const nickname: string = null
