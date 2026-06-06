import { describe, it, expect, vi } from 'vitest'
import { parseBrainDump } from '@/lib/claude/parse-tasks'

vi.mock('@anthropic-ai/sdk', () => ({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  default: vi.fn().mockImplementation(function (this: any) {
    this.messages = {
      create: vi.fn().mockResolvedValue({
        content: [{
          type: 'text',
          text: JSON.stringify([{
            title: 'Написати Анні',
            type: 'quick',
            estimated_minutes: 15,
            energy_level: 'low',
            priority: 'must',
            deadline: null,
            entities: ['Анна'],
            linked_titles: [],
          }])
        }]
      })
    }
  })
}))

describe('parseBrainDump', () => {
  it('returns structured tasks from raw text', async () => {
    const result = await parseBrainDump(
      'написати Анні',
      { call: 1, focus: 1, operational: 1, quick: 1 }
    )
    expect(result).toHaveLength(1)
    expect(result[0].title).toBe('Написати Анні')
    expect(result[0].type).toBe('quick')
    expect(result[0].estimated_minutes).toBe(15)
  })

  it('returns empty array for empty input', async () => {
    const result = await parseBrainDump(
      '',
      { call: 1, focus: 1, operational: 1, quick: 1 }
    )
    expect(result).toEqual([])
  })
})
