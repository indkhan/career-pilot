'use client'

import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { readFileAsText } from '@/lib/pdf-parse'
import type { ExtraDocument } from '@/types'
import { Upload, X, FileText } from 'lucide-react'

interface Props {
  docs: ExtraDocument[]
  onChange: (docs: ExtraDocument[]) => void
}

export function ExtraDocsSection({ docs, onChange }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFiles = async (files: FileList | null) => {
    if (!files) return
    const newDocs: ExtraDocument[] = []
    for (const file of Array.from(files)) {
      try {
        const text = await readFileAsText(file)
        newDocs.push({
          id: crypto.randomUUID(),
          name: file.name,
          text,
          uploadedAt: new Date().toISOString(),
        })
      } catch (err) {
        console.error(`Failed to read ${file.name}:`, err)
      }
    }
    onChange([...docs, ...newDocs])
  }

  const removeDoc = (id: string) => onChange(docs.filter((d) => d.id !== id))

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Upload supplementary files (portfolio pieces, certificates, detailed project descriptions).
        Text is extracted and given to the AI for additional context.
      </p>
      <div
        className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:border-primary/50 transition-colors"
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); handleFiles(e.dataTransfer.files) }}
      >
        <Upload className="mx-auto mb-2 h-7 w-7 text-muted-foreground" />
        <p className="text-sm font-medium">Drop files here or click to browse</p>
        <p className="text-xs text-muted-foreground mt-1">Supports .txt, .pdf, .tex, .md</p>
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.pdf,.tex,.md"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>
      {docs.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {docs.map((doc) => (
            <div key={doc.id} className="flex items-center gap-1.5 bg-secondary rounded-full px-3 py-1 text-sm">
              <FileText className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="max-w-[200px] truncate">{doc.name}</span>
              <button onClick={() => removeDoc(doc.id)} className="ml-1 text-muted-foreground hover:text-foreground">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
      {docs.length === 0 && <p className="text-sm text-muted-foreground">No supplementary files uploaded.</p>}
    </div>
  )
}
