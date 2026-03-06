export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const { latex } = (await request.json()) as { latex: string };

    if (!latex?.trim()) {
      return Response.json({ error: "Missing LaTeX source." }, { status: 400 });
    }

    const form = new FormData();
    form.append("file", new Blob([latex], { type: "text/plain" }), "document.tex");

    const upstream = await fetch("https://latexonline.cc/compile", {
      method: "POST",
      body: form,
    });

    if (!upstream.ok) {
      const error = await upstream.text();
      return Response.json({ error: error.slice(0, 1200) }, { status: 422 });
    }

    const pdf = await upstream.arrayBuffer();
    const base64 = Buffer.from(pdf).toString("base64");

    return Response.json({ base64 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "LaTeX compilation failed." },
      { status: 500 },
    );
  }
}
