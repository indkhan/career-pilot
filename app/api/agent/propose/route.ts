import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { MOCK_PROPOSALS } from '@/lib/mock/negotiation'

export const runtime = 'nodejs'

/**
 * Sprint 3: returns mock proposal data by section index.
 * Sprint 4: will call proposer.ts with real AI.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { applicationId, sectionIndex } = body

    if (!applicationId || sectionIndex === undefined) {
      return NextResponse.json({ error: 'Missing applicationId or sectionIndex' }, { status: 400 })
    }

    const idx = Number(sectionIndex)
    if (idx < 0 || idx >= MOCK_PROPOSALS.length) {
      return NextResponse.json({ error: 'Section index out of range' }, { status: 400 })
    }

    const proposal = MOCK_PROPOSALS[idx]

    return NextResponse.json({
      section: proposal.section,
      before: proposal.before,
      after: proposal.after,
      reasoning: proposal.reasoning,
      impact: proposal.impact,
      keywordsAdded: proposal.keywordsAdded,
    })
  } catch (error) {
    console.error('[agent/propose]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
