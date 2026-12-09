// @variant off:
// @variant on: lint typescript/ban-ts-comment
// @expect off 0
// @expect on 1
// The `cityOf` from "Four ways to make it compile".
type Address = { city: string }
type User = { name: string; address?: Address }

export function cityOf(user: User): string {
  // @ts-ignore
  return user.address.city
}
