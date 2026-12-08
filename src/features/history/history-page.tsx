import { History } from 'lucide-react'
import { PageHeader } from '@/components/shared/page-header'
import { EmptyState } from '@/components/shared/empty-state'

export default function HistoryPage() {
  return (
    <>
      <PageHeader title="History" />
      <div className="px-4">
        <EmptyState
          icon={History}
          title="No sessions yet"
          body="Every workout you finish lands here, newest first."
        />
      </div>
    </>
  )
}
