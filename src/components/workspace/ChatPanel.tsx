'use client'

import { useState, useRef, useEffect, KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ChatMessage } from './ChatMessage'
import type { ChatMessage as ChatMessageType, WorkflowPhase, DocumentToggles } from '@/types'
import { Send, Loader2, FileCheck, Mail, FileText } from 'lucide-react'

interface Props {
  messages: ChatMessageType[]
  isStreaming: boolean
  isCompiling: boolean
  phase: WorkflowPhase
  toggles: DocumentToggles
  jobDescription: string
  onSend: (message: string) => void
  onStartChat: (jd: string) => void
  onGenerateCV: () => void
  onGenerateCL: () => void
  onFinaliseEmail: () => void
  hasCV: boolean
  hasCL: boolean
  hasEmail: boolean
}

export function ChatPanel({
  messages, isStreaming, isCompiling, phase, toggles, jobDescription,
  onSend, onStartChat, onGenerateCV, onGenerateCL, onFinaliseEmail,
  hasCV, hasCL, hasEmail,
}: Props) {
  const [input, setInput] = useState('')
  const [jd, setJd] = useState(jobDescription)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const handleSend = () => {
    if (!input.trim() || isStreaming) return
    onSend(input.trim())
    setInput('')
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      handleSend()
    }
  }

  const showGenerateCVBtn = phase === 'cv_chat' && toggles.cv && !hasCV && messages.length >= 2
  const showGenerateCLBtn = phase === 'cl_chat' && toggles.coverLetter && !hasCL && messages.length >= 2
  const showFinaliseEmailBtn = phase === 'email_chat' && toggles.email && !hasEmail && messages.length >= 2

  // JD input phase
  if (phase === 'jd_input' || phase === 'idle') {
    return (
      <div className="flex flex-col h-full">
        <div className="flex-1 flex flex-col items-center justify-center p-6 gap-6">
          <div className="max-w-lg w-full space-y-4">
            <h2 className="text-xl font-semibold text-center">Paste the Job Description</h2>
            <p className="text-sm text-muted-foreground text-center">
              The AI will analyze it against your profile and guide you through tailoring your documents.
            </p>
            <Textarea
              value={jd}
              onChange={(e) => setJd(e.target.value)}
              placeholder="Paste the full job description here..."
              rows={12}
              className="resize-none"
            />
            <Button
              className="w-full"
              disabled={!jd.trim()}
              onClick={() => onStartChat(jd.trim())}
            >
              Start Chat
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
        {messages.map((msg) => (
          <ChatMessage key={msg.id} message={msg} />
        ))}
        {(isCompiling) && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Compiling PDF...
          </div>
        )}
      </div>

      {/* Generation action bars */}
      {showGenerateCVBtn && !isStreaming && (
        <div className="px-4 pb-2">
          <div className="rounded-xl border bg-muted/50 p-3 flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              Ready to generate your CV?
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => inputRef.current?.focus()}>Keep chatting</Button>
              <Button size="sm" onClick={onGenerateCV}>
                <FileCheck className="h-3.5 w-3.5 mr-1" /> Generate CV
              </Button>
            </div>
          </div>
        </div>
      )}

      {showGenerateCLBtn && !isStreaming && (
        <div className="px-4 pb-2">
          <div className="rounded-xl border bg-muted/50 p-3 flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              Ready to generate your cover letter?
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => inputRef.current?.focus()}>Keep chatting</Button>
              <Button size="sm" onClick={onGenerateCL}>
                <FileCheck className="h-3.5 w-3.5 mr-1" /> Generate Cover Letter
              </Button>
            </div>
          </div>
        </div>
      )}

      {showFinaliseEmailBtn && !isStreaming && (
        <div className="px-4 pb-2">
          <div className="rounded-xl border bg-muted/50 p-3 flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <Mail className="h-4 w-4 text-primary" />
              Happy with the email draft?
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => inputRef.current?.focus()}>Keep chatting</Button>
              <Button size="sm" onClick={onFinaliseEmail}>
                <FileCheck className="h-3.5 w-3.5 mr-1" /> Finalise Email
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Input area */}
      <div className="border-t p-3">
        <div className="flex gap-2">
          <Textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message... (Ctrl+Enter to send)"
            rows={2}
            className="resize-none min-h-[60px]"
            disabled={isStreaming}
          />
          <Button
            size="icon"
            onClick={handleSend}
            disabled={!input.trim() || isStreaming}
            className="shrink-0 self-end h-[60px] w-10"
          >
            {isStreaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-1 text-right">Ctrl+Enter to send</p>
      </div>
    </div>
  )
}
