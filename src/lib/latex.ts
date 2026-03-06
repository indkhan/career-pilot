export type LatexFailureStage =
  | "precheck"
  | "compile"
  | "repair"
  | "repair_compile"
  | "generate";

export interface LatexCompileSuccess {
  ok: true;
  base64: string;
  sanitizedLatex: string;
}

export interface LatexCompileFailure {
  ok: false;
  error: string;
  compileLog: string;
  sanitizedLatex: string;
  stage: LatexFailureStage;
}

export type LatexCompileResult = LatexCompileSuccess | LatexCompileFailure;

function normalizeQuotes(input: string) {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"');
}

export function sanitizeLatexOutput(latex: string) {
  let sanitized = normalizeQuotes(latex).trim();

  sanitized = sanitized.replace(/^```(?:latex)?\s*/i, "").replace(/\s*```$/, "").trim();

  const documentIndex = sanitized.indexOf("\\documentclass");
  if (documentIndex > 0) {
    sanitized = sanitized.slice(documentIndex).trim();
  }

  const beginIndex = sanitized.indexOf("\\begin{document}");
  const endIndex = sanitized.lastIndexOf("\\end{document}");
  if (beginIndex >= 0 && endIndex > beginIndex) {
    sanitized = sanitized.slice(0, endIndex + "\\end{document}".length).trim();
  }

  return sanitized;
}

export function precheckLatex(latex: string): LatexCompileFailure | null {
  const sanitizedLatex = sanitizeLatexOutput(latex);

  if (!sanitizedLatex) {
    return {
      ok: false,
      error: "Generated LaTeX was empty after sanitization.",
      compileLog: "No LaTeX content remained after removing wrappers or extra prose.",
      sanitizedLatex,
      stage: "precheck",
    };
  }

  if (!sanitizedLatex.includes("\\documentclass")) {
    return {
      ok: false,
      error: "Generated output is missing \\documentclass.",
      compileLog: "The model did not return a full LaTeX document.",
      sanitizedLatex,
      stage: "precheck",
    };
  }

  if (!sanitizedLatex.includes("\\begin{document}") || !sanitizedLatex.includes("\\end{document}")) {
    return {
      ok: false,
      error: "Generated output is missing \\begin{document} or \\end{document}.",
      compileLog: "The model returned an incomplete LaTeX document.",
      sanitizedLatex,
      stage: "precheck",
    };
  }

  return null;
}

export async function compileLatexWithService(latex: string): Promise<LatexCompileResult> {
  const precheck = precheckLatex(latex);
  if (precheck) {
    return precheck;
  }

  const sanitizedLatex = sanitizeLatexOutput(latex);
  const form = new FormData();
  form.append("file", new Blob([sanitizedLatex], { type: "text/plain" }), "document.tex");

  try {
    const upstream = await fetch("https://latexonline.cc/compile", {
      method: "POST",
      body: form,
    });

    if (!upstream.ok) {
      const compileLog = (await upstream.text()).slice(0, 4000);
      return {
        ok: false,
        error: compileLog || "LaTeX compilation failed.",
        compileLog: compileLog || "No compile log returned by the upstream compiler.",
        sanitizedLatex,
        stage: "compile",
      };
    }

    const pdf = await upstream.arrayBuffer();
    return {
      ok: true,
      base64: Buffer.from(pdf).toString("base64"),
      sanitizedLatex,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "LaTeX compilation failed.";
    return {
      ok: false,
      error: message,
      compileLog: message,
      sanitizedLatex,
      stage: "compile",
    };
  }
}
