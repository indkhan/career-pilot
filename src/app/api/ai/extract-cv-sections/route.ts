import { extractCvSectionsFromLatex } from "@/lib/cv-sections";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { latex } = (await request.json()) as { latex: string };

    if (!latex?.trim()) {
      return Response.json({ error: "Missing base CV LaTeX." }, { status: 400 });
    }

    return Response.json(extractCvSectionsFromLatex(latex));
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "CV section extraction failed.",
      },
      { status: 400 },
    );
  }
}
