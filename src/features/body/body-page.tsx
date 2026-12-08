import { Scale } from 'lucide-react'
import { PageHeader } from '@/components/shared/page-header'
import { EmptyState } from '@/components/shared/empty-state'

export default function BodyPage() {
  return (
    <>
      <PageHeader title="Body" />
      <div className="px-4">
        <EmptyState
          icon={Scale}
          title="Log your first weigh-in"
          body="A daily weigh-in builds a trend line that shows where you're really heading."
        />
      </div>
    </>
  )
}
