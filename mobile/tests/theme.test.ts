import { tokens, withAlpha } from '../src/theme'

describe('CIFRA theme (Emerald Finance)', () => {
  it('deve ter primary emerald no light e dark', () => {
    expect(tokens.light.primary).toBe('#059669')
    expect(tokens.dark.primary).toBe('#10B981')
  })

  it('deve ter tokens de finance (income/expense)', () => {
    expect(tokens.light.income).toBeDefined()
    expect(tokens.light.expense).toBeDefined()
    expect(tokens.dark.income).toBeDefined()
    expect(tokens.dark.expense).toBeDefined()
  })

  it('withAlpha deve gerar rgba válido', () => {
    expect(withAlpha('#059669', 0.5)).toBe('rgba(5, 150, 105, 0.5)')
  })
})
