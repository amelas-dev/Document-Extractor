import { PDFParse } from 'pdf-parse';
// Pre-load pdfjs-dist worker on the main thread so pdfjs skips the dynamic
// import("./pdf.worker.mjs") which fails under Turbopack's chunk resolution.
// @ts-expect-error — untyped .mjs worker module; exports WorkerMessageHandler
import * as pdfjsWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';

if (typeof (globalThis as Record<string, unknown>).pdfjsWorker === 'undefined') {
  (globalThis as Record<string, unknown>).pdfjsWorker = pdfjsWorker;
}

/**
 * Extracts text from a PDF buffer with per-page markers for citation tracking.
 * Returns structured text with `--- Page N ---` delimiters so the AI can
 * report accurate sourcePage values in citations.
 */
export async function extractPdfText(
  buffer: Buffer
): Promise<{ text: string; hasText: boolean; pageCount: number }> {
  const parser = new PDFParse({ data: buffer, verbosity: 0 });
  const result = await parser.getText();
  await parser.destroy();

  const pageCount = result.total;

  // Build page-marked text from per-page results
  const parts: string[] = [];
  for (const page of result.pages) {
    parts.push(`\n--- Page ${page.num} ---\n${page.text}`);
  }

  const text = parts.join('\n');
  const hasText = text.trim().length > 200;

  return { text, hasText, pageCount };
}
