/*
LIVE PLACES IN MARKDOWN: things in a page's markdown that come alive on this
site.

A SCENE is an element with `data-scene="<name>"`:

    <div data-scene="home"></div>

GitHub, npm and a page without JavaScript show nothing there. Here, once it
is near the screen, the scene registered under that name is built in a frame
in its place, and fades itself in when it is ready (a scene's canvas does).
Leaving the page removes the frame, and the scene with it.

An ANIMATED LOGO is an image with `data-lottie="<animation.json>"`: the Lottie
animation plays where it is, from its first frame to `data-lottie-rest` (the
frame that looks like the image), and stops there. While a scene on the page
is still loading it goes on round (from the rest frame to its end and from
its start to the rest frame again), so it is the page's loading animation,
and it comes to rest once every scene is shown. A tap plays it round once.
With reduced motion asked for, the image stays.

On another host (the dev server), a picture addressed to 3d.tosijs.net is
loaded from this host, so a new one shows before it is published.
*/

import { StyleSheet } from 'tosijs'
import { scriptTag } from 'tosijs-ui'

/** Builds a scene element (sized by the frame it goes in). */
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
  '.scene-poster > *': {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
  },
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

/** Whether a scene on the page has yet to show itself. */
function sceneLoading(): boolean {
  return document.querySelector('.scene-poster:not(.shown)') != null
}

/** A picture addressed to the published site, loaded from this host. */
function fromHere(img: HTMLImageElement): void {
  const src = img.getAttribute('src') ?? ''
  if (!src.startsWith(SITE + '/') || location.origin === SITE) return
  img.src = location.origin + src.slice(SITE.length)
}

/** Put a Lottie animation over its image (see the top of the file). */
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
  // The whole length, read before playing: once a segment plays,
  // `totalFrames` is that segment's.
  let end = 0
  let busy = true
  const round = () =>
    anim.playSegments(
      [
        [rest, end],
        [0, rest],
      ],
      true
    )
  // At the rest frame: round again while a scene is loading, else stop.
  anim.addEventListener('complete', () => {
    if (sceneLoading()) round()
    else busy = false
  })
  anim.addEventListener('DOMLoaded', () => {
    end = anim.totalFrames
    frame.classList.add('playing')
    anim.playSegments([0, rest], true)
  })
  frame.addEventListener('click', () => {
    if (busy) return
    busy = true
    round()
  })
}

/**
 * Watch the page for scenes and animated logos and bring each one to life.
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
        mount(e.target as HTMLElement)
      }
    },
    { rootMargin: '50% 0px' }
  )
  const mount = (place: HTMLElement) => {
    const build = scenes[place.dataset.scene ?? '']
    if (build == null || !place.isConnected) return
    const frame = document.createElement('div')
    frame.className = 'scene-poster'
    place.replaceWith(frame)
    const scene = build()
    scene.addEventListener('shown', () => frame.classList.add('shown'), {
      once: true,
    })
    frame.append(scene)
  }
  const scan = () => {
    for (const el of Array.from(
      document.querySelectorAll('[data-scene], img[data-lottie]')
    )) {
      if (watched.has(el)) continue
      watched.add(el)
      const place = el as HTMLElement
      if (place instanceof HTMLImageElement) fromHere(place)
      if (place.dataset.lottie != null) {
        if (!still.matches)
          animate(place as HTMLImageElement).catch((e) =>
            console.error('animated logo', e)
          )
      } else if (scenes[place.dataset.scene ?? ''] != null) {
        nearScreen.observe(place)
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
