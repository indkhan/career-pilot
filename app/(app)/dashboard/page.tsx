export const dynamic = 'force-dynamic'

import { createServerSupabaseClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { type Application } from '@/lib/types'

export default async function DashboardPage() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: applications } = await supabase
    .from('applications')
    .select('id, job_title, company_name, status, created_at')
    .eq('user_id', user!.id)
    .order('created_at', { ascending: false })
    .limit(50)

  return (
    <div className="p-8 max-w-4xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">Applications</h1>
          <p className="text-muted-foreground text-sm mt-1">Your AI-tailored CVs and cover letters</p>
        </div>
        <Link
          href="/new"
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors"
        >
          + New application
        </Link>
      </div>

      {!applications || applications.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="divide-y divide-border border border-border rounded-lg overflow-hidden">
          {applications.map((app) => (
            <ApplicationRow key={app.id} app={app as Application} />
          ))}
        </div>
      )}
    </div>
  )
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-20 text-center">
      <p className="text-lg font-medium text-muted-foreground mb-2">No applications yet</p>
      <p className="text-sm text-muted-foreground mb-6">
        Paste a job description and we&apos;ll tailor your CV in minutes.
      </p>
      <Link
        href="/new"
        className="inline-flex items-center justify-center rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors"
      >
        Start your first application
      </Link>
    </div>
  )
}

function ApplicationRow({ app }: { app: Application }) {
  const statusColors: Record<string, string> = {
    created:     'bg-muted text-muted-foreground',
    briefing:    'bg-blue-50 text-blue-700',
    negotiating: 'bg-yellow-50 text-yellow-700',
    generating:  'bg-purple-50 text-purple-700',
    done:        'bg-green-50 text-green-700',
    error:       'bg-red-50 text-red-700',
  }

  const href = app.status === 'done'
    ? `/session/${app.id}/done`
    : `/session/${app.id}`

  return (
    <Link
      href={href}
      className="flex items-center justify-between px-5 py-4 hover:bg-muted/50 transition-colors"
    >
      <div>
        <p className="font-medium text-sm">{app.job_title ?? 'Untitled role'}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{app.company_name ?? '—'}</p>
      </div>
      <div className="flex items-center gap-3">
        <span className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${statusColors[app.status] ?? ''}`}>
          {app.status}
        </span>
        <span className="text-xs text-muted-foreground">
          {new Date(app.created_at).toLocaleDateString()}
        </span>
      </div>
    </Link>
  )
}
