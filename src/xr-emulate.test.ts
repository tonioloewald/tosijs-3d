import { describe, expect, test } from 'bun:test'
import { xrEmulatorScript, xrTestHelpers } from './xr-emulate.js'

describe('xr-emulate', () => {
  test('the helpers parse, and name the device and stereo asked for', () => {
    const quest = xrTestHelpers()
    expect(() => new Function(quest)).not.toThrow()
    expect(quest).toContain('IWER["metaQuest3"]')
    expect(quest).toContain('d.stereoEnabled = true')
    expect(quest).toContain('window.__xrTest')
    const mono = xrTestHelpers({ device: 'metaQuest2', stereo: false })
    expect(mono).toContain('IWER["metaQuest2"]')
    expect(mono).toContain('d.stereoEnabled = false')
  })

  test('a device that is not a preset name is refused', () => {
    expect(() => xrTestHelpers({ device: 'x]); alert(1); //' })).toThrow()
  })

  test("the whole script: iwer's build from node_modules, then the helpers", async () => {
    const script = await xrEmulatorScript()
    expect(script.length).toBeGreaterThan(100_000)
    expect(script).toContain('IWER')
    expect(script.endsWith(xrTestHelpers())).toBe(true)
    expect(await xrEmulatorScript({ iwer: '/* iwer */' })).toBe(
      `/* iwer */;${xrTestHelpers()}`
    )
  })

  test('in a page, iwer installs a Quest and the helpers find tosi-b3d', async () => {
    const { Window } = await import('happy-dom')
    const win = new Window() as any
    const doc = win.document
    doc.body.innerHTML = '<div id="host"></div>'
    const host = doc.getElementById('host')
    host.attachShadow({ mode: 'open' }).innerHTML = '<tosi-b3d></tosi-b3d>'
    // Run the helpers against a stand-in IWER: what they ask of it, and of the page.
    const made: Record<string, unknown> = {}
    const IWER = {
      metaQuest3: { name: 'quest' },
      XRDevice: class {
        stereoEnabled = false
        constructor(public preset: unknown) {
          made.preset = preset
        }
        installRuntime(o: unknown) {
          made.install = o
        }
      },
    }
    new Function('window', 'document', 'IWER', xrTestHelpers())(win, doc, IWER)
    expect(made.preset).toEqual({ name: 'quest' })
    expect(made.install).toEqual({ forceInstall: true })
    expect(win.__xr.stereoEnabled).toBe(true)
    expect(win.__xrErr).toBeUndefined()
    expect(win.__deep('tosi-b3d')?.tagName).toBe('TOSI-B3D')
    expect(typeof win.__xrTest.enter).toBe('function')
  })
})
