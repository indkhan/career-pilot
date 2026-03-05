'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useProfile } from '@/hooks/useProfile'
import { PersonalInfoSection } from '@/components/profile/PersonalInfoSection'
import { CVSection } from '@/components/profile/CVSection'
import { ExtraDocsSection } from '@/components/profile/ExtraDocsSection'
import { AIPromptsSection } from '@/components/profile/AIPromptsSection'
import { toast } from 'sonner'
import { ArrowLeft, Save } from 'lucide-react'
import type { Profile } from '@/types'

export default function ProfilePage() {
  const router = useRouter()
  const { profile, saveProfile, isLoaded } = useProfile()
  const [localProfile, setLocalProfile] = useState<Profile>(profile)

  useEffect(() => {
    if (isLoaded) setLocalProfile(profile)
  }, [isLoaded, profile])

  const handleSave = () => {
    saveProfile(localProfile)
    toast.success('Profile saved successfully!')
  }

  const update = (updates: Partial<Profile>) => {
    setLocalProfile((prev) => ({ ...prev, ...updates }))
  }

  if (!isLoaded) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => router.push('/')}>
            <ArrowLeft className="h-4 w-4 mr-1" /> Dashboard
          </Button>
          <h1 className="font-semibold flex-1">My Profile</h1>
          <Button size="sm" onClick={handleSave}>
            <Save className="h-4 w-4 mr-1.5" /> Save Profile
          </Button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <Tabs defaultValue="personal">
          <TabsList className="grid grid-cols-5 w-full mb-8">
            <TabsTrigger value="personal">Personal</TabsTrigger>
            <TabsTrigger value="cv">CV</TabsTrigger>
            <TabsTrigger value="extras">Extra Docs</TabsTrigger>
            <TabsTrigger value="cl-prefs">CL Prefs</TabsTrigger>
            <TabsTrigger value="prompts">AI Prompts</TabsTrigger>
          </TabsList>

          <TabsContent value="personal">
            <Card>
              <CardHeader>
                <CardTitle>Personal Information</CardTitle>
                <CardDescription>Your contact details used in CV headers and documents.</CardDescription>
              </CardHeader>
              <CardContent>
                <PersonalInfoSection
                  data={localProfile.personalInfo}
                  onChange={(personalInfo) => update({ personalInfo })}
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="cv">
            <Card>
              <CardHeader>
                <CardTitle>Your CV</CardTitle>
                <CardDescription>Upload your existing CV or fill in the structured form.</CardDescription>
              </CardHeader>
              <CardContent>
                <CVSection
                  cvRawText={localProfile.cvRawText}
                  cvLatexSource={localProfile.cvLatexSource}
                  workExperience={localProfile.workExperience}
                  education={localProfile.education}
                  skills={localProfile.skills}
                  projects={localProfile.projects}
                  onChange={(updates) => update(updates)}
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="extras">
            <Card>
              <CardHeader>
                <CardTitle>Extra Documents</CardTitle>
                <CardDescription>Supplementary context files for the AI (portfolio, certificates, etc.).</CardDescription>
              </CardHeader>
              <CardContent>
                <ExtraDocsSection
                  docs={localProfile.extraDocuments}
                  onChange={(extraDocuments) => update({ extraDocuments })}
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="cl-prefs">
            <Card>
              <CardHeader>
                <CardTitle>Cover Letter Preferences</CardTitle>
                <CardDescription>
                  Themes, tone, and key points you always want included. The AI will reference this every time.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <Label>Your preferences</Label>
                <Textarea
                  value={localProfile.coverLetterPreferences}
                  onChange={(e) => update({ coverLetterPreferences: e.target.value })}
                  rows={10}
                  placeholder="e.g. Always mention passion for open source. Mention experience leading cross-functional teams. Keep it concise — 3 paragraphs max. Avoid clichés like 'I am a fast learner'..."
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="prompts">
            <Card>
              <CardHeader>
                <CardTitle>AI Prompts</CardTitle>
                <CardDescription>Control how the AI behaves for each document type.</CardDescription>
              </CardHeader>
              <CardContent>
                <AIPromptsSection
                  prompts={localProfile.aiPrompts}
                  onChange={(aiPrompts) => update({ aiPrompts })}
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="mt-6 flex justify-end">
          <Button onClick={handleSave}>
            <Save className="h-4 w-4 mr-1.5" /> Save Profile
          </Button>
        </div>
      </main>
    </div>
  )
}
