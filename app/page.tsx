import Link from 'next/link'

export default function LandingPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 bg-background">
      <div className="max-w-2xl text-center space-y-6">
        <h1 className="text-5xl font-bold tracking-tight text-foreground">
          CVCraft
        </h1>
        <p className="text-xl text-muted-foreground">
          AI-powered CV &amp; cover letter tailored to every job in minutes.
        </p>
        <div className="flex gap-4 justify-center">
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors"
          >
            Get started — it&apos;s free
          </Link>
        </div>
        <p className="text-sm text-muted-foreground">
          3 free generations · No credit card required
        </p>
      </div>
    </main>
  )
}
