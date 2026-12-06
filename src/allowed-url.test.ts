import { describe, expect, test } from 'bun:test'
import { allowedUrl } from './allowed-url.js'

const PAGE = 'https://site.example/app/page.html'
const CDN = ['https://cdn.tosijs.net']

// Spellings the eye reads as a path and the browser's parser reads as an
// address on another host.
const SNEAKY = [
  '\\\\evil.example/b.glb',
  '/\\evil.example/b.glb',
  '\\/evil.example/b.glb',
  ' https://evil.example/b.glb',
  '\thttps://evil.example/b.glb',
  'ht\ntps://evil.example/b.glb',
  '\n//evil.example/b.glb',
  ' //evil.example/b.glb',
  '//evil.example/b.glb',
  'https://cdn.tosijs.net@evil.example/b.glb',
]

describe('allowed-url', () => {
  test('on a page: its own site and the listed ones, as resolved addresses', () => {
    const at = (url: string) => allowedUrl(url, CDN, { base: PAGE })
    expect(at('b.glb')).toBe('https://site.example/app/b.glb')
    expect(at('/b.glb')).toBe('https://site.example/b.glb')
    expect(at('https://site.example/x/b.glb')).toBe(
      'https://site.example/x/b.glb'
    )
    expect(at('https://cdn.tosijs.net/a/b.glb')).toBe(
      'https://cdn.tosijs.net/a/b.glb'
    )
    expect(at('http://cdn.tosijs.net/a/b.glb')).toBeNull()
    expect(at('https://cdn.tosijs.net.evil.example/b.glb')).toBeNull()
    expect(at('javascript:alert(1)')).toBeNull()
    // A scheme with no slashes, the page's own, is a path here (as a browser reads it).
    expect(at('https:evil.example/b.glb')).toBe(
      'https://site.example/app/evil.example/b.glb'
    )
    for (const url of SNEAKY) expect([url, at(url)]).toEqual([url, null])
  })

  test('off a page: a path stays a path, never one that names a host', () => {
    const at = (url: string) => allowedUrl(url, CDN, { base: null })
    expect(at('/bodies/b.glb')).toBe('/bodies/b.glb')
    expect(at('bodies/b.glb?v=2#x')).toBe('/bodies/b.glb?v=2#x')
    expect(at('https://cdn.tosijs.net/b.glb')).toBe(
      'https://cdn.tosijs.net/b.glb'
    )
    // The stand-in for "this site" spelt out cannot smuggle a host through.
    expect(at('https://off-page.invalid//evil.example/b.glb')).toBeNull()
    for (const url of SNEAKY) expect([url, at(url)]).toEqual([url, null])
  })

  test('data: unless refused; listed origins are compared as origins', () => {
    expect(allowedUrl('data:text/plain,hi', [], { base: PAGE })).toBe(
      'data:text/plain,hi'
    )
    expect(
      allowedUrl('data:text/plain,hi', [], { base: PAGE, data: false })
    ).toBeNull()
    // A listed origin written as a URL still counts as its origin.
    expect(
      allowedUrl(
        'https://assets.example/a.png',
        ['https://assets.example/x/'],
        {
          base: PAGE,
        }
      )
    ).toBe('https://assets.example/a.png')
    // A page whose origin is opaque (an app's own scheme, a file) still has
    // a site: its scheme and host. Its paths are its own; others are not.
    const TAURI = 'tauri://localhost/index.html'
    expect(allowedUrl('/bodies/a.glb', [], { base: TAURI })).toBe(
      'tauri://localhost/bodies/a.glb'
    )
    expect(allowedUrl('https://evil.example/a.glb', [], { base: TAURI })).toBe(
      null
    )
    expect(allowedUrl('tauri://evil/a.glb', [], { base: TAURI })).toBe(null)
    expect(
      allowedUrl('tauri://localhost/a.glb', ['tauri://localhost'], {
        base: null,
      })
    ).toBe('tauri://localhost/a.glb')
    expect(allowedUrl('a.png', [], { base: 'file:///Users/x/page.html' })).toBe(
      'file:///Users/x/a.png'
    )
    expect(
      allowedUrl('javascript:alert(1)', ['javascript:'], { base: TAURI })
    ).toBe(null)
    // A base with nowhere to resolve a path (a test DOM's about:blank) is
    // no page at all: a path stays a path.
    expect(allowedUrl('/a.png', [], { base: 'about:blank' })).toBe('/a.png')
    expect(
      allowedUrl('/\\evil.example/a.png', [], { base: 'about:blank' })
    ).toBe(null)
  })
})
