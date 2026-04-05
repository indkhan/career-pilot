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
    const { applicationId, tone } = body

    if (!applicationId || !tone) {
      return NextResponse.json({ error: 'Missing applicationId or tone' }, { status: 400 })
    }

    if (!['formal', 'conversational', 'technical'].includes(tone)) {
      return NextResponse.json({ error: 'Invalid tone value' }, { status: 400 })
    }

    const session = await getSession(applicationId)
    if (session && session.userId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    await Promise.all([
      session
        ? updateSession(applicationId, { tone, phase: 'NEGOTIATING' })
        : Promise.resolve(),
      supabase
        .from('applications')
        .update({ tone })
        .eq('id', applicationId)
        .eq('user_id', user.id),
    ])

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[agent/set-tone]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
