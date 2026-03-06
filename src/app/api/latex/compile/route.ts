import { compileLatexWithService } from "@/lib/latex";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const { latex } = (await request.json()) as { latex: string };

    if (!latex?.trim()) {
      return Response.json({ error: "Missing LaTeX source." }, { status: 400 });
    }

    const result = await compileLatexWithService(latex);

    if (!result.ok) {
      return Response.json(
        {
          error: result.error,
          compileLog: result.compileLog,
          sanitizedLatex: result.sanitizedLatex,
          stage: result.stage,
        },
        { status: 422 },
      );
    }

    return Response.json({ base64: result.base64, sanitizedLatex: result.sanitizedLatex });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "LaTeX compilation failed." },
      { status: 500 },
    );
  }
}
