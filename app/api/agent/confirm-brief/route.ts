import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { getSession, updateSession } from '@/lib/agent/session'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { applicationId } = body
    if (!applicationId) {
      return NextResponse.json({ error: 'Missing applicationId' }, { status: 400 })
    }

    // applicationId === sessionId (after the fix in agent/start)
    const session = await getSession(applicationId)
    if (!session) {
      // Session may have expired — allow transition anyway via DB
      await supabase
        .from('applications')
        .update({ status: 'negotiating' })
        .eq('id', applicationId)
        .eq('user_id', user.id)
      return NextResponse.json({ ok: true })
    }

    if (session.userId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    await Promise.all([
      updateSession(applicationId, { phase: 'TONE_SELECTION' }),
      supabase
        .from('applications')
        .update({ status: 'negotiating' })
        .eq('id', applicationId)
        .eq('user_id', user.id),
    ])

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[agent/confirm-brief]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
