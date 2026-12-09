// @run
// @expect default 0
type Address = { city: string }
type User = { name: string; address?: Address }

// #region fn
function cityOf(user: User): string {
  // @ts-ignore
  return user.address.city // @mark
}
// #endregion

console.log(cityOf({ name: "Ada", address: { city: "Livorno" } }))
console.log(cityOf({ name: "Grace" }))
