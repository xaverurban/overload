import { Dumbbell } from 'lucide-react'
import { PageHeader } from '@/components/shared/page-header'
import { EmptyState } from '@/components/shared/empty-state'
import { greeting } from '@/lib/greeting'

export default function TrainHome() {
  return (
    <>
      <PageHeader subtitle={greeting(new Date())} title="Train" />
      <div className="px-4">
        <EmptyState
          icon={Dumbbell}
          title="Build your first template"
          body="Templates hold the exercises you repeat. One tap and the whole workout is loaded."
        />
      </div>
    </>
  )
}
