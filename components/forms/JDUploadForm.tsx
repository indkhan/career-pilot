'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'

const LANGUAGES = [
  'English', 'French', 'German', 'Spanish', 'Italian', 'Portuguese',
  'Dutch', 'Arabic', 'Mandarin', 'Japanese', 'Korean', 'Russian',
  'Polish', 'Turkish', 'Swedish', 'Norwegian', 'Danish', 'Finnish',
]

export default function JDUploadForm() {
  const [jdText, setJdText] = useState('')
  const [cvLanguage, setCvLanguage] = useState('English')
  const [clLanguage, setClLanguage] = useState('English')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!jdText.trim()) {
      setError('Please paste a job description.')
      return
    }
    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/agent/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobDescription: jdText, cvLanguage, clLanguage }),
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error ?? `Error ${res.status}`)
      }

      const { sessionId } = await res.json()
      router.push(`/session/${sessionId}/brief`)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-1.5">
        <label className="text-sm font-medium">Job description *</label>
        <textarea
          value={jdText}
          onChange={(e) => setJdText(e.target.value)}
          rows={14}
          placeholder="Paste the full job description here…"
          className={cn(
            'w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm',
            'ring-offset-background placeholder:text-muted-foreground',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
            'resize-none'
          )}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">CV language</label>
          <select
            value={cvLanguage}
            onChange={(e) => setCvLanguage(e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Cover letter language</label>
          <select
            value={clLanguage}
            onChange={(e) => setClLanguage(e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
          </select>
        </div>
      </div>

      {error && (
        <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-md">{error}</p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full inline-flex items-center justify-center rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors disabled:opacity-50"
      >
        {loading ? (
          <span className="flex items-center gap-2">
            <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Analysing job description…
          </span>
        ) : (
          'Analyse &amp; tailor my CV →'
        )}
      </button>

      <p className="text-xs text-center text-muted-foreground">
        This uses 1 of your monthly generation credits.
      </p>
    </form>
  )
}
