'use client'

import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { DEFAULT_AI_PROMPTS } from '@/lib/constants'
import type { AIPrompts } from '@/types'
import { RotateCcw } from 'lucide-react'

interface Props {
  prompts: AIPrompts
  onChange: (prompts: AIPrompts) => void
}

const PROMPT_FIELDS: { key: keyof AIPrompts; label: string }[] = [
  { key: 'cvAnalysis', label: 'CV Analysis Prompt' },
  { key: 'coverLetter', label: 'Cover Letter Prompt' },
  { key: 'emailDraft', label: 'Email Draft Prompt' },
]

export function AIPromptsSection({ prompts, onChange }: Props) {
  const update = (key: keyof AIPrompts, value: string) => {
    onChange({ ...prompts, [key]: value })
  }

  const reset = (key: keyof AIPrompts) => {
    onChange({ ...prompts, [key]: DEFAULT_AI_PROMPTS[key] })
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Customise how the AI approaches each document. Changes apply to all future applications.
      </p>
      {PROMPT_FIELDS.map(({ key, label }) => (
        <div key={key} className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>{label}</Label>
            <Button size="sm" variant="ghost" onClick={() => reset(key)}>
              <RotateCcw className="h-3.5 w-3.5 mr-1" /> Reset to default
            </Button>
          </div>
          <Textarea
            value={prompts[key]}
            onChange={(e) => update(key, e.target.value)}
            rows={5}
            className="font-mono text-sm"
          />
        </div>
      ))}
    </div>
  )
}
