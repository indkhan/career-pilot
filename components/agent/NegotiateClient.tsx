'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { ToneSelector, type ToneValue } from '@/components/agent/ToneSelector'
import { ProposalCard } from '@/components/agent/ProposalCard'
import { NegotiationSummary } from '@/components/agent/NegotiationSummary'
import { Progress } from '@/components/ui/Progress'
import { Button } from '@/components/ui/Button'
import { MOCK_PROPOSALS } from '@/lib/mock/negotiation'
import type { ImpactLevel } from '@/lib/types'

type FlowPhase = 'tone' | 'negotiating' | 'summary'

interface AgreedEntry {
  section: string
  finalText: string
  impact: ImpactLevel
  accepted: boolean
}

interface NegotiateClientProps {
  applicationId: string
  jobTitle: string
  companyName: string
}

export function NegotiateClient({ applicationId, jobTitle, companyName }: NegotiateClientProps) {
  const router = useRouter()
  const [flowPhase, setFlowPhase] = useState<FlowPhase>('tone')
  const [tone, setTone] = useState<ToneValue | null>(null)
  const [toneLoading, setToneLoading] = useState(false)

  // Mutable copy of proposals so override can update `after` text in-place
  const [proposals, setProposals] = useState(MOCK_PROPOSALS)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [cardLoading, setCardLoading] = useState(false)
  const [agreedChanges, setAgreedChanges] = useState<AgreedEntry[]>([])
  const [summaryLoading, setSummaryLoading] = useState(false)

  async function handleSetTone() {
    if (!tone) return
    setToneLoading(true)
    try {
      await fetch('/api/agent/set-tone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationId, tone }),
      })
    } catch {
      // Best-effort: continue even if API fails (mock mode)
    } finally {
      setToneLoading(false)
      setFlowPhase('negotiating')
    }
  }

  function advance(accepted: boolean, finalText: string) {
    const current = proposals[currentIndex]
    setAgreedChanges((prev) => [
      ...prev,
      {
        section: current.section,
        finalText,
        impact: current.impact,
        accepted,
      },
    ])
    if (currentIndex + 1 >= proposals.length) {
      setFlowPhase('summary')
    } else {
      setCurrentIndex((i) => i + 1)
    }
  }

  const handleAccept = useCallback(async () => {
    setCardLoading(true)
    try {
      await fetch('/api/agent/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationId, sectionIndex: currentIndex, action: 'accept' }),
      })
    } catch {
      // Best-effort
    } finally {
      setCardLoading(false)
      advance(true, proposals[currentIndex].after)
    }
  }, [currentIndex, proposals, applicationId])

  const handleReject = useCallback(async () => {
    setCardLoading(true)
    try {
      await fetch('/api/agent/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationId, sectionIndex: currentIndex, action: 'reject' }),
      })
    } catch {
      // Best-effort
    } finally {
      setCardLoading(false)
      advance(false, proposals[currentIndex].before)
    }
  }, [currentIndex, proposals, applicationId])

  const handleOverride = useCallback(async (overrideText: string) => {
    setCardLoading(true)
    try {
      const res = await fetch('/api/agent/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationId, sectionIndex: currentIndex, action: 'override', overrideText }),
      })
      if (res.ok) {
        const data = await res.json()
        if (data.redraftedProposal) {
          // Update the current proposal's `after` with the re-drafted text
          setProposals((prev) => {
            const updated = [...prev]
            updated[currentIndex] = { ...updated[currentIndex], after: data.redraftedProposal.after }
            return updated
          })
        }
      }
    } catch {
      // Best-effort
    } finally {
      setCardLoading(false)
    }
  }, [currentIndex, applicationId])

  async function handleGenerate() {
    setSummaryLoading(true)
    // Sprint 4 will wire this to /api/generate
    // For now, navigate to done stub
    router.push(`/session/${applicationId}/done`)
  }

  const progressValue = flowPhase === 'negotiating'
    ? ((currentIndex) / proposals.length) * 100
    : flowPhase === 'summary' ? 100 : 0

  return (
    <div className="p-6 sm:p-8 max-w-3xl space-y-6">
      {/* Page header */}
      <div className="space-y-3">
        <Link
          href={`/session/${applicationId}/brief`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to brief
        </Link>
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
            CV Tailoring
          </p>
          <h1 className="text-2xl font-bold tracking-tight mt-0.5">
            {jobTitle} at {companyName}
          </h1>
        </div>
        {flowPhase === 'negotiating' && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Section {currentIndex + 1} of {proposals.length}</span>
              <span>{Math.round(progressValue)}% complete</span>
            </div>
            <Progress value={progressValue} />
          </div>
        )}
      </div>

      {/* ── Phase: tone selection ── */}
      {flowPhase === 'tone' && (
        <div className="animate-slide-up space-y-5">
          <div>
            <h2 className="text-lg font-semibold">Choose your tone</h2>
            <p className="text-sm text-muted-foreground mt-1">
              This sets the voice for every section of your CV.
            </p>
          </div>
          <ToneSelector value={tone} onChange={setTone} disabled={toneLoading} />
          <Button
            variant="primary"
            size="lg"
            loading={toneLoading}
            disabled={!tone}
            onClick={handleSetTone}
          >
            Continue
          </Button>
        </div>
      )}

      {/* ── Phase: proposal cards ── */}
      {flowPhase === 'negotiating' && (
        <ProposalCard
          key={currentIndex}
          section={proposals[currentIndex].section}
          before={proposals[currentIndex].before}
          after={proposals[currentIndex].after}
          reasoning={proposals[currentIndex].reasoning}
          impact={proposals[currentIndex].impact}
          keywordsAdded={proposals[currentIndex].keywordsAdded}
          cardIndex={currentIndex}
          totalCards={proposals.length}
          onAccept={handleAccept}
          onReject={handleReject}
          onOverride={handleOverride}
          isLoading={cardLoading}
        />
      )}

      {/* ── Phase: summary ── */}
      {flowPhase === 'summary' && tone && (
        <NegotiationSummary
          changes={agreedChanges}
          tone={tone}
          applicationId={applicationId}
          onGenerate={handleGenerate}
          isGenerating={summaryLoading}
        />
      )}
    </div>
  )
}
