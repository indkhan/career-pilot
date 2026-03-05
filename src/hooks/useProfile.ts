'use client'

import { useState, useEffect, useCallback } from 'react'
import type { Profile } from '@/types'
import { DEFAULT_PROFILE } from '@/lib/constants'

const STORAGE_KEY = 'aicvcl_profile'

function loadProfile(): Profile {
  if (typeof window === 'undefined') return DEFAULT_PROFILE
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_PROFILE
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) }
  } catch {
    return DEFAULT_PROFILE
  }
}

export function useProfile() {
  const [profile, setProfileState] = useState<Profile>(DEFAULT_PROFILE)
  const [isLoaded, setIsLoaded] = useState(false)

  useEffect(() => {
    setProfileState(loadProfile())
    setIsLoaded(true)
  }, [])

  const saveProfile = useCallback((updates: Partial<Profile>) => {
    setProfileState((prev) => {
      const next = { ...prev, ...updates }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {
        console.error('Failed to save profile to localStorage')
      }
      return next
    })
  }, [])

  const isProfileComplete = useCallback((p: Profile) => {
    return !!(p.personalInfo.name && p.personalInfo.email)
  }, [])

  const clearProfile = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    setProfileState(DEFAULT_PROFILE)
  }, [])

  return { profile, saveProfile, isLoaded, isProfileComplete, clearProfile }
}
