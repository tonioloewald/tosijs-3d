import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import {
  GUIDE_TALK,
  WANDERER_TALK,
  lineFile,
  talkLines,
  withAudio,
} from '../demo/home-talk'

const STATIC = join(import.meta.dir, '..', 'static')

describe('the home page talk', () => {
  test('every line has its recording (run `bun run bake-talk demo/home-talk.ts` after editing one)', () => {
    const missing = talkLines()
      .filter((l) => !existsSync(join(STATIC, l.file)))
      .map((l) => `${l.speaker}: ${l.text}`)
    expect(missing).toEqual([])
  })

  test('a line plays its recording, the player says nothing aloud', () => {
    const script = withAudio(GUIDE_TALK)
    const hello = script.nodes.hello.lines[0]
    expect(hello.audio).toBe('/' + lineFile('Guide', hello.text))
    const wanderer = withAudio(WANDERER_TALK).nodes.numbers.lines[0]
    expect(wanderer.audio).toMatch(
      /^\/speech\/home\/wanderer-[0-9a-f]{8}\.mp3$/
    )
  })

  test('a changed line is a new file', () => {
    expect(lineFile('Guide', 'Ask me anything.')).not.toBe(
      lineFile('Guide', 'Ask me anything!')
    )
  })
})
