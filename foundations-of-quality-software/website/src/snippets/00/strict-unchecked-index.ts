// @variant off:
// @variant on: --noUncheckedIndexedAccess
// @expect off 0
// @expect on 1
function surnameInitial(fullName: string): string {
  return fullName.split(" ")[1].charAt(0)
}
