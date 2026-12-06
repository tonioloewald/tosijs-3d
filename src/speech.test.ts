import { describe, expect, test } from 'bun:test'
import { pickVoice, voiceTone } from './speech.js'

const voices = [
  { name: 'Anna', lang: 'de-DE' },
  { name: 'Daniel', lang: 'en-GB' },
  { name: 'Samantha', lang: 'en-US' },
  { name: 'Karen', lang: 'en_AU' },
  { name: 'Thomas', lang: 'fr-FR' },
]

describe('speech', () => {
  test('a speaker keeps one voice', () => {
    expect(pickVoice('Guide', voices, 'en-US')).toBe(
      pickVoice('Guide', voices, 'en-US')
    )
  })
  test("the page's language first, by its first part", () => {
    for (const name of ['Guide', 'Wanderer', 'Shopkeeper', 'Ada'])
      expect(pickVoice(name, voices, 'en-NZ')!.lang.startsWith('en')).toBe(true)
    expect(pickVoice('Guide', voices, 'de')!.name).toBe('Anna')
  })
  test('any voice when none speaks the language, none when there are none', () => {
    expect(pickVoice('Guide', voices, 'ja')).not.toBeNull()
    expect(pickVoice('Guide', [], 'en')).toBeNull()
  })
  test('never a sound effect listed as a voice', () => {
    const mac = [
      { name: 'Bahh', lang: 'en-US' },
      { name: 'Bells (English (US))', lang: 'en-US' },
      { name: 'Zarvox', lang: 'en-US' },
      { name: 'Fred', lang: 'en-US' },
      { name: 'Grandma (English (United States))', lang: 'en-US' },
      { name: 'Samantha', lang: 'en-US' },
    ]
    for (const name of ['Guide', 'Wanderer', 'Shopkeeper', 'Ada', 'Bo'])
      expect(pickVoice(name, mac, 'en')!.name).toBe('Samantha')
  })
  test('natural voices first, ordinary ones before robots', () => {
    const pc = [
      { name: 'Microsoft David', lang: 'en-US' },
      { name: 'Google US English', lang: 'en-US' },
      {
        name: 'Microsoft Aria Online (Natural) - English (United States)',
        lang: 'en-US',
      },
    ]
    for (const name of ['Guide', 'Wanderer', 'Ada'])
      expect(pickVoice(name, pc, 'en')!.name).not.toBe('Microsoft David')
    const old = [
      { name: 'Fred', lang: 'en-US' },
      { name: 'Microsoft David', lang: 'en-US' },
    ]
    expect(pickVoice('Guide', old, 'en')!.name).toBe('Microsoft David')
    expect(
      pickVoice('Guide', [{ name: 'Fred', lang: 'en-US' }], 'en')!.name
    ).toBe('Fred')
  })
  test('a cast voice first, when the device has it', () => {
    const mac = [
      { name: 'Samantha', lang: 'en-US' },
      { name: 'Daniel', lang: 'en-GB' },
      { name: 'Eddy (English (United States))', lang: 'en-US' },
    ]
    expect(pickVoice('Guide', mac, 'en', ['Nobody', 'Daniel'])!.name).toBe(
      'Daniel'
    )
    expect(pickVoice('Guide', mac, 'en', ['eddy'])!.name).toBe(
      'Eddy (English (United States))'
    )
    expect(pickVoice('Guide', mac, 'en', ['Nobody'])).toBe(
      pickVoice('Guide', mac, 'en')
    )
  })
  test('tone stays near normal', () => {
    for (const name of ['Guide', 'Wanderer', 'x', '']) {
      const { pitch, rate } = voiceTone(name)
      expect(pitch).toBeGreaterThanOrEqual(0.85)
      expect(pitch).toBeLessThanOrEqual(1.15)
      expect(rate).toBeGreaterThanOrEqual(0.95)
      expect(rate).toBeLessThanOrEqual(1.05)
    }
  })
})
