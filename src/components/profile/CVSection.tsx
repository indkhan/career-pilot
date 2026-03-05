'use client'

import { useState, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { readFileAsText } from '@/lib/pdf-parse'
import type { WorkExperience, Education, Project } from '@/types'
import { Upload, Plus, Trash2, X } from 'lucide-react'

interface Props {
  cvRawText: string
  cvLatexSource: string
  workExperience: WorkExperience[]
  education: Education[]
  skills: string[]
  projects: Project[]
  onChange: (updates: {
    cvRawText?: string
    cvLatexSource?: string
    workExperience?: WorkExperience[]
    education?: Education[]
    skills?: string[]
    projects?: Project[]
  }) => void
}

function newWorkExp(): WorkExperience {
  return { id: crypto.randomUUID(), company: '', role: '', startDate: '', endDate: '', current: false, bullets: [''] }
}
function newEducation(): Education {
  return { id: crypto.randomUUID(), institution: '', degree: '', field: '', startDate: '', endDate: '', grade: '' }
}
function newProject(): Project {
  return { id: crypto.randomUUID(), name: '', description: '', technologies: [], url: '' }
}

export function CVSection({ cvRawText, cvLatexSource, workExperience, education, skills, projects, onChange }: Props) {
  const [uploading, setUploading] = useState(false)
  const [skillInput, setSkillInput] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const text = await readFileAsText(file)
      if (file.name.endsWith('.tex')) {
        onChange({ cvLatexSource: text, cvRawText: text })
      } else {
        onChange({ cvRawText: text, cvLatexSource: '' })
      }
    } catch (err) {
      console.error('Failed to read file:', err)
    }
    setUploading(false)
  }

  const addSkill = () => {
    const s = skillInput.trim()
    if (s && !skills.includes(s)) {
      onChange({ skills: [...skills, s] })
    }
    setSkillInput('')
  }

  const removeSkill = (skill: string) => {
    onChange({ skills: skills.filter((s) => s !== skill) })
  }

  const updateExp = (id: string, updates: Partial<WorkExperience>) => {
    onChange({ workExperience: workExperience.map((w) => w.id === id ? { ...w, ...updates } : w) })
  }
  const removeExp = (id: string) => onChange({ workExperience: workExperience.filter((w) => w.id !== id) })

  const updateEdu = (id: string, updates: Partial<Education>) => {
    onChange({ education: education.map((e) => e.id === id ? { ...e, ...updates } : e) })
  }
  const removeEdu = (id: string) => onChange({ education: education.filter((e) => e.id !== id) })

  const updateProj = (id: string, updates: Partial<Project>) => {
    onChange({ projects: projects.map((p) => p.id === id ? { ...p, ...updates } : p) })
  }
  const removeProj = (id: string) => onChange({ projects: projects.filter((p) => p.id !== id) })

  return (
    <Tabs defaultValue="upload">
      <TabsList>
        <TabsTrigger value="upload">Upload CV</TabsTrigger>
        <TabsTrigger value="structured">Structured Form</TabsTrigger>
      </TabsList>

      <TabsContent value="upload" className="space-y-4 mt-4">
        <div
          className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 transition-colors"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
          <p className="text-sm font-medium">Drop your CV here or click to browse</p>
          <p className="text-xs text-muted-foreground mt-1">Supports .pdf, .tex — text will be extracted</p>
          <input ref={fileInputRef} type="file" accept=".pdf,.tex" className="hidden" onChange={handleFileUpload} />
        </div>
        {uploading && <p className="text-sm text-muted-foreground">Extracting text...</p>}
        {cvRawText && (
          <div className="space-y-2">
            <Label>Extracted Text Preview</Label>
            <Textarea value={cvRawText} onChange={(e) => onChange({ cvRawText: e.target.value })} rows={10} className="font-mono text-xs" />
          </div>
        )}
      </TabsContent>

      <TabsContent value="structured" className="space-y-6 mt-4">
        {/* Work Experience */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Work Experience</h3>
            <Button size="sm" variant="outline" onClick={() => onChange({ workExperience: [...workExperience, newWorkExp()] })}>
              <Plus className="h-4 w-4 mr-1" /> Add
            </Button>
          </div>
          {workExperience.length === 0 && <p className="text-sm text-muted-foreground">No experience added yet.</p>}
          <Accordion type="multiple">
            {workExperience.map((exp) => (
              <AccordionItem key={exp.id} value={exp.id}>
                <AccordionTrigger className="text-sm">
                  {exp.role || 'New Role'}{exp.company ? ` @ ${exp.company}` : ''}
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-2">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1"><Label>Role</Label><Input value={exp.role} onChange={(e) => updateExp(exp.id, { role: e.target.value })} placeholder="Software Engineer" /></div>
                    <div className="space-y-1"><Label>Company</Label><Input value={exp.company} onChange={(e) => updateExp(exp.id, { company: e.target.value })} placeholder="Acme Corp" /></div>
                    <div className="space-y-1"><Label>Start Date</Label><Input value={exp.startDate} onChange={(e) => updateExp(exp.id, { startDate: e.target.value })} placeholder="Jan 2022" /></div>
                    <div className="space-y-1">
                      <Label>End Date</Label>
                      <Input value={exp.current ? 'Present' : exp.endDate} disabled={exp.current} onChange={(e) => updateExp(exp.id, { endDate: e.target.value })} placeholder="Dec 2023" />
                      <label className="flex items-center gap-2 text-xs mt-1 cursor-pointer">
                        <input type="checkbox" checked={exp.current} onChange={(e) => updateExp(exp.id, { current: e.target.checked })} />
                        Current role
                      </label>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Achievements / Bullets</Label>
                    {exp.bullets.map((bullet, i) => (
                      <div key={i} className="flex gap-2">
                        <Input value={bullet} onChange={(e) => {
                          const bullets = [...exp.bullets]
                          bullets[i] = e.target.value
                          updateExp(exp.id, { bullets })
                        }} placeholder="Increased performance by 30%..." />
                        <Button size="icon" variant="ghost" onClick={() => updateExp(exp.id, { bullets: exp.bullets.filter((_, j) => j !== i) })}>
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    <Button size="sm" variant="ghost" onClick={() => updateExp(exp.id, { bullets: [...exp.bullets, ''] })}>
                      <Plus className="h-3 w-3 mr-1" /> Add bullet
                    </Button>
                  </div>
                  <Button size="sm" variant="destructive" onClick={() => removeExp(exp.id)}>
                    <Trash2 className="h-4 w-4 mr-1" /> Remove
                  </Button>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>

        {/* Education */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Education</h3>
            <Button size="sm" variant="outline" onClick={() => onChange({ education: [...education, newEducation()] })}>
              <Plus className="h-4 w-4 mr-1" /> Add
            </Button>
          </div>
          {education.length === 0 && <p className="text-sm text-muted-foreground">No education added yet.</p>}
          <Accordion type="multiple">
            {education.map((edu) => (
              <AccordionItem key={edu.id} value={edu.id}>
                <AccordionTrigger className="text-sm">
                  {edu.degree || 'New Degree'}{edu.institution ? ` — ${edu.institution}` : ''}
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-2">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1"><Label>Institution</Label><Input value={edu.institution} onChange={(e) => updateEdu(edu.id, { institution: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Degree</Label><Input value={edu.degree} onChange={(e) => updateEdu(edu.id, { degree: e.target.value })} placeholder="BSc" /></div>
                    <div className="space-y-1"><Label>Field of Study</Label><Input value={edu.field} onChange={(e) => updateEdu(edu.id, { field: e.target.value })} placeholder="Computer Science" /></div>
                    <div className="space-y-1"><Label>Grade / GPA</Label><Input value={edu.grade} onChange={(e) => updateEdu(edu.id, { grade: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Start</Label><Input value={edu.startDate} onChange={(e) => updateEdu(edu.id, { startDate: e.target.value })} placeholder="Sep 2018" /></div>
                    <div className="space-y-1"><Label>End</Label><Input value={edu.endDate} onChange={(e) => updateEdu(edu.id, { endDate: e.target.value })} placeholder="Jun 2022" /></div>
                  </div>
                  <Button size="sm" variant="destructive" onClick={() => removeEdu(edu.id)}>
                    <Trash2 className="h-4 w-4 mr-1" /> Remove
                  </Button>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>

        {/* Skills */}
        <div className="space-y-3">
          <h3 className="font-semibold">Skills</h3>
          <div className="flex gap-2">
            <Input value={skillInput} onChange={(e) => setSkillInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())} placeholder="e.g. TypeScript" />
            <Button onClick={addSkill} variant="outline">Add</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {skills.map((skill) => (
              <Badge key={skill} variant="secondary" className="gap-1 cursor-pointer" onClick={() => removeSkill(skill)}>
                {skill} <X className="h-3 w-3" />
              </Badge>
            ))}
          </div>
        </div>

        {/* Projects */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Projects</h3>
            <Button size="sm" variant="outline" onClick={() => onChange({ projects: [...projects, newProject()] })}>
              <Plus className="h-4 w-4 mr-1" /> Add
            </Button>
          </div>
          {projects.length === 0 && <p className="text-sm text-muted-foreground">No projects added yet.</p>}
          <Accordion type="multiple">
            {projects.map((proj) => (
              <AccordionItem key={proj.id} value={proj.id}>
                <AccordionTrigger className="text-sm">{proj.name || 'New Project'}</AccordionTrigger>
                <AccordionContent className="space-y-3 pt-2">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1"><Label>Name</Label><Input value={proj.name} onChange={(e) => updateProj(proj.id, { name: e.target.value })} /></div>
                    <div className="space-y-1"><Label>URL</Label><Input value={proj.url} onChange={(e) => updateProj(proj.id, { url: e.target.value })} /></div>
                  </div>
                  <div className="space-y-1"><Label>Description</Label><Textarea value={proj.description} onChange={(e) => updateProj(proj.id, { description: e.target.value })} rows={2} /></div>
                  <div className="space-y-1">
                    <Label>Technologies (comma-separated)</Label>
                    <Input value={proj.technologies.join(', ')} onChange={(e) => updateProj(proj.id, { technologies: e.target.value.split(',').map(t => t.trim()).filter(Boolean) })} placeholder="React, TypeScript, Node.js" />
                  </div>
                  <Button size="sm" variant="destructive" onClick={() => removeProj(proj.id)}>
                    <Trash2 className="h-4 w-4 mr-1" /> Remove
                  </Button>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </TabsContent>
    </Tabs>
  )
}
