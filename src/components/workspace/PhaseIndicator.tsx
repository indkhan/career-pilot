'use client'

import type { WorkflowPhase, DocumentToggles } from '@/types'

interface Props {
  phase: WorkflowPhase
  toggles: DocumentToggles
}

type StepKey = 'cv' | 'cl' | 'email'

const STEPS: { key: StepKey; label: string; phases: WorkflowPhase[] }[] = [
  { key: 'cv', label: 'CV', phases: ['cv_chat', 'cv_generating', 'cv_done'] },
  { key: 'cl', label: 'Cover Letter', phases: ['cl_chat', 'cl_generating', 'cl_done'] },
  { key: 'email', label: 'Email', phases: ['email_chat', 'email_done'] },
]

function getStepStatus(step: typeof STEPS[0], currentPhase: WorkflowPhase, toggles: DocumentToggles) {
  if (!toggles[step.key === 'cl' ? 'coverLetter' : step.key]) return 'skipped'
  if (step.phases.includes(currentPhase)) return 'active'

  const allPhases: WorkflowPhase[] = ['jd_input', 'cv_chat', 'cv_generating', 'cv_done', 'cl_chat', 'cl_generating', 'cl_done', 'email_chat', 'email_done', 'complete']
  const currentIdx = allPhases.indexOf(currentPhase)
  const stepLastIdx = Math.max(...step.phases.map((p) => allPhases.indexOf(p)))
  return currentIdx > stepLastIdx ? 'done' : 'pending'
}

export function PhaseIndicator({ phase, toggles }: Props) {
  if (phase === 'idle' || phase === 'jd_input') return null

  return (
    <div className="flex items-center gap-2 text-xs">
      {STEPS.map((step, i) => {
        const status = getStepStatus(step, phase, toggles)
        if (status === 'skipped') return null
        return (
          <div key={step.key} className="flex items-center gap-2">
            {i > 0 && <div className="w-4 h-px bg-border" />}
            <span className={`px-2 py-0.5 rounded-full font-medium ${
              status === 'active' ? 'bg-primary text-primary-foreground' :
              status === 'done' ? 'bg-green-100 text-green-700' :
              'bg-muted text-muted-foreground'
            }`}>
              {status === 'done' ? '✓ ' : ''}{step.label}
            </span>
          </div>
        )
      })}
    </div>
  )
}
