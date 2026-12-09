// @expect default 0
// @run
// #region load
interface Config { readonly port: number; readonly maxUpload: number }
const defaults: Config = { port: 3000, maxUpload: 10 }

function loadConfig(read: () => string): Config {
  try {
    const raw = JSON.parse(read())
    return { port: raw.server.port, maxUpload: raw.limits.upload }
  } catch {
    return defaults
  }
}

const typo = () => `{ "sever": { "port": 8080 }, "limits": { "upload": 50 } }`
const denied = () => { throw new Error("EACCES: permission denied, open 'app.json'") }
const nullLimits = () => `{ "server": { "port": 8080 }, "limits": null }`

for (const [name, read] of [["a typo in a key", typo], ["no permission to read", denied], ["limits set to null", nullLimits]] as const) {
  const config = loadConfig(read)
  console.log(`${name}: port ${config.port}, upload ${config.maxUpload} MB`)
}
// #endregion
