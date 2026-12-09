/*
POSTERS: a picture in markdown that comes alive on this site.

A SCENE POSTER is an image with `data-scene="<name>"`, a still of the scene:

    <img data-scene="home" alt="…" src="https://3d.tosijs.net/home-beach.jpg">

GitHub, npm, a crawler and a page without JavaScript show the image. Here,
once the image is near the screen, the scene registered under that name is
built in a frame where the image was, and the image covers it until the scene
is first shown (its `shown` event), then fades. A scene that never shows (a
hidden tab, whose frames the browser does not draw) leaves the image where it
was. Leaving the page removes the frame, and the scene with it.

An ANIMATED POSTER is an image with `data-lottie="<animation.json>"`: the
Lottie animation plays where it is, once, from its first frame to
`data-lottie-rest` (the frame that looks like the image), and stays there. A
tap plays it on from there to its end and round again to the rest frame, so
the animation should loop. With reduced motion asked for, the image stays.

On another host (the dev server), a picture addressed to 3d.tosijs.net is
loaded from this host, so a new one shows before it is published.
*/

import { StyleSheet } from 'tosijs'
import { scriptTag } from 'tosijs-ui'

/** Builds a scene element for a poster (sized by the frame it goes in). */
export type SceneBuilder = () => HTMLElement

const SITE = 'https://3d.tosijs.net'
// The player <tosi-lottie> loads, so a page with both loads it once.
const LOTTIE = 'https://cdnjs.cloudflare.com/ajax/libs/bodymovin/5.12.2/lottie.min.js'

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
  // The still covers the frame, as the scene will.
  '.scene-poster > img': {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    zIndex: '1',
    pointerEvents: 'none',
    transition: 'opacity 1s',
  },
  '.scene-poster.shown > .scene-poster-scene': { opacity: '1' },
  '.scene-poster.shown > img': { opacity: '0' },
  '.lottie-poster': {
    position: 'relative',
    display: 'inline-block',
    cursor: 'pointer',
  },
  '.lottie-poster > .lottie-poster-player': {
    position: 'absolute',
    inset: '0',
  },
  '.lottie-poster > img': {
    position: 'relative',
    display: 'block',
    transition: 'opacity 0.3s',
  },
  '.lottie-poster.playing > img': { opacity: '0' },
})

/** A picture addressed to the published site, loaded from this host. */
function fromHere(img: HTMLImageElement): void {
  const src = img.getAttribute('src') ?? ''
  if (!src.startsWith(SITE + '/') || location.origin === SITE) return
  img.src = location.origin + src.slice(SITE.length)
}

/** Put a Lottie animation over its poster image (see the top of the file). */
async function animate(img: HTMLImageElement): Promise<void> {
  const rest = Number(img.dataset.lottieRest ?? 0)
  const { bodymovin } = await scriptTag(LOTTIE, 'bodymovin')
  if (!img.isConnected) return
  const frame = document.createElement('span')
  frame.className = 'lottie-poster'
  const player = document.createElement('span')
  player.className = 'lottie-poster-player'
  player.setAttribute('aria-hidden', 'true')
  img.replaceWith(frame)
  // The image stays (invisible while the animation shows): it keeps the
  // size and is what a screen reader reads.
  frame.append(player, img)
  const anim = bodymovin.loadAnimation({
    container: player,
    path: img.dataset.lottie,
    renderer: 'svg',
    loop: false,
    autoplay: false,
  })
  // As <tosi-lottie> does: the player, for a script or a test.
  ;(frame as any).animation = anim
  let busy = true
  // The whole length, read before playing: once a segment plays,
  // `totalFrames` is that segment's.
  let end = 0
  anim.addEventListener('complete', () => {
    busy = false
  })
  anim.addEventListener('DOMLoaded', () => {
    end = anim.totalFrames
    frame.classList.add('playing')
    anim.playSegments([0, rest], true)
  })
  frame.addEventListener('click', () => {
    if (busy) return
    busy = true
    anim.playSegments(
      [
        [rest, end],
        [0, rest],
      ],
      true
    )
  })
}

/**
 * Watch the page for poster images and bring each one to life.
 * Returns a function that stops watching.
 */
export function scenePosters(scenes: Record<string, SceneBuilder>): () => void {
  const watched = new WeakSet<Element>()
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  // Start a scene a little before it scrolls into view.
  const nearScreen = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        nearScreen.unobserve(e.target)
        mount(e.target as HTMLImageElement)
      }
    },
    { rootMargin: '50% 0px' }
  )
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
    for (const el of Array.from(
      document.querySelectorAll('img[data-scene], img[data-lottie]')
    )) {
      if (watched.has(el)) continue
      watched.add(el)
      const img = el as HTMLImageElement
      fromHere(img)
      if (img.dataset.lottie != null) {
        if (!still.matches)
          animate(img).catch((e) => console.error('lottie poster', e))
      } else if (scenes[img.dataset.scene ?? ''] != null) {
        nearScreen.observe(img)
      }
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
    nearScreen.disconnect()
  }
}
