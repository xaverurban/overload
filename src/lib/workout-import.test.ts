import { describe, expect, it } from 'vitest'
import {
  guessEquipment,
  guessMuscle,
  inferTrack,
  matchExercises,
  parseWorkoutExport,
} from './workout-import'

const STRONG = `Workout #,Date,Workout Name,Duration (sec),Exercise Name,Set Order,Weight (kg),Reps,RPE,Distance (meters),Seconds,Notes,Workout Notes
1,2024-03-05 18:30:00,"Push, heavy",3900,Bench Press (Barbell),W,40,10,,,,,Felt good
1,2024-03-05 18:30:00,"Push, heavy",3900,Bench Press (Barbell),1,80,5,8,,,"pause reps",Felt good
1,2024-03-05 18:30:00,"Push, heavy",3900,Bench Press (Barbell),Rest Timer,,,,,90,,Felt good
1,2024-03-05 18:30:00,"Push, heavy",3900,Plank,1,0,0,,,60,,Felt good
2,2024-03-08 07:00:00,Run,1500,Running,1,,,,5000,1500,,
`

const STRONG_OLD = `Date;Workout Name;Duration;Exercise Name;Set Order;Weight;Reps;Distance;Seconds;Notes;Workout Notes
2023-01-02 10:00:00;Legs;1h 5m;Squat (Barbell);1;225;5;0;0;;
`

const HEVY = `"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"
"Upper","26 Nov 2023, 18:32","26 Nov 2023, 19:40","","Lat Pulldown (Cable)","0","","0","warmup","30","12","","",""
"Upper","26 Nov 2023, 18:32","26 Nov 2023, 19:40","","Lat Pulldown (Cable)","0","","1","normal","60","10","","","9"
"Upper","26 Nov 2023, 18:32","26 Nov 2023, 19:40","","Face Pull (Cable)","0","","0","normal","20","15","","",""
"Upper","26 Nov 2023, 18:32","26 Nov 2023, 19:40","","Some Odd Machine","","","0","dropset","40","8","","",""
"Cardio","Nov 28, 2023, 6:05 PM","Nov 28, 2023, 6:35 PM","","Cycling","","","0","normal","","","10.5","1800",""
`

describe('parseWorkoutExport: Strong', () => {
  it('reads workouts, set types, units, times and distances', () => {
    const r = parseWorkoutExport(STRONG, 'kg')
    if (!r.ok) throw new Error(r.error)
    expect(r.source).toBe('strong')
    expect(r.unitAssumed).toBe(false)
    expect(r.workouts).toHaveLength(2)
    const push = r.workouts[0]!
    expect(push.name).toBe('Push, heavy')
    expect(push.notes).toBe('Felt good')
    expect(Date.parse(push.finishedAt) - Date.parse(push.startedAt)).toBe(3_900_000)
    const bench = push.exercises[0]!
    expect(bench.sets.map((s) => [s.type, s.weightKg, s.reps, s.rir])).toEqual([
      ['warmup', 40, 10, null],
      ['working', 80, 5, 2],
    ])
    expect(bench.notes).toBe('pause reps')
    expect(push.exercises[1]!.sets[0]).toMatchObject({ reps: null, durationSec: 60 })
    expect(r.workouts[1]!.exercises[0]!.sets[0]).toMatchObject({
      distanceM: 5000,
      durationSec: 1500,
    })
    expect(r.skippedRows).toBe(1)
  })

  it('uses the given unit when the file has none', () => {
    const r = parseWorkoutExport(STRONG_OLD, 'lb')
    if (!r.ok) throw new Error(r.error)
    expect(r.unitAssumed).toBe(true)
    expect(r.workouts[0]!.exercises[0]!.sets[0]!.weightKg).toBeCloseTo(102.06, 1)
    expect(Date.parse(r.workouts[0]!.finishedAt) - Date.parse(r.workouts[0]!.startedAt)).toBe(
      3_900_000,
    )
  })
})

describe('parseWorkoutExport: Hevy', () => {
  it('reads both date styles, set types, supersets and cardio', () => {
    const r = parseWorkoutExport(HEVY, 'kg')
    if (!r.ok) throw new Error(r.error)
    expect(r.source).toBe('hevy')
    const [upper, cardio] = r.workouts
    expect(new Date(upper!.startedAt).getHours()).toBe(18)
    expect(new Date(cardio!.startedAt).getHours()).toBe(18)
    expect(upper!.exercises.map((e) => e.sets.length)).toEqual([2, 1, 1])
    expect(upper!.exercises[0]!.supersetKey).toBeDefined()
    expect(upper!.exercises[0]!.supersetKey).toBe(upper!.exercises[1]!.supersetKey)
    expect(upper!.exercises[2]!.supersetKey).toBeUndefined()
    expect(upper!.exercises[0]!.sets[1]!.rir).toBe(1)
    expect(upper!.exercises[2]!.sets[0]!.type).toBe('drop')
    expect(cardio!.exercises[0]!.sets[0]).toMatchObject({ distanceM: 10500, durationSec: 1800 })
  })

  it('rejects other files', () => {
    expect(parseWorkoutExport('date,weight\n2024-01-01,80', 'kg').ok).toBe(false)
  })
})

describe('matching and guessing', () => {
  it('matches by name, ignoring case and punctuation, then by alias', () => {
    const m = matchExercises(
      ['bench press (barbell)', 'RDL', 'Mystery Move'],
      [
        { id: 'seed-bench-press-barbell', name: 'Bench Press (Barbell)' },
        { id: 'seed-romanian-deadlift-barbell', name: 'Romanian Deadlift (Barbell)' },
      ],
      { 'seed-romanian-deadlift-barbell': ['RDL'] },
    )
    expect([...m.values()]).toEqual([
      'seed-bench-press-barbell',
      'seed-romanian-deadlift-barbell',
      null,
    ])
  })

  it('guesses muscle, equipment and what sets record', () => {
    expect(guessMuscle('Seated Leg Curl (Machine)')).toBe('hamstrings')
    expect(guessMuscle('Spider Curl (Dumbbell)')).toBe('biceps')
    expect(guessEquipment('Landmine Row (Barbell)')).toBe('barbell')
    const s = { type: 'working' as const, weightKg: 0, reps: null, rir: null }
    expect(inferTrack([{ ...s, durationSec: 60, distanceM: null }])).toBe('time')
    expect(inferTrack([{ ...s, durationSec: 600, distanceM: 2000 }])).toBe('cardio')
  })
})
