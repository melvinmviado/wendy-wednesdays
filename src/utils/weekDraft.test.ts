import { beforeEach, describe, expect, it } from 'vitest'
import { buildEmptyCourt, seatPlayer } from './weeklyEntry'
import { clearDraft, draftKey, readDraft, writeDraft } from './weekDraft'

const courts = seatPlayer([buildEmptyCourt(1)], { id: 'a', name: 'Ana' })

beforeEach(() => localStorage.clear())

describe('weekDraft', () => {
  it('writes, reads and clears a draft per week', () => {
    writeDraft(3, courts, 1000)
    expect(readDraft(3)).toEqual({ week: 3, courts, savedAt: 1000 })
    expect(readDraft(4)).toBeNull()
    clearDraft(3)
    expect(readDraft(3)).toBeNull()
  })

  it('ignores anything that is not a valid draft for that week', () => {
    localStorage.setItem(draftKey(1), 'not json')
    expect(readDraft(1)).toBeNull()
    localStorage.setItem(draftKey(2), JSON.stringify({ week: 5, courts, savedAt: 1 }))
    expect(readDraft(2)).toBeNull()
    localStorage.setItem(draftKey(3), JSON.stringify({ week: 3, courts: [{ courtNumber: 1 }], savedAt: 1 }))
    expect(readDraft(3)).toBeNull()
  })
})
