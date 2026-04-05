import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { getSession, updateSession } from '@/lib/agent/session'
import { MOCK_PROPOSALS } from '@/lib/mock/negotiation'
import type { AgreedChange, SectionName } from '@/lib/types'

export const runtime = 'nodejs'

/**
 * Handles user response to a proposal: accept | reject | override.
 *
 * Sprint 3: override returns mock re-drafted text (same mock proposal).
 * Sprint 4: override will call redraftWithOverride() via proposer.ts.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { applicationId, sectionIndex, action, overrideText } = body

    if (!applicationId || sectionIndex === undefined || !action) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    if (!['accept', 'reject', 'override'].includes(action)) {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }

    const idx = Number(sectionIndex)

    // For override: return mock re-draft (Sprint 4 will call AI here)
    if (action === 'override') {
      const mockProposal = MOCK_PROPOSALS[idx]
      // Sprint 4: call redraftWithOverride(originalProposal, overrideText, session)
      return NextResponse.json({
        ok: true,
        redraftedProposal: {
          section: mockProposal.section,
          before: mockProposal.before,
          after: mockProposal.after,
          reasoning: mockProposal.reasoning,
          impact: mockProposal.impact,
          keywordsAdded: mockProposal.keywordsAdded,
        },
      })
    }

    // accept or reject: update session agreed_changes
    const session = await getSession(applicationId)
    if (session && session.userId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    if (session) {
      const mockProposal = MOCK_PROPOSALS[idx]
      const finalText = action === 'accept' ? mockProposal.after : mockProposal.before

      const sectionKey = mockProposal.section.toLowerCase().replace('professional ', '') as SectionName
      const newChange: AgreedChange = {
        section: sectionKey,
        final_text: finalText,
        impact: mockProposal.impact,
      }

      const isLastSection = idx >= MOCK_PROPOSALS.length - 1
      const newPhase = isLastSection ? 'NEGOTIATION_SUMMARY' : 'NEGOTIATING'

      await updateSession(applicationId, {
        agreed_changes: [...(session.agreed_changes ?? []), newChange],
        current_section_index: idx + 1,
        phase: newPhase,
      })
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[agent/respond]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
