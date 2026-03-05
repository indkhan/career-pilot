'use client'

import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { STATUS_LABELS, STATUS_COLORS } from '@/lib/constants'
import type { Application } from '@/types'
import { Building2, Briefcase, Calendar, FileText, Trash2 } from 'lucide-react'

interface Props {
  app: Application
  onDelete: (id: string) => void
}

function docCount(app: Application) {
  let count = 0
  if (app.documents.cvLatex) count++
  if (app.documents.coverLetterLatex) count++
  if (app.documents.emailText) count++
  return count
}

export function ApplicationCard({ app, onDelete }: Props) {
  const router = useRouter()
  const date = new Date(app.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  const docs = docCount(app)

  return (
    <Card
      className="cursor-pointer hover:shadow-md transition-shadow group"
      onClick={() => router.push(`/apply/${app.id}`)}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold truncate">{app.companyName}</p>
            <p className="text-sm text-muted-foreground truncate">{app.roleName}</p>
          </div>
          <Badge className={`text-xs shrink-0 ${STATUS_COLORS[app.status]}`}>
            {STATUS_LABELS[app.status]}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex items-center gap-4 text-xs text-muted-foreground mt-2">
          <span className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {date}
          </span>
          <span className="flex items-center gap-1">
            <FileText className="h-3.5 w-3.5" />
            {docs} doc{docs !== 1 ? 's' : ''}
          </span>
        </div>
        <div className="flex justify-end mt-3">
          <Button
            size="sm"
            variant="ghost"
            className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
            onClick={(e) => { e.stopPropagation(); onDelete(app.id) }}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
