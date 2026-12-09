// @expect default 0
declare const text: string;
declare function send(to: string, body: string): void;
declare const brand: unique symbol;
declare const user: { address?: { city: string } };
declare function loadConfig(): unknown;
declare function parseOrder(input: unknown): { id: string; total: number } | undefined;
{
// #region unknown-before
const data: any = JSON.parse(text)
console.log(data.user.name.trim())
// #endregion
}
{
// #region unknown-after
const data: unknown = JSON.parse(text)
// Narrow one step at a time. A schema (decode.ts above) does this in one line.
if (
  typeof data === "object" && data !== null && "user" in data &&
  typeof data.user === "object" && data.user !== null && "name" in data.user &&
  typeof data.user.name === "string"
) console.log(data.user.name.trim())
// #endregion
}
{
// #region union-before
type Request = { loading: boolean; data?: string; error?: Error }
// #endregion
}
{
// #region union-after
type Request =
  | { state: "loading" }
  | { state: "done"; data: string }
  | { state: "failed"; error: Error }
// #endregion
}
{
type Request = { state: "loading" } | { state: "done"; data: string }
// #region never-before
function label(request: Request): string {
  if (request.state === "done") return request.data
  return "Loading"
}
// #endregion
}
{
type Request = { state: "loading" } | { state: "done"; data: string }
// #region never-after
function label(request: Request): string {
  switch (request.state) {
    case "loading": return "Loading"
    case "done": return request.data
    default: return request satisfies never
  }
}
// #endregion
}
{
// #region brand-before
function transfer(from: string, to: string, cents: number) {}
// #endregion
}
{
// #region brand-after
type AccountId = string & { readonly [brand]: "AccountId" }
function transfer(from: AccountId, to: AccountId, cents: number) {}
// #endregion
}
{
// #region readonly-before
function total(prices: number[]): number {
  return prices.sort().reduce((a, b) => a + b, 0)
}
// #endregion
}
{
// #region readonly-after
function total(prices: ReadonlyArray<number>): number {
  return prices.reduce((a, b) => a + b, 0)
}
// #endregion
}
{
// #region satisfies-before
const routes: Record<string, string> = { home: "/", about: "/about" }
routes.hme // compiles, and is undefined
// #endregion
}
{
// #region satisfies-after
const routes = { home: "/", about: "/about" } satisfies Record<string, string>
routes.home // "hme" would not compile
// #endregion
}
{
// #region parse-before
function isEmail(input: string): boolean {
  return input.includes("@")
}
// #endregion
}
{
// #region parse-after
type Email = string & { readonly [brand]: "Email" }
function parseEmail(input: string): Email | undefined {
  // the one trusted cast, after the check
  return input.includes("@") ? (input as Email) : undefined
}
// #endregion
}
{
// #region noinfer-before
function pick<T extends string>(options: ReadonlyArray<T>, fallback: T): T {
  return options[0] ?? fallback
}
pick(["light", "dark"], "blue") // compiles: T widens to include "blue"
// #endregion
}
{
// #region noinfer-after
function pick<T extends string>(options: ReadonlyArray<T>, fallback: NoInfer<T>): T {
  return options[0] ?? fallback
}
// pick(["light", "dark"], "blue") no longer compiles
// #endregion
}
{
type Order = { id: string; total: number }
const raw: unknown = JSON.parse(text)
// #region hatches-before
const order = raw as Order
const config: any = loadConfig()
const city = user.address!.city
// #endregion
}
{
const raw: unknown = JSON.parse(text)
// #region hatches-after
const order = parseOrder(raw) // undefined if it is not an order
const config: unknown = loadConfig()
const city = user.address?.city ?? "unknown"
// #endregion
}
{
// #region ignore-before
// @ts-ignore
send(42, "hello")
// #endregion
}
{
// #region ignore-after
send(String(42), "hello")
// #endregion
}
{
// #region optional-before
type Upload = { done?: boolean; url?: string; failedWith?: string }
// #endregion
}
{
// #region optional-after
type Upload =
  | { state: "sending" }
  | { state: "done"; url: string }
  | { state: "failed"; reason: string }
// #endregion
}
{
// #region widening-before
function sizeOf(bytes: number): string {
  return bytes > 1_000_000 ? "large" : "small"
}
// #endregion
}
{
// #region widening-after
function sizeOf(bytes: number): "large" | "small" {
  return bytes > 1_000_000 ? "large" : "small"
}
// #endregion
}
{
// #region flags-before
type Door = { open: boolean; locked: boolean } // open and locked at once?
// #endregion
}
{
// #region flags-after
type Door = "open" | "closed" | "locked"
// #endregion
}
{
// #region ids-before
type Order = { id: string; customerId: string; courierId: string }
// #endregion
}
{
type OrderId = string & { readonly [brand]: "OrderId" }
type CustomerId = string & { readonly [brand]: "CustomerId" }
type CourierId = string & { readonly [brand]: "CourierId" }
// #region ids-after
type Order = { id: OrderId; customerId: CustomerId; courierId: CourierId }
// #endregion
}
