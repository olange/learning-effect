// @variant off:
// @variant on: lint typescript/no-non-null-assertion
// @expect off 0
// @expect on 1
// The `cityOf` from "Four ways to make it compile".
type Address = { city: string }
type User = { name: string; address?: Address }

export function cityOf(user: User): string {
  return user.address!.city
}
