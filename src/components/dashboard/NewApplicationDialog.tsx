'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import type { DocumentToggles } from '@/types'
import { Plus } from 'lucide-react'

interface Props {
  onCreateApplication: (company: string, role: string, toggles: DocumentToggles) => void
}

export function NewApplicationDialog({ onCreateApplication }: Props) {
  const [open, setOpen] = useState(false)
  const [company, setCompany] = useState('')
  const [role, setRole] = useState('')
  const [toggles, setToggles] = useState<DocumentToggles>({ cv: true, coverLetter: true, email: true })

  const handleSubmit = () => {
    if (!company.trim() || !role.trim()) return
    onCreateApplication(company.trim(), role.trim(), toggles)
    setOpen(false)
    setCompany('')
    setRole('')
    setToggles({ cv: true, coverLetter: true, email: true })
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4 mr-1.5" /> New Application
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Application</DialogTitle>
            <DialogDescription>Start tracking a new job application.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="company">Company Name *</Label>
              <Input id="company" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Acme Corp" autoFocus />
            </div>
            <div className="space-y-2">
              <Label htmlFor="role">Role / Job Title *</Label>
              <Input id="role" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Senior Software Engineer" onKeyDown={(e) => e.key === 'Enter' && handleSubmit()} />
            </div>
            <div className="space-y-2">
              <Label>Documents to generate</Label>
              <div className="flex gap-4">
                {(['cv', 'coverLetter', 'email'] as const).map((key) => (
                  <label key={key} className="flex items-center gap-2 cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={toggles[key]}
                      onChange={(e) => setToggles((t) => ({ ...t, [key]: e.target.checked }))}
                    />
                    {key === 'cv' ? 'CV' : key === 'coverLetter' ? 'Cover Letter' : 'Email'}
                  </label>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={!company.trim() || !role.trim()}>Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
