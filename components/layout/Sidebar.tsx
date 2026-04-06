'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

const navItems = [
  { href: '/dashboard', label: 'Applications' },
  { href: '/new', label: 'New application' },
  { href: '/onboarding', label: 'Profile' },
]

export function Sidebar() {
  const pathname = usePathname()
  const supabase = createClient()
  const router = useRouter()

  async function signOut() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <aside className="flex flex-col w-56 min-h-screen border-r border-border bg-background px-4 py-6">
      <Link href="/dashboard" className="text-xl font-bold tracking-tight mb-8">
        CVCraft
      </Link>

      <nav className="flex-1 space-y-1">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors',
              pathname.startsWith(item.href)
                ? 'bg-accent text-accent-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      <button
        onClick={signOut}
        className="text-sm text-muted-foreground hover:text-foreground transition-colors text-left px-3 py-2"
      >
        Sign out
      </button>
    </aside>
  )
}
