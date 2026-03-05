'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { useProfile } from '@/hooks/useProfile'
import { useApplications } from '@/hooks/useApplications'
import { ApplicationCard } from '@/components/dashboard/ApplicationCard'
import { NewApplicationDialog } from '@/components/dashboard/NewApplicationDialog'
import { toast } from 'sonner'
import { UserCircle, BriefcaseBusiness } from 'lucide-react'
import type { DocumentToggles } from '@/types'

export default function DashboardPage() {
  const router = useRouter()
  const { profile, isLoaded: profileLoaded, isProfileComplete } = useProfile()
  const { applications, isLoaded: appsLoaded, createApplication, deleteApplication } = useApplications()

  const profileComplete = profileLoaded && isProfileComplete(profile)

  const handleCreate = (company: string, role: string, toggles: DocumentToggles) => {
    const app = createApplication(company, role, toggles)
    router.push(`/apply/${app.id}`)
  }

  const handleDelete = (id: string) => {
    deleteApplication(id)
    toast.success('Application deleted')
  }

  const isLoaded = profileLoaded && appsLoaded

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center gap-4">
          <div className="flex items-center gap-2 flex-1">
            <BriefcaseBusiness className="h-5 w-5 text-primary" />
            <span className="font-bold">AI CV Builder</span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => router.push('/profile')}>
            <UserCircle className="h-4 w-4 mr-1.5" /> Profile
          </Button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold">Applications</h1>
            <p className="text-muted-foreground text-sm mt-1">
              {appsLoaded ? `${applications.length} application${applications.length !== 1 ? 's' : ''}` : ''}
            </p>
          </div>
          {profileComplete && <NewApplicationDialog onCreateApplication={handleCreate} />}
        </div>

        {!isLoaded ? (
          <div className="text-center text-muted-foreground py-20">Loading...</div>
        ) : !profileComplete ? (
          <div className="text-center py-20 space-y-4">
            <UserCircle className="h-16 w-16 mx-auto text-muted-foreground" />
            <h2 className="text-xl font-semibold">Set up your profile first</h2>
            <p className="text-muted-foreground max-w-sm mx-auto">
              Add your CV and personal details so the AI has context to tailor your applications.
            </p>
            <Button onClick={() => router.push('/profile')}>Go to Profile</Button>
          </div>
        ) : applications.length === 0 ? (
          <div className="text-center py-20 space-y-4">
            <BriefcaseBusiness className="h-16 w-16 mx-auto text-muted-foreground" />
            <h2 className="text-xl font-semibold">No applications yet</h2>
            <p className="text-muted-foreground">Create your first application to get started.</p>
            <NewApplicationDialog onCreateApplication={handleCreate} />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {applications.map((app) => (
              <ApplicationCard key={app.id} app={app} onDelete={handleDelete} />
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
