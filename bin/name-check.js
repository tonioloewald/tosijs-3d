// The page side of `bun run name-check`: open the scene's settings panel, show
// every tab of every tab strip (a panel's `sections`), open every section, and
// run the name test on what an agent would read each time.
/* global __deep */
;(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const b = __deep('tosi-b3d')
  if (b == null) return JSON.stringify({ error: 'no tosi-b3d on the page' })
  for (let i = 0; i < 120 && !b.scene?.isReady?.(); i++) await wait(500)
  await wait(3000)
  const lib = document.querySelector('tosi-doc-system')?.context?.['tosijs-3d']
  if (lib?.nameProblems == null)
    return JSON.stringify({ error: 'no nameProblems in the doc context' })
  if (!b._scenePanelOpen?.()) b.parts?.scenePanelGear?.click()
  await wait(1500)
  // Without the panel the bar's few controls would pass for the whole test.
  if (!b._scenePanelOpen?.())
    return JSON.stringify({ error: 'the settings panel did not open' })
  const walk = (nodes, out = []) => {
    for (const n of nodes) {
      out.push(n)
      walk(n.children ?? [], out)
    }
    return out
  }
  const problems = new Set()
  const seen = new Set()
  // Sections open others below them: a few passes, then read.
  const readAll = async () => {
    for (let pass = 0; pass < 4; pass++) {
      const closed = walk(b.agentControls()).filter(
        (n) => n.role === 'section' && n.open === false
      )
      if (closed.length === 0) break
      for (const n of closed) n.activate?.()
      await wait(800)
    }
    const tree = b.agentControls()
    for (const n of walk(tree)) if (n.interactive) seen.add(n.path)
    for (const p of lib.nameProblems(tree)) problems.add(p)
  }
  await readAll()
  // Every tab of every tab strip on show (a strip's tabs are its options).
  const strips = walk(b.agentControls()).filter((n) => n.role === 'tabs')
  for (const strip of strips) {
    for (const tab of strip.options ?? []) {
      const now = walk(b.agentControls()).find((n) => n.path === strip.path)
      now?.set?.(tab)
      await wait(1200)
      await readAll()
    }
  }
  return JSON.stringify({ controls: seen.size, problems: [...problems] })
})()
