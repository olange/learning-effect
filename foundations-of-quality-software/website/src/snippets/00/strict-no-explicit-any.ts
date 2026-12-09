// @variant off:
// @variant on: lint typescript/no-explicit-any
// @expect off 0
// @expect on 1
// The `cityOf` from "Four ways to make it compile".
type Address = { city: string }
type User = { name: string; address?: Address }

export function cityOf(user: User): string {
  const loose: any = user
  return loose.address.city
}
