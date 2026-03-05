'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import SyntaxHighlighter from 'react-syntax-highlighter'
import { vs2015 } from 'react-syntax-highlighter/dist/esm/styles/hljs'
import { Download, Edit, RefreshCw, Copy, ChevronDown, ChevronUp, FileText } from 'lucide-react'
import { toast } from 'sonner'

interface DocumentCardProps {
  title: string
  latex: string
  pdfUrl: string | null
  onRecompile: (latex: string) => Promise<void>
  type: 'cv' | 'coverLetter'
}

export function DocumentCard({ title, latex, pdfUrl, onRecompile, type }: DocumentCardProps) {
  const [showLatex, setShowLatex] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editedLatex, setEditedLatex] = useState(latex)
  const [compiling, setCompiling] = useState(false)

  const handleRecompile = async () => {
    setCompiling(true)
    try {
      await onRecompile(editedLatex)
      setEditing(false)
      toast.success('Recompiled successfully!')
    } catch {
      toast.error('Compilation failed. Check your LaTeX syntax.')
    }
    setCompiling(false)
  }

  const downloadLatex = () => {
    const blob = new Blob([editedLatex], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${type}.tex`
    a.click()
    URL.revokeObjectURL(url)
  }

  const downloadPdf = () => {
    if (!pdfUrl) return
    const a = document.createElement('a')
    a.href = pdfUrl
    a.download = `${type}.pdf`
    a.click()
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-4 w-4" />
            {title}
          </CardTitle>
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={downloadLatex} title="Download .tex">
              <Download className="h-4 w-4" />
            </Button>
            {pdfUrl && (
              <Button size="sm" variant="ghost" onClick={downloadPdf} title="Download .pdf">
                <Download className="h-4 w-4 text-red-500" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* PDF Preview */}
        {pdfUrl && (
          <div className="rounded-md overflow-hidden border bg-muted" style={{ height: '500px' }}>
            <iframe src={pdfUrl} className="w-full h-full" title={`${title} PDF Preview`} />
          </div>
        )}

        {/* LaTeX toggle */}
        <Button variant="ghost" size="sm" className="w-full justify-between" onClick={() => setShowLatex(!showLatex)}>
          <span className="flex items-center gap-1.5"><Edit className="h-3.5 w-3.5" /> LaTeX Source</span>
          {showLatex ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </Button>

        {showLatex && (
          <div className="space-y-2">
            {editing ? (
              <>
                <Textarea
                  value={editedLatex}
                  onChange={(e) => setEditedLatex(e.target.value)}
                  className="font-mono text-xs min-h-[300px]"
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={handleRecompile} disabled={compiling}>
                    <RefreshCw className={`h-3.5 w-3.5 mr-1 ${compiling ? 'animate-spin' : ''}`} />
                    {compiling ? 'Compiling...' : 'Recompile'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => { setEditing(false); setEditedLatex(latex) }}>
                    Cancel
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-md overflow-hidden text-xs max-h-[300px] overflow-y-auto">
                  <SyntaxHighlighter language="latex" style={vs2015} customStyle={{ margin: 0, fontSize: '11px' }}>
                    {editedLatex}
                  </SyntaxHighlighter>
                </div>
                <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                  <Edit className="h-3.5 w-3.5 mr-1" /> Edit LaTeX
                </Button>
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

interface EmailCardProps {
  emailText: string
}

export function EmailCard({ emailText }: EmailCardProps) {
  const copyToClipboard = () => {
    navigator.clipboard.writeText(emailText)
    toast.success('Email copied to clipboard!')
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center justify-between">
          <span className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Application Email
          </span>
          <Button size="sm" variant="outline" onClick={copyToClipboard}>
            <Copy className="h-3.5 w-3.5 mr-1" /> Copy Email
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <pre className="bg-muted rounded-md p-4 text-sm whitespace-pre-wrap font-mono text-muted-foreground">
          {emailText}
        </pre>
      </CardContent>
    </Card>
  )
}
