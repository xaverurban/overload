/** What the Train screen knows when it picks a line. */
export interface MotivationContext {
  totalWorkouts: number
  thisWeek: number
  weeklyGoal: number
  /** Consecutive weeks on goal. */
  streak: number
  /** Days since the last finished workout; null if none yet. */
  daysSinceLast: number | null
  hour: number
}

export type Situation =
  | 'first'
  | 'today'
  | 'comeback'
  | 'goal-hit'
  | 'one-to-go'
  | 'streak'
  | 'morning'
  | 'evening'
  | 'general'

/** Original lines, grouped by situation. Short enough to read between sets. */
export const LINES: Record<Situation, readonly string[]> = {
  first: [
    'Day one. Everything after this is progress.',
    'The first log is the hardest one to write.',
    'Start light, log honestly, add a little next time.',
    "You can't beat last time until there is a last time.",
  ],
  today: [
    'Already trained today. Food and sleep do the rest.',
    'Work done. Recovery is where it turns into strength.',
    'Session banked. Go eat something good.',
    'Two-a-days are optional. Rest days are not.',
  ],
  comeback: [
    'The bar weighs the same as you left it. Pick it up.',
    "Back after a break. Go lighter than you think; you'll be back fast.",
    'Missed weeks happen. Missed restarts are the problem.',
    'Any session beats the perfect plan you skip.',
    'Muscle remembers. Show up and remind it.',
  ],
  'goal-hit': [
    'Weekly goal done. Anything else is a bonus.',
    'Target hit. Rest well; it counts as training.',
    "Goal met. Next week's you says thanks.",
    'That is the week done right.',
  ],
  'one-to-go': [
    'One more session and the week is yours.',
    'One to go. Keep the streak alive.',
    'Last one for the week. Make it a good one.',
    'One workout away from a full week.',
  ],
  streak: [
    'Streak going. Consistency beats intensity.',
    'Week after week. This is how strong gets built.',
    "Don't break the chain. Just do the next set.",
    'Showing up is the program. You keep showing up.',
  ],
  morning: [
    'Morning lift, clear head for the rest of the day.',
    'Early session, done before the excuses wake up.',
    'Coffee, warm-up, first set. In that order.',
    'Beat yesterday by one rep. That is the whole job.',
  ],
  evening: [
    'Leave the day at the door. Load the bar.',
    'Evening session. Lift the stress off your shoulders.',
    'Late is fine. Skipping is the only bad time.',
    'Close the day with a good set.',
  ],
  general: [
    'Add a rep or add a little weight. That is progressive overload.',
    'Small jumps, every week, for a long time.',
    'Good form today means heavier weights next month.',
    'Log it. What gets measured gets lifted.',
    'Rest the full time. Strength likes patience.',
    'Leave one or two reps in the tank; come back stronger.',
    'Boring and consistent wins.',
    'Strong is a habit, not a mood.',
  ],
}

/** The most specific situation that applies, in priority order. */
export function situationFor(c: MotivationContext): Situation {
  if (c.totalWorkouts === 0) return 'first'
  if (c.daysSinceLast === 0) return 'today'
  if (c.daysSinceLast !== null && c.daysSinceLast >= 10) return 'comeback'
  if (c.thisWeek >= c.weeklyGoal) return 'goal-hit'
  if (c.weeklyGoal - c.thisWeek === 1) return 'one-to-go'
  if (c.streak >= 3) return 'streak'
  if (c.hour >= 5 && c.hour < 11) return 'morning'
  if (c.hour >= 18) return 'evening'
  return 'general'
}

/**
 * Picks a line for the situation. `seed` (e.g. the day number) keeps the line steady for the
 * day instead of changing on every render.
 */
export function motivationLine(c: MotivationContext, seed: number): string {
  const pool = LINES[situationFor(c)]
  return pool[Math.abs(Math.floor(seed)) % pool.length]!
}

/** Days since the epoch in local time: a stable per-day seed. */
export function daySeed(d: Date): number {
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000)
}
