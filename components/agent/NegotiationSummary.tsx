'use client'

import { CheckCircle2, XCircle, RefreshCw, FileText, Layers, Wrench, FolderOpen, ArrowRight } from 'lucide-react'
import { type AgreedChange, type ImpactLevel } from '@/lib/types'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'

interface NegotiationSummaryProps {
  changes: { section: string; finalText: string; impact: ImpactLevel; accepted: boolean }[]
  tone: 'formal' | 'conversational' | 'technical'
  applicationId: string
  onGenerate: () => void
  isGenerating: boolean
}

const SECTION_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'Professional Summary': FileText,
  'Experience': Layers,
  'Skills': Wrench,
  'Projects': FolderOpen,
}

const TONE_LABELS: Record<string, string> = {
  formal: 'Formal — professional and precise',
  conversational: 'Conversational — warm and direct',
  technical: 'Technical — jargon-fluent',
}

const IMPACT_VARIANT: Record<ImpactLevel, 'critical' | 'recommended' | 'polish'> = {
  CRITICAL: 'critical',
  RECOMMENDED: 'recommended',
  POLISH: 'polish',
}

export function NegotiationSummary({
  changes,
  tone,
  onGenerate,
  isGenerating,
}: NegotiationSummaryProps) {
  const accepted = changes.filter((c) => c.accepted)
  const rejected = changes.filter((c) => !c.accepted)

  return (
    <div className="animate-slide-up space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold tracking-tight">Negotiation complete</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {accepted.length} of {changes.length} changes accepted · Tone:{' '}
          <span className="text-foreground">{TONE_LABELS[tone]}</span>
        </p>
      </div>

      {/* Changes list */}
      <div className="rounded-xl border border-border overflow-hidden divide-y divide-border">
        {changes.map((change, i) => {
          const Icon = SECTION_ICONS[change.section] ?? FileText
          return (
            <div key={i} className="flex items-center gap-4 px-5 py-4 bg-card">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted shrink-0">
                <Icon className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium capitalize">{change.section}</p>
                <p className="text-xs text-muted-foreground mt-0.5 truncate">{change.finalText}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge variant={IMPACT_VARIANT[change.impact]}>{change.impact}</Badge>
                {change.accepted ? (
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                ) : (
                  <XCircle className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-green-50 border border-green-100 p-4 text-center">
          <p className="text-2xl font-bold text-green-700">{accepted.length}</p>
          <p className="text-xs text-green-600 mt-0.5">Changes accepted</p>
        </div>
        <div className="rounded-lg bg-muted border border-border p-4 text-center">
          <p className="text-2xl font-bold text-muted-foreground">{rejected.length}</p>
          <p className="text-xs text-muted-foreground mt-0.5">Kept original</p>
        </div>
      </div>

      {/* CTA */}
      <div className="pt-2">
        <Button
          variant="primary"
          size="lg"
          loading={isGenerating}
          onClick={onGenerate}
          className="w-full sm:w-auto"
        >
          Generate my CV
          <ArrowRight className="h-4 w-4" />
        </Button>
        <p className="text-xs text-muted-foreground mt-2">
          Uses 1 of your monthly generation credits
        </p>
      </div>
    </div>
  )
}
