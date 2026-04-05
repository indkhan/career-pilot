'use client'

import { useState } from 'react'
import { Lightbulb, ChevronDown, ChevronUp, X, Check, RotateCcw } from 'lucide-react'
import { computeWordDiff, type DiffToken } from '@/lib/utils/diff'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/utils'

export interface ProposalCardProps {
  section: string
  before: string
  after: string
  reasoning: string
  impact: 'CRITICAL' | 'RECOMMENDED' | 'POLISH'
  keywordsAdded: string[]
  cardIndex: number   // 0-based index of this card
  totalCards: number
  onAccept: () => void
  onReject: () => void
  onOverride: (text: string) => Promise<void>
  isLoading: boolean
}

const IMPACT_VARIANT: Record<string, 'critical' | 'recommended' | 'polish'> = {
  CRITICAL: 'critical',
  RECOMMENDED: 'recommended',
  POLISH: 'polish',
}

function DiffPanel({
  tokens,
  side,
}: {
  tokens: DiffToken[]
  side: 'before' | 'after'
}) {
  const visible = tokens.filter((t) => t.type === 'same' || t.type === (side === 'before' ? 'removed' : 'added'))
  return (
    <div
      className={cn(
        'rounded-lg p-4 text-sm font-mono leading-relaxed',
        side === 'before'
          ? 'border-l-4 border-red-200 bg-red-50/40'
          : 'border-l-4 border-green-200 bg-green-50/40'
      )}
    >
      <p className={cn('text-[10px] font-sans font-semibold uppercase tracking-wider mb-2',
        side === 'before' ? 'text-red-400' : 'text-green-600'
      )}>
        {side === 'before' ? 'Before' : 'After'}
      </p>
      <span>
        {visible.map((token, i) => {
          if (token.type === 'removed') {
            return (
              <span key={i} className="line-through text-red-400 decoration-red-300">
                {token.text}
              </span>
            )
          }
          if (token.type === 'added') {
            return (
              <mark key={i} className="bg-green-100 text-green-800 rounded-sm px-0.5 no-underline">
                {token.text}
              </mark>
            )
          }
          return <span key={i}>{token.text}</span>
        })}
      </span>
    </div>
  )
}

export function ProposalCard({
  section,
  before,
  after,
  reasoning,
  impact,
  keywordsAdded,
  cardIndex,
  totalCards,
  onAccept,
  onReject,
  onOverride,
  isLoading,
}: ProposalCardProps) {
  const [overrideOpen, setOverrideOpen] = useState(false)
  const [overrideText, setOverrideText] = useState('')
  const [overrideLoading, setOverrideLoading] = useState(false)

  const tokens = computeWordDiff(before, after)
  const impactVariant = IMPACT_VARIANT[impact]

  async function handleOverrideSubmit() {
    if (!overrideText.trim()) return
    setOverrideLoading(true)
    await onOverride(overrideText.trim())
    setOverrideLoading(false)
    setOverrideOpen(false)
    setOverrideText('')
  }

  return (
    <div className="animate-slide-up rounded-xl border border-border bg-card shadow-md overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <div className="flex items-center gap-3">
          <Badge variant={impactVariant} className="animate-slide-up-delayed">
            {impact}
          </Badge>
          <h2 className="text-base font-semibold capitalize">{section}</h2>
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">
          {cardIndex + 1} of {totalCards}
        </span>
      </div>

      {/* Content */}
      <div className="p-6 space-y-5">
        {isLoading ? (
          /* Loading skeleton */
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Skeleton className="h-3 w-12" />
                <Skeleton className="h-24 w-full" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-3 w-12" />
                <Skeleton className="h-24 w-full" />
              </div>
            </div>
            <Skeleton className="h-20 w-full" />
            <div className="flex gap-2">
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-6 w-24" />
            </div>
          </div>
        ) : (
          <>
            {/* Diff panels */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <DiffPanel tokens={tokens} side="before" />
              <DiffPanel tokens={tokens} side="after" />
            </div>

            {/* Reasoning */}
            <div className="flex gap-3 rounded-lg bg-amber-50 border border-amber-100 p-4">
              <Lightbulb className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-sm leading-relaxed text-foreground">{reasoning}</p>
            </div>

            {/* Keywords */}
            {keywordsAdded.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground font-medium">Keywords added:</span>
                {keywordsAdded.map((kw) => (
                  <Badge key={kw} variant="keyword">{kw}</Badge>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Actions */}
      <div className="px-6 pb-5 space-y-3">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={isLoading}
            onClick={onReject}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
            Reject
          </Button>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => setOverrideOpen((o) => !o)}
            className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors disabled:opacity-50 ml-1"
          >
            Change this {overrideOpen ? <ChevronUp className="inline h-3 w-3" /> : <ChevronDown className="inline h-3 w-3" />}
          </button>

          <div className="flex-1" />

          <Button
            variant="primary"
            size="sm"
            disabled={isLoading}
            onClick={onAccept}
          >
            <Check className="h-3.5 w-3.5" />
            Accept
          </Button>
        </div>

        {/* Override panel — slides in/out */}
        <div
          className={cn(
            'overflow-hidden transition-all duration-300',
            overrideOpen ? 'max-h-56 opacity-100' : 'max-h-0 opacity-0'
          )}
        >
          <div className="pt-1 space-y-2">
            <textarea
              rows={3}
              value={overrideText}
              onChange={(e) => setOverrideText(e.target.value)}
              placeholder="Tell me what to do differently — e.g. 'keep the Python mention' or 'make it shorter' or 'use the word ownership'"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <div className="flex items-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                loading={overrideLoading}
                disabled={!overrideText.trim()}
                onClick={handleOverrideSubmit}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Re-draft
              </Button>
              <button
                type="button"
                onClick={() => { setOverrideOpen(false); setOverrideText('') }}
                className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
