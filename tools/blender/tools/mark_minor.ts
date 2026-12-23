// Mark the bones a pose seldom needs in GLBs already exported: `"pose": "minor"` in each
// joint node's extras (a wing's feather fans, the limbs' half-turn helpers), and
// `"follow": "fold"` on the feathers of a file with a `fold` clip: they go with the arm bone
// they hang from as that clip shows, and `"roll": "fold"` on the wing's arm. The same bones
// rigkit's mark_minor marks at export. Only the JSON changes: the binary (mesh, clips,
// pictures) is checked to be the same bytes before the file is written.
// usage: bun mark_minor.ts file.glb ...
import { readFileSync, writeFileSync } from 'fs'
import { readGlb, writeGlb } from '../../../src/glb-chunks.ts'

const MINOR = /^((pri|sec|ter)\.\d+\.|\w+_half\.)[LR]$/
const FOLLOW = /^(pri|sec|ter)\.\d+\.[LR]$/
const WING_ARM = /^(upper_arm|forearm|hand|finger)\.[LR]$/
const QUAD_WING_ARM = /^wing\.\d+\.[LR]$/

for (const file of process.argv.slice(2)) {
  const glb = readGlb(new Uint8Array(readFileSync(file)))
  const fileName = file.split('/').pop()
  const joints = new Set<number>(
    (glb.json.skins ?? []).flatMap((s: any) => s.joints)
  )
  const names = [...joints].map((i) => glb.json.nodes[i].name ?? '')
  const folds =
    (glb.json.animations ?? []).some((a: any) => a.name === 'fold') &&
    names.some((n) => FOLLOW.test(n))
  // a four-legged body's front legs have the bird's arm names: its wings are wing.N
  const arm = names.some((n) => QUAD_WING_ARM.test(n))
    ? QUAD_WING_ARM
    : WING_ARM
  let marked = 0
  for (const i of joints) {
    const node = glb.json.nodes[i]
    const name = node.name ?? ''
    const extras = { ...node.extras }
    if (MINOR.test(name)) extras.pose = 'minor'
    if (folds && FOLLOW.test(name)) extras.follow = 'fold'
    if (folds && arm.test(name)) extras.roll = 'fold'
    if (JSON.stringify(extras) === '{}') continue
    if (JSON.stringify(extras) === JSON.stringify(node.extras)) continue
    node.extras = extras
    marked++
  }
  if (!marked) {
    console.log(`${fileName}: nothing to mark`)
    continue
  }
  const out = writeGlb(glb.json, glb.bin)
  const back = readGlb(out)
  if (!glb.bin || !back.bin || Buffer.compare(glb.bin, back.bin) !== 0)
    throw new Error(`${fileName}: the binary changed, not written`)
  writeFileSync(file, out)
  console.log(`${fileName}: ${marked} of ${joints.size} bones marked`)
}
