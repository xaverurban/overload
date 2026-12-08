import { describe, expect, it } from 'vitest'
import {
  detectDateOrder,
  guessColumns,
  hasNumericDates,
  looksLikeHeader,
  mapCsv,
  parseCsv,
  parseDateCell,
  parseWeightCell,
  weightsToCsv,
} from './csv'

describe('parseCsv', () => {
  it('handles quotes, escaped quotes, CRLF, a BOM and blank lines', () => {
    const text = '\uFEFFdate,note\r\n2026-01-01,"hi, ""there"""\r\n\r\n2026-01-02,"two\nlines"\n'
    expect(parseCsv(text)).toEqual([
      ['date', 'note'],
      ['2026-01-01', 'hi, "there"'],
      ['2026-01-02', 'two\nlines'],
    ])
  })

  it('sniffs semicolon and tab delimiters', () => {
    expect(parseCsv('Datum;Gewicht\n31.01.2026;80,4')).toEqual([
      ['Datum', 'Gewicht'],
      ['31.01.2026', '80,4'],
    ])
    expect(parseCsv('a\tb\n1\t2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
  })
})

describe('dates', () => {
  it('parses ISO and timestamps', () => {
    expect(parseDateCell('2026-01-31', 'dmy')).toBe('2026-01-31')
    expect(parseDateCell('2026/1/5 07:10', 'mdy')).toBe('2026-01-05')
    expect(parseDateCell('2026-01-31T07:10:00Z', 'dmy')).toBe('2026-01-31')
  })

  it('parses numeric dates in the chosen order', () => {
    expect(parseDateCell('03/04/2026', 'dmy')).toBe('2026-04-03')
    expect(parseDateCell('03/04/2026', 'mdy')).toBe('2026-03-04')
    expect(parseDateCell('31.01.26', 'dmy')).toBe('2026-01-31')
  })

  it('parses textual months and rejects nonsense', () => {
    expect(parseDateCell('Jan 31, 2026', 'dmy')).toBe('2026-01-31')
    expect(parseDateCell('31/02/2026', 'dmy')).toBeNull()
    expect(parseDateCell('hello', 'dmy')).toBeNull()
    expect(parseDateCell('', 'dmy')).toBeNull()
  })

  it('detects day-first or month-first when the data says so', () => {
    expect(detectDateOrder(['01/02/2026', '25/02/2026'])).toBe('dmy')
    expect(detectDateOrder(['01/02/2026', '02/25/2026'])).toBe('mdy')
    expect(detectDateOrder(['01/02/2026', '03/04/2026'])).toBeNull()
    expect(hasNumericDates(['2026-01-01'])).toBe(false)
    expect(hasNumericDates(['1/2/26'])).toBe(true)
  })
})

describe('columns', () => {
  it('reads weights with units and decimal commas', () => {
    expect(parseWeightCell('80.4 kg')).toBe(80.4)
    expect(parseWeightCell('177,2 lbs')).toBe(177.2)
    expect(parseWeightCell('n/a')).toBeNull()
  })

  it('spots a header row', () => {
    expect(looksLikeHeader(['Date', 'Weight (kg)'])).toBe(true)
    expect(looksLikeHeader(['2026-01-01', '80.2'])).toBe(false)
  })

  it('guesses columns from names and data, and the unit from the header', () => {
    const rows = [
      ['Time', 'Body Fat', 'Weight (lb)', 'BMI'],
      ['2026-01-01 07:00', '18.1', '177.4', '24.1'],
      ['2026-01-02 07:00', '18.0', '176.9', '24.0'],
    ]
    expect(guessColumns(rows, true)).toEqual({ date: 0, weight: 2, unit: 'lb' })
  })

  it('falls back to the data shape without a header', () => {
    const rows = [
      ['80.1', '2026-01-01'],
      ['79.9', '2026-01-02'],
    ]
    expect(guessColumns(rows, false)).toEqual({ date: 1, weight: 0, unit: null })
  })
})

describe('mapCsv', () => {
  const rows = [
    ['date', 'weight'],
    ['02/01/2026', '176.4'],
    ['02/01/2026', '177.0'],
    ['01/01/2026', '178'],
    ['bad', '170'],
    ['03/01/2026', '5'],
  ]

  it('converts, de-duplicates per day, sorts and counts skips', () => {
    const r = mapCsv(rows, {
      hasHeader: true,
      dateCol: 0,
      weightCol: 1,
      unit: 'lb',
      dateOrder: 'dmy',
    })
    expect(r.entries.map((e) => e.date)).toEqual(['2026-01-01', '2026-01-02'])
    expect(r.entries[1]!.weightKg).toBeCloseTo(80.01, 2)
    expect(r.duplicates).toBe(1)
    expect(r.skipped).toBe(2)
  })
})

describe('weightsToCsv', () => {
  it('exports kg and lb, sorted, with escaped notes, and round-trips', () => {
    const csv = weightsToCsv([
      { date: '2026-01-02', weightKg: 80, note: 'after "cheat", day' },
      { date: '2026-01-01', weightKg: 80.25 },
    ])
    expect(csv).toBe(
      'date,weight_kg,weight_lb,note\n2026-01-01,80.25,176.9,\n2026-01-02,80,176.4,"after ""cheat"", day"\n',
    )
    const rows = parseCsv(csv)
    const g = guessColumns(rows, looksLikeHeader(rows[0]!))
    expect(g).toEqual({ date: 0, weight: 1, unit: 'kg' })
    const back = mapCsv(rows, {
      hasHeader: true,
      dateCol: g.date,
      weightCol: g.weight,
      unit: 'kg',
      dateOrder: 'dmy',
    })
    expect(back.entries).toEqual([
      { date: '2026-01-01', weightKg: 80.25 },
      { date: '2026-01-02', weightKg: 80 },
    ])
  })
})
