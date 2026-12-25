import { describe, expect, test } from 'bun:test'
import { answerSender } from './checklist-client'

/*
A failed answer is sent again on the next poll. The server keeps the last one it
gets, so what matters is that nothing old is ever sent after something newer.
*/

type Change = { itemId: string; verdict: string | null; comment: string }

/** A server that refuses the sends whose turn is in `refuse` (0 is the first). */
function server(refuse: number[]) {
  const saved: Record<string, string> = {}
  let n = 0
  const sender = answerSender<Change>({
    post: async (_list, c) => {
      await new Promise((r) => setTimeout(r, 1))
      if (refuse.includes(n++)) return '502'
      saved[c.itemId] = `${c.verdict}:${c.comment}`
      return null
    },
  })
  return { saved, sender, sends: () => n }
}
const say = (verdict: string | null, comment = '', itemId = 'a'): Change => ({
  itemId,
  verdict,
  comment,
})

describe('answerSender', () => {
  test('a failed answer goes again on the next poll', async () => {
    const { saved, sender } = server([0])
    await sender.send('l', say('pass'))
    expect(saved).toEqual({})
    await sender.retry()
    expect(saved).toEqual({ a: 'pass:' })
  })

  test('a corrected verdict is never put back by the retry of the first', async () => {
    const { saved, sender, sends } = server([0])
    void sender.send('l', say('fail'))
    await sender.send('l', say('pass')) // given while the first was on its way
    await sender.retry()
    expect(saved).toEqual({ a: 'pass:' })
    expect(sends()).toBe(2)
  })

  test('a finished comment is never put back to half a sentence', async () => {
    const { saved, sender } = server([0])
    void sender.send('l', say('fail', 'the left'))
    await sender.send('l', say('fail', 'the left toe'))
    await sender.retry()
    expect(saved).toEqual({ a: 'fail:the left toe' })
  })

  test('both failing, only the newer goes again', async () => {
    const { saved, sender, sends } = server([0, 1])
    void sender.send('l', say('fail'))
    await sender.send('l', say('pass'))
    await sender.retry()
    expect(saved).toEqual({ a: 'pass:' })
    expect(sends()).toBe(3)
  })

  test('each item keeps its own', async () => {
    const { saved, sender } = server([0, 1])
    void sender.send('l', say('fail', '', 'a'))
    await sender.send('l', say('pass', '', 'b'))
    await sender.retry()
    expect(saved).toEqual({ a: 'fail:', b: 'pass:' })
  })

  test('it gives up after a few tries', async () => {
    const { saved, sender, sends } = server([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    await sender.send('l', say('pass'))
    for (let i = 0; i < 9; i++) await sender.retry()
    expect(sends()).toBe(6)
    expect(saved).toEqual({})
  })

  test('a post that throws is a failure like any other', async () => {
    let n = 0
    const got: string[] = []
    const sender = answerSender<Change>({
      post: () => {
        if (n++ === 0) throw new Error('no scene')
        got.push('saved')
        return Promise.resolve(null)
      },
    })
    await sender.send('l', say('pass'))
    await sender.retry()
    expect(got).toEqual(['saved'])
  })
})
