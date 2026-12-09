// @expect default 0
import { Otlp } from "effect/observability"

// #region layer
// Set once, when the tracer starts: every span the shop exports then carries service.version.
export const Telemetry = Otlp.layer({
  baseUrl: "http://localhost:4318",
  resource: { serviceName: "shop", serviceVersion: "2.4.1" },
})
// #endregion
