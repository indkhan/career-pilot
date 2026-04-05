export const dynamic = 'force-dynamic'

import { createServerSupabaseClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { type JDData, type CompanyData, type GapData } from '@/lib/types'

interface Props {
  params: Promise<{ id: string }>
}

export default async function BriefPage({ params }: Props) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: app } = await supabase
    .from('applications')
    .select('*')
    .eq('id', id)
    .eq('user_id', user!.id)
    .single()

  if (!app) notFound()

  const jd = app.jd_parsed as JDData | null
  const company = app.company_data as CompanyData | null
  const gaps = app.gap_analysis as GapData | null

  return (
    <div className="p-8 max-w-3xl space-y-8">
      <div>
        <p className="text-sm text-muted-foreground">Intelligence brief</p>
        <h1 className="text-2xl font-bold mt-1">
          {jd?.role_title ?? 'Role'} at {jd?.company_name ?? app.company_name ?? 'Company'}
        </h1>
      </div>

      {/* JD Summary */}
      {jd && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Role overview</h2>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <Chip label="Seniority" value={jd.seniority} />
            <Chip label="Employment" value={jd.employment_type} />
            <Chip label="Domain" value={jd.domain} />
            <Chip label="Location" value={jd.location ?? (jd.remote ? 'Remote' : '—')} />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Required skills</p>
            <div className="flex flex-wrap gap-1.5">
              {jd.required_skills.map((s) => (
                <span key={s} className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">{s}</span>
              ))}
            </div>
          </div>
          {jd.preferred_skills.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Nice to have</p>
              <div className="flex flex-wrap gap-1.5">
                {jd.preferred_skills.map((s) => (
                  <span key={s} className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">{s}</span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Company intel */}
      {company && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Company intelligence</h2>
          {company.mission && (
            <div className="bg-muted rounded-lg p-4 text-sm">
              <p className="font-medium mb-1">Mission</p>
              <p className="text-muted-foreground">{company.mission}</p>
            </div>
          )}
          {company.values.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Values</p>
              <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                {company.values.map((v) => <li key={v}>{v}</li>)}
              </ul>
            </div>
          )}
          {company.interview_signals.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">What they look for</p>
              <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                {company.interview_signals.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Gap analysis */}
      {gaps && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Gap analysis</h2>
          {gaps.missing_keywords.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-destructive">Missing keywords</p>
              <div className="flex flex-wrap gap-1.5">
                {gaps.missing_keywords.map((k) => (
                  <span key={k} className="text-xs bg-destructive/10 text-destructive px-2 py-0.5 rounded-full">{k}</span>
                ))}
              </div>
            </div>
          )}
          {gaps.undersold_strengths.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-green-700">Undersold strengths</p>
              <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                {gaps.undersold_strengths.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </div>
          )}
          {gaps.sections_to_rewrite.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Sections to improve</p>
              <div className="flex gap-2">
                {gaps.sections_to_rewrite.map((s) => (
                  <span key={s} className="text-xs bg-yellow-50 text-yellow-700 border border-yellow-200 px-2.5 py-1 rounded-full capitalize">{s}</span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* CTA */}
      <div className="pt-2">
        <Link
          href={`/session/${id}/negotiate`}
          className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors"
        >
          Looks good — start tailoring →
        </Link>
      </div>
    </div>
  )
}

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-muted rounded-md px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-medium capitalize">{value}</p>
    </div>
  )
}
