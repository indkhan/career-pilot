"use client";

import mammoth from "mammoth";

import { makeId } from "@/lib/utils";
import type { ExtraFile } from "@/lib/types";

async function extractPdfText(file: File) {
  const pdfjsLib = await import("pdfjs-dist");
  const bytes = await file.arrayBuffer();
  pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
  const pdf = await pdfjsLib.getDocument(new Uint8Array(bytes)).promise;

  const pages: string[] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    pages.push(
      content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim(),
    );
  }

  return pages.join("\n\n").trim();
}

async function extractDocxText(file: File) {
  const buffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({
    arrayBuffer: buffer,
  });
  return result.value.trim();
}

export async function extractTextFromFile(file: File) {
  const lowerName = file.name.toLowerCase();

  if (
    file.type.startsWith("text/") ||
    lowerName.endsWith(".tex") ||
    lowerName.endsWith(".md") ||
    lowerName.endsWith(".json")
  ) {
    return file.text();
  }

  if (lowerName.endsWith(".docx")) {
    return extractDocxText(file);
  }

  if (lowerName.endsWith(".pdf")) {
    return extractPdfText(file);
  }

  return "";
}

export async function parseExtraFiles(files: FileList | File[]) {
  const list = Array.from(files);

  const parsed = await Promise.all(
    list.map(async (file) => ({
      id: makeId("file"),
      name: file.name,
      mimeType: file.type || "application/octet-stream",
      text: await extractTextFromFile(file),
      uploadedAt: new Date().toISOString(),
    })),
  );

  return parsed as ExtraFile[];
}
