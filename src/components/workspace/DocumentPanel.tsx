'use client'

import { DocumentCard, EmailCard } from './DocumentCard'
import type { GeneratedDocuments, DocumentToggles } from '@/types'
import { FileText } from 'lucide-react'

interface Props {
  documents: GeneratedDocuments
  toggles: DocumentToggles
  onRecompile: (latex: string, type: 'cv' | 'coverLetter') => Promise<void>
}

export function DocumentPanel({ documents, toggles, onRecompile }: Props) {
  const hasAny = documents.cvLatex || documents.coverLetterLatex || documents.emailText

  if (!hasAny) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8 text-muted-foreground">
        <FileText className="h-12 w-12 mb-4 opacity-30" />
        <p className="text-sm font-medium">Documents will appear here</p>
        <p className="text-xs mt-1 opacity-70">Chat with the AI to generate your tailored documents</p>
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4">
      {documents.cvLatex && toggles.cv && (
        <DocumentCard
          title="Tailored CV"
          latex={documents.cvLatex}
          pdfUrl={documents.cvPdfUrl}
          onRecompile={(latex) => onRecompile(latex, 'cv')}
          type="cv"
        />
      )}
      {documents.coverLetterLatex && toggles.coverLetter && (
        <DocumentCard
          title="Cover Letter"
          latex={documents.coverLetterLatex}
          pdfUrl={documents.coverLetterPdfUrl}
          onRecompile={(latex) => onRecompile(latex, 'coverLetter')}
          type="coverLetter"
        />
      )}
      {documents.emailText && toggles.email && (
        <EmailCard emailText={documents.emailText} />
      )}
    </div>
  )
}
