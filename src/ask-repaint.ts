/**
 * Ask for `el`'s panel to be drawn on the next frame: for content that
 * changes without a press (a press repaints at once), which a panel in the
 * scene would otherwise show on its texture's 400 ms timer. Its own module,
 * with no imports, so any control can use it. A frame panel listens.
 */
export function askRepaint(el: Element): void {
  const view = el.ownerDocument?.defaultView as
    | (Window & { Event: typeof Event })
    | null
  el.dispatchEvent(
    new (view?.Event ?? Event)('panelrepaint', { bubbles: true })
  )
}
