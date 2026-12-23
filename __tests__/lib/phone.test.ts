import { normalizePhone } from '@/lib/phone'

it('met tous les numéros centrafricains au même format', () => {
  for (const p of ['+236 75 00 00 00', '75000000', '75 00 00 00', '0023675000000', '236 75-00-00-00', ' +23675000000 ']) {
    expect(normalizePhone(p)).toBe('+23675000000')
  }
})

it('garde les numéros étrangers', () => {
  expect(normalizePhone('+33 6 19 93 04 44')).toBe('+33619930444')
  expect(normalizePhone('0033619930444')).toBe('+33619930444')
})
