import trophy from '@/assets/3d/trophy.webp?no-inline'
import fire from '@/assets/3d/fire.webp?no-inline'
import lifter from '@/assets/3d/lifter.webp?no-inline'
import medal from '@/assets/3d/medal.webp?no-inline'

/** 3D artwork for big moments (Fluent Emoji by Microsoft, MIT licence; see public/licenses.txt). */
export const ART_3D = { trophy, fire, lifter, medal } as const
export type Art3DName = keyof typeof ART_3D
