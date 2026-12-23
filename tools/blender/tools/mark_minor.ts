// Mark the bones a pose seldom needs in GLBs already exported: `"pose": "minor"` in each
// joint node's extras (a wing's feather fans, the limbs' half-turn helpers). The same bones
// rigkit's mark_minor marks at export. Only the JSON changes: the binary (mesh, clips,
// pictures) is checked to be the same bytes before the file is written.
// usage: bun mark_minor.ts file.glb ...
import { readFileSync, writeFileSync } from 'fs'
import { readGlb, writeGlb } from '../../../src/glb-chunks.ts'

const MINOR = /^((pri|sec|ter)\.\d+\.|\w+_half\.)[LR]$/

for (const file of process.argv.slice(2)) {
  const glb = readGlb(new Uint8Array(readFileSync(file)))
  const name = file.split('/').pop()
  const joints = new Set<number>(
    (glb.json.skins ?? []).flatMap((s: any) => s.joints)
  )
  let marked = 0
  for (const i of joints) {
    const node = glb.json.nodes[i]
    if (!MINOR.test(node.name ?? '') || node.extras?.pose === 'minor') continue
    node.extras = { ...node.extras, pose: 'minor' }
    marked++
  }
  if (!marked) {
    console.log(`${name}: nothing to mark`)
    continue
  }
  const out = writeGlb(glb.json, glb.bin)
  const back = readGlb(out)
  if (!glb.bin || !back.bin || Buffer.compare(glb.bin, back.bin) !== 0)
    throw new Error(`${name}: the binary changed, not written`)
  writeFileSync(file, out)
  console.log(`${name}: ${marked} of ${joints.size} bones marked`)
}
