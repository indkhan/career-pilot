export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(request: Request) {
  try {
    const { latex } = await request.json()

    if (!latex || typeof latex !== 'string') {
      return new Response('Invalid LaTeX content', { status: 400 })
    }

    // Use latexonline.cc to compile LaTeX
    const formData = new FormData()
    const blob = new Blob([latex], { type: 'text/plain' })
    formData.append('file', blob, 'document.tex')

    const response = await fetch('https://latexonline.cc/compile', {
      method: 'POST',
      body: formData,
    })

    if (!response.ok) {
      const errorText = await response.text()
      return new Response(
        JSON.stringify({ error: `Compilation failed: ${errorText.slice(0, 500)}` }),
        { status: 422, headers: { 'Content-Type': 'application/json' } }
      )
    }

    const pdfBytes = await response.arrayBuffer()

    return new Response(pdfBytes, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'inline; filename="document.pdf"',
      },
    })
  } catch (error) {
    console.error('Compile API error:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Compilation failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}
