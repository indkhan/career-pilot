'use client'

import { useState, useCallback } from 'react'
import type { ChatMessage, WorkflowPhase, GeneratedDocuments, DocumentToggles } from '@/types'
import { toast } from 'sonner'

interface UseChatOptions {
  systemPrompt: string
  onPhaseChange: (phase: WorkflowPhase) => void
  onDocumentsChange: (docs: Partial<GeneratedDocuments>) => void
  onMessagesChange: (messages: ChatMessage[]) => void
  toggles: DocumentToggles
}

function parseLatexBlock(content: string, tag: string): string | null {
  const regex = new RegExp(`\`\`\`${tag}\\s*([\\s\\S]*?)\`\`\``, 'i')
  const match = content.match(regex)
  return match ? match[1].trim() : null
}

function parseEmailBlock(content: string): string | null {
  const match = content.match(/```email\s*([\s\S]*?)```/i)
  return match ? match[1].trim() : null
}

async function compilePdf(latex: string): Promise<string> {
  const response = await fetch('/api/compile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ latex }),
  })
  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'Compilation failed' }))
    throw new Error(err.error || 'Compilation failed')
  }
  const pdfBytes = await response.arrayBuffer()
  const blob = new Blob([pdfBytes], { type: 'application/pdf' })
  return URL.createObjectURL(blob)
}

export function useChat({
  systemPrompt,
  onPhaseChange,
  onDocumentsChange,
  onMessagesChange,
  toggles,
}: UseChatOptions) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isStreaming, setIsStreaming] = useState(false)
  const [isCompiling, setIsCompiling] = useState(false)

  const updateMessages = useCallback(
    (updater: (prev: ChatMessage[]) => ChatMessage[]) => {
      setMessages((prev) => {
        const next = updater(prev)
        onMessagesChange(next)
        return next
      })
    },
    [onMessagesChange]
  )

  const sendMessage = useCallback(
    async (content: string, existingMessages?: ChatMessage[]) => {
      if (isStreaming) return

      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content,
        timestamp: new Date().toISOString(),
      }

      const baseMessages = existingMessages ?? messages
      const newMessages = [...baseMessages, userMsg]

      const assistantId = crypto.randomUUID()
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: new Date().toISOString(),
        isStreaming: true,
      }

      updateMessages(() => [...newMessages, assistantMsg])
      setIsStreaming(true)

      let fullContent = ''

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: newMessages.map((m) => ({ role: m.role, content: m.content })),
            systemPrompt,
          }),
        })

        if (!response.ok) {
          throw new Error('Chat API request failed')
        }

        const reader = response.body?.getReader()
        const decoder = new TextDecoder()

        if (!reader) throw new Error('No response body')

        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          const chunk = decoder.decode(value, { stream: true })
          fullContent += chunk
          updateMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: fullContent } : m
            )
          )
        }

        // Mark as done streaming
        updateMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, isStreaming: false } : m
          )
        )

        // Auto-detect and handle generated content
        const cvLatexFound = parseLatexBlock(fullContent, 'latex-cv')
        const clLatexFound = parseLatexBlock(fullContent, 'latex-coverletter')
        const emailTextFound = parseEmailBlock(fullContent)

        if (cvLatexFound) {
          setIsCompiling(true)
          try {
            const pdfUrl = await compilePdf(cvLatexFound)
            onDocumentsChange({ cvLatex: cvLatexFound, cvPdfUrl: pdfUrl })
            toast.success('CV generated and compiled!')
          } catch {
            toast.error('CV compilation failed. Edit and recompile manually.')
            onDocumentsChange({ cvLatex: cvLatexFound, cvPdfUrl: null })
          }
          setIsCompiling(false)
          onPhaseChange(toggles.coverLetter ? 'cl_chat' : toggles.email ? 'email_chat' : 'complete')
        }

        if (clLatexFound) {
          setIsCompiling(true)
          try {
            const pdfUrl = await compilePdf(clLatexFound)
            onDocumentsChange({ coverLetterLatex: clLatexFound, coverLetterPdfUrl: pdfUrl })
            toast.success('Cover letter generated!')
          } catch {
            toast.error('Cover letter compilation failed. Edit and recompile manually.')
            onDocumentsChange({ coverLetterLatex: clLatexFound, coverLetterPdfUrl: null })
          }
          setIsCompiling(false)
          onPhaseChange(toggles.email ? 'email_chat' : 'complete')
        }

        if (emailTextFound) {
          onDocumentsChange({ emailText: emailTextFound })
          onPhaseChange('email_done')
          toast.success('Email draft ready!')
        }
      } catch (error) {
        console.error('Chat error:', error)
        toast.error('Chat failed. Please try again.')
        updateMessages((prev) => prev.filter((m) => m.id !== assistantId))
      } finally {
        setIsStreaming(false)
      }

      return fullContent
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isStreaming, messages, systemPrompt, updateMessages, toggles, onDocumentsChange, onPhaseChange]
  )

  const triggerGeneration = useCallback(
    async (type: 'cv' | 'coverLetter' | 'email') => {
      const prompts = {
        cv: 'Please generate the full LaTeX CV now based on our discussion. Return it in a ```latex-cv code block.',
        coverLetter: 'Please generate the full LaTeX cover letter now. Return it in a ```latex-coverletter code block.',
        email: 'Please provide the final application email. Return it in a ```email code block with the Subject line at the top.',
      }

      const phase: WorkflowPhase =
        type === 'cv' ? 'cv_generating' :
        type === 'coverLetter' ? 'cl_generating' :
        'email_chat'
      onPhaseChange(phase)
      await sendMessage(prompts[type])
    },
    [sendMessage, onPhaseChange]
  )

  const recompile = useCallback(async (latex: string, type: 'cv' | 'coverLetter') => {
    const pdfUrl = await compilePdf(latex)
    if (type === 'cv') {
      onDocumentsChange({ cvLatex: latex, cvPdfUrl: pdfUrl })
    } else {
      onDocumentsChange({ coverLetterLatex: latex, coverLetterPdfUrl: pdfUrl })
    }
  }, [onDocumentsChange])

  const initializeChat = useCallback(
    async (jobDescription: string, existingMessages: ChatMessage[]) => {
      onPhaseChange('cv_chat')
      const content = `Here is the job description I'm applying for:\n\n${jobDescription}\n\nPlease start by analyzing the key requirements and then compare them to my CV. Suggest specific changes to optimize my application.`
      await sendMessage(content, existingMessages)
    },
    [sendMessage, onPhaseChange]
  )

  return {
    messages,
    setMessages,
    isStreaming,
    isCompiling,
    sendMessage,
    triggerGeneration,
    initializeChat,
    recompile,
  }
}
