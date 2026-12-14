import { describe, expect, it } from 'vitest'
import { modificationError, orderSentence, type Modification } from '@/lib/orderBuilder'

const mod = (kind: Modification['kind'], item: string, replacement = ''): Modification => ({ id: item + kind, kind, item, replacement })

describe('orderSentence', () => {
  it('writes the pickles on the side example', () => {
    expect(orderSentence('crispy chicken sandwich', [mod('side', 'pickles')])).toBe('Order the crispy chicken sandwich with the pickles on the side.')
  })
  it('combines adds, removes and a swap in a readable order', () => {
    const line = orderSentence('burrito bowl', [mod('add', 'guacamole'), mod('swap', 'white rice', 'brown rice'), mod('remove', 'sour cream')])
    expect(line).toBe('Order the burrito bowl with extra guacamole, brown rice instead of white rice and no sour cream.')
  })
  it('leaves a swap with no replacement out rather than guessing', () => {
    expect(modificationError(mod('swap', 'white rice'))).toBe('Say what replaces white rice.')
    expect(orderSentence('burrito bowl', [mod('swap', 'white rice')])).toBe('Order the burrito bowl.')
  })
  it('has nothing to say without a base item', () => expect(orderSentence('  ', [mod('add', 'cheese')])).toBe(''))
})
