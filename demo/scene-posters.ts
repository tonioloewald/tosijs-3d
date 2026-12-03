/*
SCENE POSTERS: a picture in markdown that becomes a live scene on this site.

In a page's markdown, an image with `data-scene="<name>"`:

    <img data-scene="home" alt="tosijs-3d logo" src="https://3d.tosijs.net/favicon.svg">

GitHub, npm, a crawler and a page without JavaScript show the image. Here,
once the image is on screen, the scene registered under that name is built in
a frame where the image was, and the image stays on top of it until the scene
is first shown (its `shown` event), then fades. A scene that never shows (a
hidden tab, whose frames the browser does not draw) leaves the image where it
was. Leaving the page removes the frame, and the scene with it.
*/

import { StyleSheet } from 'tosijs'

/** Builds a scene element for a poster (sized by the frame it goes in). */
export type SceneBuilder = () => HTMLElement

StyleSheet('scene-posters', {
  '.scene-poster': {
    position: 'relative',
    width: '100%',
    aspectRatio: '16 / 9',
    minHeight: '320px',
    maxHeight: '75vh',
    margin: '0 auto',
    overflow: 'hidden',
    borderRadius: '8px',
  },
  '.scene-poster > .scene-poster-scene': {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
    opacity: '0',
    transition: 'opacity 1s',
  },
  // The picture keeps the size its markup gives it, centred, over the scene.
  '.scene-poster > img': {
    position: 'absolute',
    inset: '0',
    margin: 'auto',
    zIndex: '1',
    pointerEvents: 'none',
    transition: 'opacity 1s',
  },
  '.scene-poster.shown > .scene-poster-scene': { opacity: '1' },
  '.scene-poster.shown > img': { opacity: '0' },
})

/**
 * Watch the page for poster images and put each one's scene in its place.
 * Returns a function that stops watching.
 */
export function scenePosters(scenes: Record<string, SceneBuilder>): () => void {
  const watched = new WeakSet<Element>()
  const onScreen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue
      onScreen.unobserve(e.target)
      mount(e.target as HTMLImageElement)
    }
  })
  const mount = (img: HTMLImageElement) => {
    const build = scenes[img.dataset.scene ?? '']
    if (build == null || !img.isConnected) return
    const frame = document.createElement('div')
    frame.className = 'scene-poster'
    img.replaceWith(frame)
    const scene = build()
    scene.classList.add('scene-poster-scene')
    scene.addEventListener('shown', () => frame.classList.add('shown'), {
      once: true,
    })
    frame.append(scene, img)
  }
  const scan = () => {
    for (const img of Array.from(
      document.querySelectorAll('img[data-scene]')
    )) {
      if (watched.has(img)) continue
      watched.add(img)
      if (scenes[(img as HTMLImageElement).dataset.scene ?? ''] != null)
        onScreen.observe(img)
    }
  }
  // The doc browser draws a page when it is opened, so look again whenever
  // the page changes (once per batch of changes).
  let queued = false
  const changes = new MutationObserver(() => {
    if (queued) return
    queued = true
    queueMicrotask(() => {
      queued = false
      scan()
    })
  })
  changes.observe(document.body, { childList: true, subtree: true })
  scan()
  return () => {
    changes.disconnect()
    onScreen.disconnect()
  }
}
