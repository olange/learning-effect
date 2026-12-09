// @expect default 0
// The record the "generate a record" demo builds. The page imports this file, so the generator in
// your browser is derived from exactly this schema.
import { Arbitrary, Schema } from "effect"

// #region schema
const Line = Schema.Struct({
  sku: Schema.String,
  quantity: Schema.Int,
  note: Schema.String,
})

const Status = Schema.Union([
  Schema.TaggedStruct("Draft", {}),
  Schema.TaggedStruct("Paid", { amount: Schema.Number }),
  Schema.TaggedStruct("Shipped", { tracking: Schema.String }),
])

export const Order = Schema.Struct({
  customer: Schema.String,
  status: Status,
  lines: Schema.Array(Line),
})

export const orders = Arbitrary.schema(Order)
// #endregion

export type Order = typeof Order.Type
