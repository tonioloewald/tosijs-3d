// @ts-ignore
import validator from 'gltf-validator'
const bytes = new Uint8Array(await Bun.file(process.argv[2]).arrayBuffer())
const r = await validator.validateBytes(bytes)
console.log('errors', r.issues.numErrors, 'warnings', r.issues.numWarnings)
for (const m of r.issues.messages
  .filter((m: any) => m.severity <= 1)
  .slice(0, 8))
  console.log(m.severity, m.code, m.message, m.pointer ?? '')
