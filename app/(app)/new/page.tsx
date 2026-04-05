import JDUploadForm from '@/components/forms/JDUploadForm'

export const dynamic = 'force-dynamic'

export default function NewApplicationPage() {
  return (
    <div className="p-8 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-2xl font-bold">New application</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Paste a job description and we&apos;ll tailor your CV in minutes.
        </p>
      </div>
      <JDUploadForm />
    </div>
  )
}
