'use client'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { PersonalInfo } from '@/types'

interface Props {
  data: PersonalInfo
  onChange: (data: PersonalInfo) => void
}

export function PersonalInfoSection({ data, onChange }: Props) {
  const update = (field: keyof PersonalInfo, value: string) => {
    onChange({ ...data, [field]: value })
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="name">Full Name *</Label>
        <Input
          id="name"
          value={data.name}
          onChange={(e) => update('name', e.target.value)}
          placeholder="Jane Smith"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email *</Label>
        <Input
          id="email"
          type="email"
          value={data.email}
          onChange={(e) => update('email', e.target.value)}
          placeholder="jane@example.com"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="phone">Phone</Label>
        <Input
          id="phone"
          value={data.phone}
          onChange={(e) => update('phone', e.target.value)}
          placeholder="+1 555 000 0000"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="location">Location</Label>
        <Input
          id="location"
          value={data.location}
          onChange={(e) => update('location', e.target.value)}
          placeholder="San Francisco, CA"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="linkedin">LinkedIn URL</Label>
        <Input
          id="linkedin"
          value={data.linkedin}
          onChange={(e) => update('linkedin', e.target.value)}
          placeholder="https://linkedin.com/in/..."
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="github">GitHub URL</Label>
        <Input
          id="github"
          value={data.github}
          onChange={(e) => update('github', e.target.value)}
          placeholder="https://github.com/..."
        />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="website">Personal Website</Label>
        <Input
          id="website"
          value={data.website}
          onChange={(e) => update('website', e.target.value)}
          placeholder="https://..."
        />
      </div>
    </div>
  )
}
