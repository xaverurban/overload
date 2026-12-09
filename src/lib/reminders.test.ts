import { describe, expect, it } from 'vitest'
import { parseTime, reminderSpecs } from './reminders'

describe('reminders', () => {
  it('schedules nothing by default', () => {
    expect(reminderSpecs(undefined)).toEqual([])
    expect(reminderSpecs({ workout: { enabled: false, days: [1], time: '18:00' } })).toEqual([])
  })

  it('makes one weekly reminder per training day, using Capacitor weekdays', () => {
    const specs = reminderSpecs({ workout: { enabled: true, days: [5, 1, 1], time: '6:30' } })
    expect(specs.map((s) => [s.id, s.weekday, s.hour, s.minute])).toEqual([
      [2002, 2, 6, 30],
      [2006, 6, 6, 30],
    ])
  })

  it('makes a daily weigh-in reminder that opens Body', () => {
    const [s] = reminderSpecs({ weighIn: { enabled: true, time: '07:15' } })
    expect(s).toMatchObject({ id: 3001, hour: 7, minute: 15, route: '/body' })
    expect(s!.weekday).toBeUndefined()
  })

  it('parses times', () => {
    expect(parseTime('23:59')).toEqual({ hour: 23, minute: 59 })
    expect(parseTime('24:00')).toBeNull()
    expect(parseTime('7')).toBeNull()
  })
})
