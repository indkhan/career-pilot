'use client'

import { useState, useEffect, useCallback } from 'react'
import type { Application, DocumentToggles } from '@/types'

const STORAGE_KEY = 'aicvcl_applications'

function loadApplications(): Application[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    return JSON.parse(raw)
  } catch {
    return []
  }
}

function saveToStorage(apps: Application[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(apps))
  } catch {
    console.error('Failed to save applications to localStorage')
  }
}

export function useApplications() {
  const [applications, setApplications] = useState<Application[]>([])
  const [isLoaded, setIsLoaded] = useState(false)

  useEffect(() => {
    setApplications(loadApplications())
    setIsLoaded(true)
  }, [])

  const createApplication = useCallback(
    (companyName: string, roleName: string, toggles: DocumentToggles): Application => {
      const now = new Date().toISOString()
      const app: Application = {
        id: crypto.randomUUID(),
        companyName,
        roleName,
        jobDescription: '',
        status: 'draft',
        phase: 'jd_input',
        toggles,
        messages: [],
        documents: {
          cvLatex: null,
          cvPdfUrl: null,
          coverLetterLatex: null,
          coverLetterPdfUrl: null,
          emailText: null,
        },
        createdAt: now,
        updatedAt: now,
      }
      setApplications((prev) => {
        const next = [app, ...prev]
        saveToStorage(next)
        return next
      })
      return app
    },
    []
  )

  const updateApplication = useCallback(
    (id: string, updates: Partial<Application>) => {
      setApplications((prev) => {
        const next = prev.map((app) =>
          app.id === id
            ? { ...app, ...updates, updatedAt: new Date().toISOString() }
            : app
        )
        saveToStorage(next)
        return next
      })
    },
    []
  )

  const deleteApplication = useCallback((id: string) => {
    setApplications((prev) => {
      const next = prev.filter((app) => app.id !== id)
      saveToStorage(next)
      return next
    })
  }, [])

  const getApplication = useCallback(
    (id: string) => applications.find((app) => app.id === id),
    [applications]
  )

  return {
    applications,
    isLoaded,
    createApplication,
    updateApplication,
    deleteApplication,
    getApplication,
  }
}
