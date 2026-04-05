export const dynamic = 'force-dynamic'

import { createServerSupabaseClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'

interface Props {
  params: Promise<{ id: string }>
}

// Redirect to the appropriate sub-page based on application status
export default async function SessionRedirectPage({ params }: Props) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: app } = await supabase
    .from('applications')
    .select('status')
    .eq('id', id)
    .eq('user_id', user!.id)
    .single()

  if (!app) notFound()

  switch (app.status) {
    case 'briefing':
      redirect(`/session/${id}/brief`)
    case 'negotiating':
      redirect(`/session/${id}/negotiate`)
    case 'done':
      redirect(`/session/${id}/done`)
    default:
      redirect(`/session/${id}/brief`)
  }
}
