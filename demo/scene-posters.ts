/*
LIVE PLACES IN MARKDOWN: things in a page's markdown that come alive on this
site.

A SCENE is an element with `data-scene="<name>"`:

    <div data-scene="home"></div>

GitHub, npm and a page without JavaScript show nothing there. Here, once it
is near the screen, the scene registered under that name is built in its
place, in a frame that keeps the space and shows nothing but the scene's own
spinner (a CSS animation, which the compositor turns however busy the page
is) until the scene fades itself in. Leaving the page removes the frame, and
the scene with it.

An ANIMATED LOGO is an image with `data-lottie="<animation.json>"` and
`data-lottie-loop="<from> <to>"`, two frames that look the same: the Lottie
animation plays where it is from its first frame, then round from `to` back to
`from` for as long as it can be seen. A tap lets the current round finish,
plays on to the end and from the start into the loop again. A Lottie is drawn
by the page's script, so it stutters while a scene loads: it waits, showing
the image, until every scene on the page is up, and holds still while one
loads, or off screen. With reduced motion asked for, the image stays.

On another host (the dev server), a picture addressed to 3d.tosijs.net is
loaded from this host, so a new one shows before it is published.
*/

import { StyleSheet } from 'tosijs'
import { scriptTag } from 'tosijs-ui'

/** Builds a scene element (sized by the frame it goes in). */
export type SceneBuilder = () => HTMLElement

const SITE = 'https://3d.tosijs.net'
// The player <tosi-lottie> loads, so a page with both loads it once.
const LOTTIE =
  'https://cdnjs.cloudflare.com/ajax/libs/bodymovin/5.12.2/lottie.min.js'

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
    // No black box while it loads: the spinner on the page, then the scene.
    background: 'transparent',
  },
  // A backdrop for the logo: rounded, the owl's teal, very nearly clear. On
  // the image too, so it is there before the animation takes over.
  'img[data-lottie], .lottie-poster': {
    background: 'rgba(0, 167, 158, 0.08)',
    borderRadius: '48px',
    padding: '24px',
    boxSizing: 'content-box',
  },
  '.lottie-poster': {
    position: 'relative',
    display: 'inline-block',
    cursor: 'pointer',
  },
  '.lottie-poster > .lottie-poster-player': {
    position: 'absolute',
    inset: '24px',
  },
  '.lottie-poster > img': {
    position: 'relative',
    display: 'block',
    transition: 'opacity 0.3s',
    background: 'none',
    padding: '0',
  },
  '.lottie-poster.playing > img': { opacity: '0' },
})

/** Whether a scene on the page has yet to show itself. */
function sceneLoading(): boolean {
  return document.querySelector('.scene-poster:not(.shown)') != null
}

/** Dispatched on the document when a scene here starts loading. */
const SCENE_LOADING = 'scene-poster-loading'

/** Dispatched on the document when a scene here first shows itself. */
const SCENE_SHOWN = 'scene-poster-shown'

/** Run `then` once no scene on the page is still loading. */
function whenScenesUp(then: () => void): void {
  if (!sceneLoading()) return then()
  const check = () => {
    if (sceneLoading()) return
    document.removeEventListener(SCENE_SHOWN, check)
    then()
  }
  document.addEventListener(SCENE_SHOWN, check)
}

/** A picture addressed to the published site, loaded from this host. */
function fromHere(img: HTMLImageElement): void {
  const src = img.getAttribute('src') ?? ''
  if (!src.startsWith(SITE + '/') || location.origin === SITE) return
  img.src = location.origin + src.slice(SITE.length)
}

/** Put a Lottie animation over its image (see the top of the file). */
async function animate(img: HTMLImageElement): Promise<void> {
  const [from, to] = (img.dataset.lottieLoop ?? '0 0')
    .trim()
    .split(/[\s,]+/)
    .map(Number)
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
    loop: true,
    autoplay: false,
  })
  // As <tosi-lottie> does: the player, for a script or a test.
  ;(frame as any).animation = anim
  // Whole frames only (the file's own rate), not one per display refresh:
  // it runs for as long as the page is open.
  anim.setSubframe(false)
  let started = false
  let inView = true
  const stop = () => {
    seen.disconnect()
    document.removeEventListener(SCENE_LOADING, update)
    document.removeEventListener(SCENE_SHOWN, update)
    anim.destroy()
  }
  // It runs only while it can be seen and no scene is loading.
  function update() {
    if (!frame.isConnected) return stop()
    if (started && inView && !sceneLoading()) anim.play()
    else anim.pause()
  }
  const seen = new IntersectionObserver((entries) => {
    inView = entries[entries.length - 1].isIntersecting
    update()
  })
  seen.observe(frame)
  document.addEventListener(SCENE_LOADING, update)
  document.addEventListener(SCENE_SHOWN, update)
  // The whole length, read before playing: once a segment plays,
  // `totalFrames` is that segment's.
  let end = 0
  anim.addEventListener('DOMLoaded', () => {
    end = anim.totalFrames
    whenScenesUp(() => {
      started = true
      frame.classList.add('playing')
      // In, then the loop: with `loop` on, the last segment repeats.
      anim.playSegments(
        [
          [0, from],
          [from, to],
        ],
        true
      )
      update()
    })
  })
  frame.addEventListener('click', () => {
    // Busy until it is back in the loop (nothing left queued).
    if (!started || anim.segments.length > 0) return
    // Queued after the round it is on, which ends where the loop began.
    anim.playSegments(
      [
        [to, end],
        [0, from],
        [from, to],
      ],
      false
    )
    update()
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
    scene.addEventListener(
      'shown',
      () => {
        frame.classList.add('shown')
        document.dispatchEvent(new Event(SCENE_SHOWN))
      },
      { once: true }
    )
    frame.append(scene)
    document.dispatchEvent(new Event(SCENE_LOADING))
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
