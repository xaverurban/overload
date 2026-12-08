import { LineChart } from 'lucide-react'
import { PageHeader } from '@/components/shared/page-header'
import { EmptyState } from '@/components/shared/empty-state'

export default function ProgressPage() {
  return (
    <>
      <PageHeader title="Progress" />
      <div className="px-4">
        <EmptyState
          icon={LineChart}
          title="Your trends start here"
          body="Log a couple of workouts and your volume, PRs and consistency show up here."
        />
      </div>
    </>
  )
}
