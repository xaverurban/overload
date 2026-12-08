import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'

/** All weigh-ins (date ascending) and waist measurements, live. */
export function useBodyData() {
  return useLiveQuery(async () => {
    const [weights, waist] = await Promise.all([
      db.bodyWeights.orderBy('date').toArray(),
      db.measurements.where('[type+date]').between(['waist', ''], ['waist', '￿']).toArray(),
    ])
    return { weights, waist }
  }, [])
}
