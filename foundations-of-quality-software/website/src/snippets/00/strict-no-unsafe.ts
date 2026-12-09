// @variant off:
// @variant on: lint typescript/no-unsafe-assignment lint typescript/no-unsafe-member-access lint typescript/no-unsafe-call lint typescript/no-unsafe-return lint typescript/no-unsafe-argument
// @expect off 0
function port(text: string): number {
  const config = JSON.parse(text)
  return config.server.port
}
