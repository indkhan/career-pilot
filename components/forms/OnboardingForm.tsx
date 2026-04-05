'use client'

import { useState } from 'react'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'

// ─── Zod Schema ────────────────────────────────────────────────────────────

const schema = z.object({
  // Step 1: Basic info
  full_name:     z.string().min(1, 'Name is required'),
  email:         z.string().email('Valid email required'),
  phone:         z.string().optional(),
  location:      z.string().optional(),
  linkedin_url:  z.string().url().optional().or(z.literal('')),
  github_url:    z.string().url().optional().or(z.literal('')),
  portfolio_url: z.string().url().optional().or(z.literal('')),

  // Step 2: Education
  education: z.array(z.object({
    degree:      z.string().min(1, 'Degree required'),
    institution: z.string().min(1, 'Institution required'),
    year:        z.string().min(4, 'Year required'),
    grade:       z.string().optional(),
  })),

  // Step 3: Experience
  experience: z.array(z.object({
    title:      z.string().min(1),
    company:    z.string().min(1),
    start_date: z.string().min(1),
    end_date:   z.string().min(1),
    bullets:    z.string().min(1, 'Add at least one bullet'), // newline-separated
    is_voluntary: z.boolean().optional(),
  })),

  // Step 4: Skills (free text per category)
  skills_technical: z.string().optional(),
  skills_soft:      z.string().optional(),
  skills_tools:     z.string().optional(),

  // Step 5: Languages
  languages: z.array(z.object({
    name:        z.string().min(1),
    proficiency: z.string().min(1),
  })),

  // Step 6: Projects
  projects: z.array(z.object({
    name:        z.string().min(1),
    description: z.string().min(1),
    link:        z.string().url().optional().or(z.literal('')),
    stack:       z.string().optional(), // comma-separated
  })),

  // Step 7: Publications / Conferences
  publications: z.array(z.object({
    title: z.string().min(1),
    venue: z.string().min(1),
    year:  z.string().min(4),
  })),

  // Step 8: Certifications
  certifications: z.array(z.object({
    name:   z.string().min(1),
    issuer: z.string().min(1),
    year:   z.string().min(4),
  })),

  // Step 9: Life story
  life_origin:          z.string().optional(),
  life_motivation:      z.string().optional(),
  life_turning_points:  z.string().optional(), // newline-separated
  life_values:          z.string().optional(),  // newline-separated
  life_proudest_moment: z.string().optional(),
  life_working_style:   z.string().optional(),

  // Step 10: Extras
  extras: z.string().optional(),
})

type FormData = z.infer<typeof schema>

const TOTAL_STEPS = 10

const STEP_TITLES = [
  'Basic info',
  'Education',
  'Experience',
  'Skills',
  'Languages',
  'Projects',
  'Publications & Conferences',
  'Certifications',
  'Your story',
  'Extras',
]

// ─── Component ─────────────────────────────────────────────────────────────

