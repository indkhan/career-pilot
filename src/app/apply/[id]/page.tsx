'use client'

import { use, useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useProfile } from '@/hooks/useProfile'
import { useApplications } from '@/hooks/useApplications'
import { useChat } from '@/hooks/useChat'
import { ChatPanel } from '@/components/workspace/ChatPanel'
import { DocumentPanel } from '@/components/workspace/DocumentPanel'
import { PhaseIndicator } from '@/components/workspace/PhaseIndicator'
import { buildSystemPrompt } from '@/lib/latex-templates'
import type { ChatMessage, WorkflowPhase, GeneratedDocuments } from '@/types'
import { ArrowLeft, BriefcaseBusiness, FileText, MessageSquare } from 'lucide-react'

interface Props {
  params: Promise<{ id: string }>
}

export default function ApplyPage({ params }: Props) {
  const { id } = use(params)
  const router = useRouter()
  const { profile, isLoaded: profileLoaded } = useProfile()
  const { applications, isLoaded: appsLoaded, updateApplication } = useApplications()
  const [activeTab, setActiveTab] = useState<'chat' | 'docs'>('chat')

  const app = applications.find((a) => a.id === id)

  const systemPrompt = profileLoaded && app
    ? buildSystemPrompt(profile, app.toggles)
    : ''

  const handlePhaseChange = useCallback(
    (phase: WorkflowPhase) => {
      updateApplication(id, { phase })
    },
    [id, updateApplication]
  )

  const handleDocumentsChange = useCallback(
    (docs: Partial<GeneratedDocuments>) => {
      if (!app) return
      updateApplication(id, { documents: { ...app.documents, ...docs } })
    },
    [id, app, updateApplication]
  )

  const handleMessagesChange = useCallback(
    (messages: ChatMessage[]) => {
      updateApplication(id, { messages })
    },
    [id, updateApplication]
  )

  const {
    messages,
    setMessages,
    isStreaming,
    isCompiling,
    sendMessage,
    triggerGeneration,
    initializeChat,
    recompile,
  } = useChat({
    systemPrompt,
    onPhaseChange: handlePhaseChange,
    onDocumentsChange: handleDocumentsChange,
    onMessagesChange: handleMessagesChange,
    toggles: app?.toggles ?? { cv: true, coverLetter: true, email: true },
  })

  // Restore messages from localStorage on mount
  useEffect(() => {
    if (appsLoaded && app && app.messages.length > 0) {
      setMessages(app.messages)
    }
  }, [appsLoaded])

  const handleStartChat = useCallback(
    async (jd: string) => {
      updateApplication(id, { jobDescription: jd })
      await initializeChat(jd, [])
    },
    [id, updateApplication, initializeChat]
  )

  const handleGenerateCV = useCallback(() => triggerGeneration('cv'), [triggerGeneration])
  const handleGenerateCL = useCallback(() => triggerGeneration('coverLetter'), [triggerGeneration])
  const handleFinaliseEmail = useCallback(() => triggerGeneration('email'), [triggerGeneration])

  if (!appsLoaded || !profileLoaded) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>
  }

  if (!app) {
    return (
      <div className="flex items-center justify-center h-screen flex-col gap-4">
        <p className="text-muted-foreground">Application not found.</p>
        <Button onClick={() => router.push('/')}>Back to Dashboard</Button>
      </div>
    )
  }

  const currentPhase = app.phase
  const docs = app.documents
  const toggles = app.toggles

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* Header */}
      <header className="shrink-0 border-b bg-background px-4 h-14 flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push('/')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <BriefcaseBusiness className="h-4 w-4 text-primary shrink-0" />
          <div className="min-w-0">
            <p className="font-semibold text-sm truncate">{app.companyName}</p>
            <p className="text-xs text-muted-foreground truncate">{app.roleName}</p>
          </div>
        </div>
        <PhaseIndicator phase={currentPhase} toggles={toggles} />
      </header>

      {/* Mobile: Tab navigation */}
      <div className="lg:hidden flex-1 min-h-0">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'chat' | 'docs')} className="flex flex-col h-full">
          <div className="shrink-0 border-b px-4 pt-2">
            <TabsList className="w-full">
              <TabsTrigger value="chat" className="flex-1">
                <MessageSquare className="h-4 w-4 mr-1.5" /> Chat
              </TabsTrigger>
              <TabsTrigger value="docs" className="flex-1">
                <FileText className="h-4 w-4 mr-1.5" /> Documents
                {(docs.cvLatex || docs.coverLetterLatex || docs.emailText) && (
                  <span className="ml-1.5 bg-primary text-primary-foreground rounded-full w-4 h-4 text-xs flex items-center justify-center">
                    {[docs.cvLatex, docs.coverLetterLatex, docs.emailText].filter(Boolean).length}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="chat" className="flex-1 min-h-0 mt-0 data-[state=active]:flex data-[state=active]:flex-col">
            <ChatPanel
              messages={messages}
              isStreaming={isStreaming}
              isCompiling={isCompiling}
              phase={currentPhase}
              toggles={toggles}
              jobDescription={app.jobDescription}
              onSend={sendMessage}
              onStartChat={handleStartChat}
              onGenerateCV={handleGenerateCV}
              onGenerateCL={handleGenerateCL}
              onFinaliseEmail={handleFinaliseEmail}
              hasCV={!!docs.cvLatex}
              hasCL={!!docs.coverLetterLatex}
              hasEmail={!!docs.emailText}
            />
          </TabsContent>
          <TabsContent value="docs" className="flex-1 min-h-0 mt-0 data-[state=active]:flex data-[state=active]:flex-col overflow-hidden">
            <DocumentPanel documents={docs} toggles={toggles} onRecompile={recompile} />
          </TabsContent>
        </Tabs>
      </div>

      {/* Desktop: Side-by-side */}
      <div className="hidden lg:flex flex-1 min-h-0">
        <div className="w-[60%] flex flex-col border-r min-h-0">
          <ChatPanel
            messages={messages}
            isStreaming={isStreaming}
            isCompiling={isCompiling}
            phase={currentPhase}
            toggles={toggles}
            jobDescription={app.jobDescription}
            onSend={sendMessage}
            onStartChat={handleStartChat}
            onGenerateCV={handleGenerateCV}
            onGenerateCL={handleGenerateCL}
            onFinaliseEmail={handleFinaliseEmail}
            hasCV={!!docs.cvLatex}
            hasCL={!!docs.coverLetterLatex}
            hasEmail={!!docs.emailText}
          />
        </div>
        <div className="w-[40%] min-h-0 overflow-hidden">
          <DocumentPanel documents={docs} toggles={toggles} onRecompile={recompile} />
        </div>
      </div>
    </div>
  )
}
