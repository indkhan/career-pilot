'use client'

import { Briefcase, MessageCircle, Code2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export type ToneValue = 'formal' | 'conversational' | 'technical'

interface ToneOption {
  value: ToneValue
  label: string
  description: string
  Icon: React.ComponentType<{ className?: string }>
}

const TONES: ToneOption[] = [
  {
    value: 'formal',
    label: 'Formal',
    description: 'Professional and precise',
    Icon: Briefcase,
  },
  {
    value: 'conversational',
    label: 'Conversational',
    description: 'Warm and direct',
    Icon: MessageCircle,
  },
  {
    value: 'technical',
    label: 'Technical',
    description: 'Jargon-fluent',
    Icon: Code2,
  },
]

interface ToneSelectorProps {
  value: ToneValue | null
  onChange: (value: ToneValue) => void
  disabled?: boolean
}

export function ToneSelector({ value, onChange, disabled }: ToneSelectorProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {TONES.map(({ value: toneValue, label, description, Icon }) => {
        const selected = value === toneValue
        return (
          <button
            key={toneValue}
            type="button"
            disabled={disabled}
            onClick={() => onChange(toneValue)}
            className={cn(
              'flex flex-col items-center gap-3 rounded-xl border-2 p-5 text-center transition-all duration-200',
              'hover:border-primary/50 hover:bg-muted/50',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              selected
                ? 'border-primary bg-primary/5 shadow-sm'
                : 'border-border bg-card'
            )}
          >
            <div
              className={cn(
                'flex h-11 w-11 items-center justify-center rounded-full transition-colors',
                selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              )}
            >
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <p className={cn('font-semibold text-sm', selected && 'text-primary')}>{label}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
            </div>
          </button>
        )
      })}
    </div>
  )
}