export default function OnboardingForm() {
  const [step, setStep] = useState(1)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [autoFilled, setAutoFilled] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
    trigger,
    reset,
    setValue,
    watch,
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      education: [{ degree: '', institution: '', year: '', grade: '' }],
      experience: [{ title: '', company: '', start_date: '', end_date: '', bullets: '', is_voluntary: false }],
      languages: [{ name: '', proficiency: '' }],
      projects: [],
      publications: [],
      certifications: [],
    },
  })

  const eduFields    = useFieldArray({ control, name: 'education' })
  const expFields    = useFieldArray({ control, name: 'experience' })
  const experiences  = watch('experience')
  const langFields   = useFieldArray({ control, name: 'languages' })
  const projFields   = useFieldArray({ control, name: 'projects' })
  const pubFields    = useFieldArray({ control, name: 'publications' })
  const certFields   = useFieldArray({ control, name: 'certifications' })

  // Fields validated per step (partial validation on Next click)
  const stepFields: Record<number, (keyof FormData)[]> = {
    1: ['full_name', 'email', 'phone', 'location', 'linkedin_url', 'github_url', 'portfolio_url'],
    2: ['education'],
    3: ['experience'],
    4: ['skills_technical', 'skills_soft', 'skills_tools'],
    5: ['languages'],
    6: ['projects'],
    7: ['publications'],
    8: ['certifications'],
    9: ['life_origin', 'life_motivation', 'life_turning_points', 'life_values', 'life_proudest_moment', 'life_working_style'],
    10: ['extras'],
  }

  async function handleNext() {
    const fields = stepFields[step]
    if (fields && fields.length > 0) {
      const valid = await trigger(fields)
      if (!valid) return
    }
    if (step < TOTAL_STEPS) setStep((s) => s + 1)
  }

  async function handleCVUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setUploadError(null)
    setAutoFilled(false)
    try {
      const fd = new globalThis.FormData()
      fd.append('file', file)
      const res = await fetch('/api/cv-parse', { method: 'POST', body: fd })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error ?? 'Could not read CV')
      }
      const extracted = await res.json()
      reset(extracted)
      setAutoFilled(true)
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to parse CV')
    } finally {
      setUploading(false)
      // Clear the input so the same file can be re-uploaded if needed
      e.target.value = ''
    }
  }

  async function onSubmit(data: FormData) {
    setSaving(true)
    setError(null)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')

      const profilePayload = {
        id: user.id,
        email: user.email!,
        full_name: data.full_name,
        phone: data.phone,
        location: data.location,
        linkedin_url: data.linkedin_url || null,
        github_url: data.github_url || null,
        portfolio_url: data.portfolio_url || null,

        education: data.education,
        experience: data.experience.map((e) => ({
          ...e,
          bullets: e.bullets.split('\n').map((b) => b.trim()).filter(Boolean),
        })),
        skills: [
          { category: 'technical', items: splitComma(data.skills_technical) },
          { category: 'soft',      items: splitComma(data.skills_soft) },
          { category: 'tools',     items: splitComma(data.skills_tools) },
        ].filter((g) => g.items.length > 0),
        languages: data.languages,
        projects: data.projects.map((p) => ({
          ...p,
          stack: splitComma(p.stack),
        })),
        publications: data.publications,
        certifications: data.certifications,
        extras: data.extras
          ? data.extras.split('\n').map((l) => l.trim()).filter(Boolean)
          : [],
        life_story: {
          origin:          data.life_origin ?? '',
          motivation:      data.life_motivation ?? '',
          turning_points:  data.life_turning_points
            ? data.life_turning_points.split('\n').map((l) => l.trim()).filter(Boolean)
            : [],
          values:          data.life_values
            ? data.life_values.split('\n').map((l) => l.trim()).filter(Boolean)
            : [],
          proudest_moment: data.life_proudest_moment ?? '',
          working_style:   data.life_working_style ?? '',
        },
      }

      const { error: upsertError } = await supabase
        .from('profiles')
        .upsert(profilePayload)

      if (upsertError) throw upsertError

      router.push('/dashboard')
    } catch (e: any) {
      console.error(e)
      setError(e?.message || e?.details || JSON.stringify(e) || 'Something went wrong')
    } finally {
      setSaving(false)
    }
  }

  function onError(formErrors: any) {
    console.error("Form Validation Errors: ", formErrors);
    let msg = "Validation failed in earlier steps. "
    if (formErrors.linkedin_url || formErrors.github_url || formErrors.portfolio_url) {
      msg += "Check if URLs start with https://. "
    }
    setError(msg + "Please go back and fix the highlighted fields.")
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-start py-12 px-4">
      <div className="w-full max-w-2xl space-y-8">
        {/* Header */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Step {step} of {TOTAL_STEPS}
            </p>
            <p className="text-sm font-medium">{STEP_TITLES[step - 1]}</p>
          </div>
          {/* Progress bar */}
          <div className="w-full bg-muted rounded-full h-1.5">
            <div
              className="bg-primary h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
            />
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit, onError)} className="space-y-6">
          {/* STEP 1 — Basic info */}
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-2xl font-semibold">Tell us about yourself</h2>

              {/* CV Upload */}
              <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 space-y-2">
                <p className="text-sm font-medium">Already have a CV?</p>
                <p className="text-xs text-muted-foreground">Upload your PDF and we&apos;ll fill in the form for you.</p>
                <label className={cn(
                  'inline-flex cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium shadow-sm hover:bg-accent transition-colors',
                  uploading && 'opacity-50 pointer-events-none'
                )}>
                  {uploading ? 'Analysing…' : 'Upload CV (PDF)'}
                  <input
                    type="file"
                    accept="application/pdf"
                    className="sr-only"
                    onChange={handleCVUpload}
                    disabled={uploading}
                  />
                </label>
                {uploadError && (
                  <p className="text-xs text-destructive">{uploadError}</p>
                )}
                {autoFilled && (
                  <p className="text-xs text-green-600 dark:text-green-400">
                    CV analysed — fields pre-filled. Review and edit each step.
                  </p>
                )}
              </div>

              <Field label="Full name *" error={errors.full_name?.message}>
                <input {...register('full_name')} placeholder="Jane Smith" className={inputClass} />
              </Field>
              <Field label="Email *" error={errors.email?.message}>
                <input {...register('email')} type="email" placeholder="jane@example.com" className={inputClass} />
              </Field>
              <Field label="Phone" error={errors.phone?.message}>
                <input {...register('phone')} placeholder="+44 7700 900000" className={inputClass} />
              </Field>
              <Field label="Location" error={errors.location?.message}>
                <input {...register('location')} placeholder="London, UK" className={inputClass} />
              </Field>
              <Field label="LinkedIn URL" error={errors.linkedin_url?.message}>
                <input {...register('linkedin_url')} placeholder="https://linkedin.com/in/…" className={inputClass} />
              </Field>
              <Field label="GitHub URL" error={errors.github_url?.message}>
                <input {...register('github_url')} placeholder="https://github.com/…" className={inputClass} />
              </Field>
              <Field label="Portfolio / Website" error={errors.portfolio_url?.message}>
                <input {...register('portfolio_url')} placeholder="https://yoursite.com" className={inputClass} />
              </Field>
            </div>
          )}

          {/* STEP 2 — Education */}
          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-2xl font-semibold">Education</h2>
              {eduFields.fields.map((field, i) => (
                <div key={field.id} className="border border-border rounded-lg p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <p className="font-medium text-sm">Education #{i + 1}</p>
                    {eduFields.fields.length > 1 && (
                      <button type="button" onClick={() => eduFields.remove(i)} className={removeBtn}>Remove</button>
                    )}
                  </div>
                  <Field label="Degree *" error={errors.education?.[i]?.degree?.message}>
                    <input {...register(`education.${i}.degree`)} placeholder="BSc Computer Science" className={inputClass} />
                  </Field>
                  <Field label="Institution *" error={errors.education?.[i]?.institution?.message}>
                    <input {...register(`education.${i}.institution`)} placeholder="University of Edinburgh" className={inputClass} />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Year *" error={errors.education?.[i]?.year?.message}>
                      <input {...register(`education.${i}.year`)} placeholder="2022" className={inputClass} />
                    </Field>
                    <Field label="Grade" error={errors.education?.[i]?.grade?.message}>
                      <input {...register(`education.${i}.grade`)} placeholder="First Class" className={inputClass} />
                    </Field>
                  </div>
                </div>
              ))}
              <button type="button" onClick={() => eduFields.append({ degree: '', institution: '', year: '', grade: '' })} className={addBtn}>
                + Add another
              </button>
            </div>
          )}

          {/* STEP 3 — Experience */}
          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-2xl font-semibold">Work Experience</h2>
              {expFields.fields.map((field, i) => (
                <div key={field.id} className="border border-border rounded-lg p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <p className="font-medium text-sm">Experience #{i + 1}</p>
                    {expFields.fields.length > 1 && (
                      <button type="button" onClick={() => expFields.remove(i)} className={removeBtn}>Remove</button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Job title *" error={errors.experience?.[i]?.title?.message}>
                      <input {...register(`experience.${i}.title`)} placeholder="Software Engineer" className={inputClass} />
                    </Field>
                    <Field label="Company *" error={errors.experience?.[i]?.company?.message}>
                      <input {...register(`experience.${i}.company`)} placeholder="Acme Corp" className={inputClass} />
                    </Field>
                    <Field label="Start date *" error={errors.experience?.[i]?.start_date?.message}>
                      <input {...register(`experience.${i}.start_date`)} placeholder="Jan 2022" className={inputClass} />
                    </Field>
                    <Field label="End date *" error={errors.experience?.[i]?.end_date?.message}>
                      <div className="flex flex-col gap-2">
                        <input {...register(`experience.${i}.end_date`)} placeholder="Present" className={inputClass} />
                        <label className="flex items-center gap-2 text-xs text-muted-foreground w-fit cursor-pointer">
                          <input 
                            type="checkbox"
                            checked={experiences?.[i]?.end_date === 'Present'}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setValue(`experience.${i}.end_date`, 'Present', { shouldValidate: true })
                              } else {
                                setValue(`experience.${i}.end_date`, '', { shouldValidate: true })
                              }
                            }}
                          />
                          I currently work here
                        </label>
                      </div>
                    </Field>
                  </div>
                  <Field label="Bullet points * (one per line)" error={errors.experience?.[i]?.bullets?.message}>
                    <textarea
                      {...register(`experience.${i}.bullets`)}
                      rows={4}
                      placeholder={"Built API reducing latency by 40%\nLed team of 3 engineers\nMigrated service to Kubernetes"}
                      className={cn(inputClass, 'resize-none')}
                    />
                  </Field>
                  <label className="flex items-center gap-2 text-sm mt-1 text-muted-foreground w-fit cursor-pointer">
                    <input type="checkbox" {...register(`experience.${i}.is_voluntary`)} />
                    This is a voluntary role
                  </label>
                </div>
              ))}
              <button type="button" onClick={() => expFields.append({ title: '', company: '', start_date: '', end_date: '', bullets: '', is_voluntary: false })} className={addBtn}>
                + Add another
              </button>
            </div>
          )}

          {/* STEP 4 — Skills */}
          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-2xl font-semibold">Skills</h2>
              <Field label="Technical skills (comma-separated)">
                <textarea {...register('skills_technical')} rows={3} placeholder="Python, TypeScript, Postgres, Docker" className={cn(inputClass, 'resize-none')} />
              </Field>
              <Field label="Soft skills (comma-separated)">
                <textarea {...register('skills_soft')} rows={2} placeholder="Leadership, Communication, Problem-solving" className={cn(inputClass, 'resize-none')} />
              </Field>
              <Field label="Tools & platforms (comma-separated)">
                <textarea {...register('skills_tools')} rows={2} placeholder="AWS, GitHub, Jira, Figma" className={cn(inputClass, 'resize-none')} />
              </Field>
            </div>
          )}

          {/* STEP 5 — Languages */}
          {step === 5 && (
            <div className="space-y-4">
              <h2 className="text-2xl font-semibold">Languages</h2>
              {langFields.fields.map((field, i) => (
                <div key={field.id} className="grid grid-cols-2 gap-3 items-end">
                  <Field label="Language" error={errors.languages?.[i]?.name?.message}>
                    <input {...register(`languages.${i}.name`)} placeholder="English" className={inputClass} />
                  </Field>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <Field label="Proficiency" error={errors.languages?.[i]?.proficiency?.message}>
                        <select {...register(`languages.${i}.proficiency`)} className={inputClass}>
                          <option value="">Select…</option>
                          <option>Native</option>
                          <option>Fluent</option>
                          <option>Advanced</option>
                          <option>Intermediate</option>
                          <option>Basic</option>
                        </select>
                      </Field>
                    </div>
                    {langFields.fields.length > 1 && (
                      <button type="button" onClick={() => langFields.remove(i)} className={cn(removeBtn, 'mb-1')}>✕</button>
                    )}
                  </div>
                </div>
              ))}
              <button type="button" onClick={() => langFields.append({ name: '', proficiency: '' })} className={addBtn}>
                + Add language
              </button>
            </div>
          )}

          {/* STEP 6 — Projects */}
          {step === 6 && (
            <div className="space-y-4">
              <h2 className="text-2xl font-semibold">Projects</h2>
              <p className="text-sm text-muted-foreground">Side projects, open source, hackathons — anything worth showing.</p>
              {projFields.fields.map((field, i) => (
                <div key={field.id} className="border border-border rounded-lg p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <p className="font-medium text-sm">Project #{i + 1}</p>
                    <button type="button" onClick={() => projFields.remove(i)} className={removeBtn}>Remove</button>
                  </div>
                  <Field label="Project name *" error={errors.projects?.[i]?.name?.message}>
                    <input {...register(`projects.${i}.name`)} placeholder="MyApp" className={inputClass} />
                  </Field>
                  <Field label="Description *" error={errors.projects?.[i]?.description?.message}>
                    <textarea {...register(`projects.${i}.description`)} rows={2} placeholder="What it does and what you built" className={cn(inputClass, 'resize-none')} />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Link" error={errors.projects?.[i]?.link?.message}>
                      <input {...register(`projects.${i}.link`)} placeholder="https://github.com/…" className={inputClass} />
                    </Field>
                    <Field label="Stack (comma-separated)" error={errors.projects?.[i]?.stack?.message}>
                      <input {...register(`projects.${i}.stack`)} placeholder="Next.js, Supabase" className={inputClass} />
                    </Field>
                  </div>
                </div>
              ))}
              <button type="button" onClick={() => projFields.append({ name: '', description: '', link: '', stack: '' })} className={addBtn}>
                + Add project
              </button>
              {projFields.fields.length === 0 && (
                <p className="text-sm text-muted-foreground">Skip if none — you can add later.</p>
              )}
            </div>
          )}

          {/* STEP 7 — Publications & Conferences */}
          {step === 7 && (
            <div className="space-y-4">
              <h2 className="text-2xl font-semibold">Publications &amp; Conferences</h2>
              <p className="text-sm text-muted-foreground">Skip if not applicable.</p>
              {pubFields.fields.map((field, i) => (
                <div key={field.id} className="border border-border rounded-lg p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <p className="font-medium text-sm">#{i + 1}</p>
                    <button type="button" onClick={() => pubFields.remove(i)} className={removeBtn}>Remove</button>
                  </div>
                  <Field label="Title *" error={errors.publications?.[i]?.title?.message}>
                    <input {...register(`publications.${i}.title`)} placeholder="Paper / talk title" className={inputClass} />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Venue *" error={errors.publications?.[i]?.venue?.message}>
                      <input {...register(`publications.${i}.venue`)} placeholder="NeurIPS 2024" className={inputClass} />
                    </Field>
                    <Field label="Year *" error={errors.publications?.[i]?.year?.message}>
                      <input {...register(`publications.${i}.year`)} placeholder="2024" className={inputClass} />
                    </Field>
                  </div>
                </div>
              ))}
              <button type="button" onClick={() => pubFields.append({ title: '', venue: '', year: '' })} className={addBtn}>
                + Add entry
              </button>
            </div>
          )}

          {/* STEP 8 — Certifications */}
          {step === 8 && (
            <div className="space-y-4">
              <h2 className="text-2xl font-semibold">Certifications</h2>
              {certFields.fields.map((field, i) => (
                <div key={field.id} className="border border-border rounded-lg p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <p className="font-medium text-sm">#{i + 1}</p>
                    <button type="button" onClick={() => certFields.remove(i)} className={removeBtn}>Remove</button>
                  </div>
                  <Field label="Certification name *" error={errors.certifications?.[i]?.name?.message}>
                    <input {...register(`certifications.${i}.name`)} placeholder="AWS Solutions Architect" className={inputClass} />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Issuer *" error={errors.certifications?.[i]?.issuer?.message}>
                      <input {...register(`certifications.${i}.issuer`)} placeholder="Amazon Web Services" className={inputClass} />
                    </Field>
                    <Field label="Year *" error={errors.certifications?.[i]?.year?.message}>
                      <input {...register(`certifications.${i}.year`)} placeholder="2023" className={inputClass} />
                    </Field>
                  </div>
                </div>
              ))}
              <button type="button" onClick={() => certFields.append({ name: '', issuer: '', year: '' })} className={addBtn}>
                + Add certification
              </button>
              {certFields.fields.length === 0 && (
                <p className="text-sm text-muted-foreground">Skip if none.</p>
              )}
            </div>
          )}

          {/* STEP 9 — Life story */}
          {step === 9 && (
            <div className="space-y-4">
              <h2 className="text-2xl font-semibold">Your story</h2>
              <p className="text-sm text-muted-foreground">
                These answers power your cover letters. Be honest and specific — the AI uses your own words.
              </p>
              <Field label="What originally drew you into this field? Was there a specific moment?">
                <textarea {...register('life_origin')} rows={3} className={cn(inputClass, 'resize-none')} />
              </Field>
              <Field label="What kind of problem makes you lose track of time?">
                <textarea {...register('life_motivation')} rows={3} className={cn(inputClass, 'resize-none')} />
              </Field>
              <Field label="What's the thing you've built or done that you're proudest of, and why?">
                <textarea {...register('life_proudest_moment')} rows={3} className={cn(inputClass, 'resize-none')} />
              </Field>
              <Field label="How do you prefer to work — alone, in small teams, in large orgs?">
                <textarea {...register('life_working_style')} rows={2} className={cn(inputClass, 'resize-none')} />
              </Field>
              <Field label="What do you value most in a workplace? (one value per line)">
                <textarea {...register('life_values')} rows={3} placeholder={"Autonomy\nFast iteration\nMission-driven work"} className={cn(inputClass, 'resize-none')} />
              </Field>
              <Field label="Anything about your background that doesn't show on a CV but matters?">
                <textarea {...register('life_turning_points')} rows={3} className={cn(inputClass, 'resize-none')} />
              </Field>
            </div>
          )}

          {/* STEP 10 — Extras */}
          {step === 10 && (
            <div className="space-y-4">
              <h2 className="text-2xl font-semibold">Anything else?</h2>
              <p className="text-sm text-muted-foreground">
                Volunteer work, hobbies, awards — anything that might be relevant.
              </p>
              <Field label="Extra information (one item per line)">
                <textarea
                  {...register('extras')}
                  rows={6}
                  placeholder={"Volunteer mentor at Code First Girls\nSpeaker at London Python Meetup\nChess national champion 2019"}
                  className={cn(inputClass, 'resize-none')}
                />
              </Field>
            </div>
          )}

          {/* Error */}
          {error && (
            <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-md">{error}</p>
          )}

          {/* Navigation */}
          <div className="flex justify-between pt-2">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                ← Back
              </button>
            ) : (
              <span />
            )}

            {step < TOTAL_STEPS ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors"
              >
                Next →
              </button>
            ) : (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Complete setup →'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Helpers ───────────────────────────────────────────────────────────────

function splitComma(s?: string): string[] {
  if (!s) return []
  return s.split(',').map((x) => x.trim()).filter(Boolean)
}

const inputClass =
  'w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'

const addBtn =
  'text-sm text-primary hover:underline underline-offset-4 font-medium'

const removeBtn =
  'text-xs text-muted-foreground hover:text-destructive transition-colors'

function Field({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium leading-none">{label}</label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}
