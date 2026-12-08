import { Link } from 'react-router'
import { Compass } from 'lucide-react'
import { EmptyState } from '@/components/shared/empty-state'
import { buttonVariants } from '@/components/ui/button'

export default function NotFound() {
  return (
    <div className="px-4 pt-16">
      <EmptyState
        icon={Compass}
        title="Nothing here"
        body="That page doesn't exist. Back to the bar."
        action={
          <Link to="/train" className={buttonVariants()}>
            Go to Train
          </Link>
        }
      />
    </div>
  )
}
