import { planTemplates, type StarterPlan } from '@/lib/starter-plans'
import { db, recordDeletions } from './db'
import type { Template, TemplateExercise } from './types'
import { newId, nowIso } from '@/lib/ids'

export const TEMPLATE_COLOURS = [
  '#c6f432',
  '#f97316',
  '#38bdf8',
  '#a78bfa',
  '#f472b6',
  '#facc15',
  '#34d399',
  '#f87171',
] as const

export const TEMPLATE_EMOJIS = [
  '💪',
  '🏋️',
  '🦵',
  '🔥',
  '⚡',
  '🎯',
  '🦍',
  '🚀',
  '🧱',
  '🐂',
  '🌊',
  '⭐',
] as const

export interface TemplateInput {
  name: string
  colour: string
  emoji?: string
  exercises: TemplateExercise[]
}

function normalise(exercises: TemplateExercise[]): TemplateExercise[] {
  return exercises.map((e, i) => ({ ...e, order: i }))
}

export async function createTemplate(input: TemplateInput): Promise<string> {
  const now = nowIso()
  const id = newId()
  await db.templates.add({
    id,
    name: input.name.trim() || 'Untitled',
    colour: input.colour,
    emoji: input.emoji,
    exercises: normalise(input.exercises),
    createdAt: now,
    updatedAt: now,
  })
  return id
}

/**
 * Adds a starter plan's templates in one go. Creation times are a millisecond apart so the
 * plan's order is kept (it decides which one is "up next" first).
 */
export async function addTemplates(inputs: TemplateInput[]): Promise<string[]> {
  const base = Date.now()
  const rows = inputs.map((input, i) => {
    const at = new Date(base + i).toISOString()
    return {
      id: newId(),
      name: input.name.trim() || 'Untitled',
      colour: input.colour,
      emoji: input.emoji,
      exercises: normalise(input.exercises),
      createdAt: at,
      updatedAt: at,
    }
  })
  await db.templates.bulkAdd(rows)
  return rows.map((r) => r.id)
}

/** Adds a starter plan's workouts as templates. */
export async function addStarterPlan(plan: StarterPlan): Promise<string[]> {
  return addTemplates(planTemplates(plan))
}

export async function updateTemplate(id: string, input: TemplateInput): Promise<void> {
  await db.templates.update(id, {
    name: input.name.trim() || 'Untitled',
    colour: input.colour,
    emoji: input.emoji,
    exercises: normalise(input.exercises),
    updatedAt: nowIso(),
  })
}

export async function duplicateTemplate(id: string): Promise<string | null> {
  const t = await db.templates.get(id)
  if (!t) return null
  return createTemplate({
    name: `${t.name} (copy)`,
    colour: t.colour,
    emoji: t.emoji,
    exercises: t.exercises,
  })
}

/** Deleting a template leaves past workouts alone; they just lose the link. */
export async function deleteTemplate(id: string): Promise<void> {
  await db.transaction('rw', db.templates, db.deletions, async () => {
    await db.templates.delete(id)
    await recordDeletions('templates', [id])
  })
}

export async function getTemplate(id: string): Promise<Template | undefined> {
  return db.templates.get(id)
}
