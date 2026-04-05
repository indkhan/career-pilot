import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { createSession } from '@/lib/agent/session'
import { parseJD } from '@/lib/agent/jd-parser'
import { researchCompany } from '@/lib/agent/researcher'
import { analyseGaps } from '@/lib/agent/gap-analyser'
import { type SessionState, type Profile } from '@/lib/types'

export const runtime = 'nodejs'
export const maxDuration = 30

export async function POST(request: Request) {
  try {
    // 1. Auth check
    const supabase = await createServerSupabaseClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Parse request body
    const body = await request.json()
    const { jobDescription, jdFilePath, cvLanguage = 'English', clLanguage = 'English' } = body

    if (!jobDescription || typeof jobDescription !== 'string' || jobDescription.trim().length < 50) {
      return NextResponse.json(
        { error: 'Please provide a job description of at least 50 characters.' },
        { status: 400 }
      )
    }

    // 3. Fetch user profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    if (profileError || !profile) {
      return NextResponse.json(
        { error: 'Profile not found. Please complete onboarding first.' },
        { status: 404 }
      )
    }

    // 4. Create application row in Postgres
    const { data: application, error: appError } = await supabase
      .from('applications')
      .insert({
        user_id: user.id,
        job_description: jobDescription,
        jd_file_path: jdFilePath ?? null,
        cv_language: cvLanguage,
        cl_language: clLanguage,
        status: 'created',
      })
      .select('id')
      .single()

    if (appError || !application) {
      console.error('[agent/start] Failed to create application:', appError)
      return NextResponse.json({ error: 'Failed to create application' }, { status: 500 })
    }

    const applicationId = application.id
    // Use applicationId as sessionId so URL params are unambiguous throughout the session flow
    const sessionId = applicationId

    // 5. Create Redis session
    const initialSession: SessionState = {
      sessionId,
      applicationId,
      userId: user.id,
      phase: 'CREATED',
      cvLanguage,
      clLanguage,
      jd: null,
      company: null,
      gaps: null,
      tone: null,
      current_section_index: 0,
      agreed_changes: [],
      events: [],
    }
    await createSession(sessionId, initialSession)

    // 6. Phase 1: run JD parse + company research in parallel
    console.log('[agent/start] Starting Phase 1: JD parse + company research…')

    // Parse JD first to get company name, then research in parallel with gap analysis prep
    const jd = await parseJD(jobDescription)

    let company
    try {
      company = await researchCompany(jd.company_name, jd.role_title)
    } catch (e) {
      console.warn('[agent/start] Company research failed, continuing with empty data:', e)
      company = {
        mission: null, product: null, size: null, stage: null,
        tech_culture: [], recent_news: [], values: [], interview_signals: [],
      }
    }

    console.log('[agent/start] JD parsed:', JSON.stringify(jd, null, 2))
    console.log('[agent/start] Company research:', JSON.stringify(company, null, 2))

    // 7. Phase 1c: gap analysis
    const gaps = await analyseGaps(jd, profile as Profile, cvLanguage)
    console.log('[agent/start] Gap analysis:', JSON.stringify(gaps, null, 2))

    // 8. Store all outputs in Postgres
    await supabase
      .from('applications')
      .update({
        job_title: jd.role_title,
        company_name: jd.company_name,
        jd_parsed: jd,
        company_data: company,
        gap_analysis: gaps,
        status: 'briefing',
      })
      .eq('id', applicationId)

    // 9. Update Redis session
    await createSession(sessionId, {
      ...initialSession,
      phase: 'BRIEFING',
      jd,
      company,
      gaps,
    })

    return NextResponse.json({ sessionId, applicationId })
  } catch (error: unknown) {
    console.error('[agent/start] Unhandled error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
