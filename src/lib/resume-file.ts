import { inflateRawSync } from "node:zlib";
import { extractText, getDocumentProxy } from "unpdf";
import { decodeEntities } from "@/ingest/normalize";

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;

export class ResumeFileError extends Error {}

/** Plain text of a PDF or DOCX resume, read in memory. Throws ResumeFileError with a user-facing message. */
export async function resumeText(file: File): Promise<{ text: string; pages: number }> {
  if (file.size === 0) throw new ResumeFileError("Upload a PDF or DOCX file.");
  if (file.size > MAX_RESUME_BYTES) throw new ResumeFileError("The file must be under 5 MB.");
  const buf = new Uint8Array(await file.arrayBuffer());
  const magic = String.fromCharCode(...buf.slice(0, 4));

  if (magic === "%PDF") {
    try {
      const r = await extractText(await getDocumentProxy(buf), { mergePages: true });
      return { text: Array.isArray(r.text) ? r.text.join("\n") : r.text, pages: r.totalPages };
    } catch {
      throw new ResumeFileError("We couldn't read that PDF. Try exporting it again.");
    }
  }
  if (magic === "PK\u0003\u0004") {
    const xml = zipEntry(buf, "word/document.xml");
    if (!xml) throw new ResumeFileError("That doesn't look like a Word document. Upload a PDF or DOCX.");
    const text = docxText(new TextDecoder().decode(xml));
    // Word has no fixed pages; ~500 words a page is close enough for the length check.
    return { text, pages: Math.max(1, Math.round(text.split(/\s+/).length / 500)) };
  }
  throw new ResumeFileError("Upload a PDF or DOCX file.");
}

/** Word XML to text: paragraphs become lines, tabs and breaks are kept, everything else is dropped. */
export function docxText(xml: string) {
  return decodeEntities(
    xml
      .replace(/<w:tab\/>/g, "\t")
      .replace(/<w:br[^>]*\/>/g, "\n")
      .replace(/<\/w:p>/g, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** One file out of a ZIP archive, found through the central directory. Stored or deflated entries only. */
function zipEntry(buf: Uint8Array, name: string): Uint8Array | null {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;
  const entries = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  for (let n = 0; n < entries && p + 46 <= buf.length; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) return null;
    const method = dv.getUint16(p + 10, true);
    const size = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    if (dec.decode(buf.subarray(p + 46, p + 46 + nameLen)) === name) {
      if (local + 30 > buf.length || dv.getUint32(local, true) !== 0x04034b50) return null;
      const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
      const data = buf.subarray(start, start + size);
      try {
        if (method === 0) return data;
        if (method === 8) return new Uint8Array(inflateRawSync(data, { maxOutputLength: 20 * 1024 * 1024 }));
      } catch {
        return null;
      }
      return null;
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}
