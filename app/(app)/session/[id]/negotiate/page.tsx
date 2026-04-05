export const dynamic = 'force-dynamic'

import { notFound } from 'next/navigation'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { NegotiateClient } from '@/components/agent/NegotiateClient'
import type { JDData } from '@/lib/types'

interface Props {
  params: Promise<{ id: string }>
}

export default async function NegotiatePage({ params }: Props) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: app } = await supabase
    .from('applications')
    .select('id, job_title, company_name, jd_parsed, status')
    .eq('id', id)
    .eq('user_id', user!.id)
    .single()

  if (!app) notFound()

  const jd = app.jd_parsed as JDData | null
  const jobTitle = jd?.role_title ?? app.job_title ?? 'Role'
  const companyName = jd?.company_name ?? app.company_name ?? 'Company'

  return (
    <NegotiateClient
      applicationId={id}
      jobTitle={jobTitle}
      companyName={companyName}
    />
  )
}
