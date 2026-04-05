'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface ConfirmBriefButtonProps {
  applicationId: string
}

export function ConfirmBriefButton({ applicationId }: ConfirmBriefButtonProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleClick() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/agent/confirm-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationId }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error ?? 'Something went wrong')
      }
      router.push(`/session/${applicationId}/negotiate`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
      setLoading(false)
    }
  }

  return (
    <div className="space-y-2">
      <Button
        variant="primary"
        size="lg"
        loading={loading}
        onClick={handleClick}
      >
        Looks good — start tailoring
        <ArrowRight className="h-4 w-4" />
      </Button>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  )
}
