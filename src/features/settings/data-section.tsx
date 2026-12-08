import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/alert-dialog'
import { loadDemoData } from '@/db/demo'
import { Section } from './section'

/** Demo data is a dev/preview tool: shown in dev builds or with ?demo in the URL. */
const showDemo = import.meta.env.DEV || new URLSearchParams(location.search).has('demo')

export function DataSection() {
  const navigate = useNavigate()
  const [confirmDemo, setConfirmDemo] = useState(false)
  if (!showDemo) return null
  return (
    <Section title="Data">
      <div className="p-3">
        <Button variant="secondary" className="w-full" onClick={() => setConfirmDemo(true)}>
          Load demo data
        </Button>
      </div>
      <ConfirmDialog
        open={confirmDemo}
        onOpenChange={setConfirmDemo}
        title="Load demo data?"
        description="This replaces your workouts, templates and weigh-ins with 16 weeks of sample data."
        confirmLabel="Load demo"
        destructive
        onConfirm={async () => {
          await loadDemoData()
          toast.success('Demo data loaded')
          navigate('/progress')
        }}
      />
    </Section>
  )
}
