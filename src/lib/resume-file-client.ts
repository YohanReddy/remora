import type { ResumeText } from "@/lib/resume-text";

/** Raw-deflate inflater from the browser's own DecompressionStream, for DOCX. */
async function browserInflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * The upload form for a resume, with the text read in the browser so the server doesn't parse the file.
 * Wrong type, too big or no text: throws ResumeFileError for the form to show, without a request. If the browser
 * can't read the file at all (no DecompressionStream, PDF reader trouble), the file is uploaded for the server to read.
 */
export async function resumeForm(file: File, extra: Record<string, string> = {}): Promise<FormData> {
  const fd = new FormData();
  for (const [k, v] of Object.entries(extra)) fd.set(k, v);
  // Loaded on demand: the PDF reader is large and only needed once someone picks a file.
  const { readResume, ResumeFileError, MAX_RESUME_BYTES } = await import("@/lib/resume-text");
  const buf = new Uint8Array(await file.arrayBuffer());
  // What the server would reject anyway is answered here, without a request.
  const magic = String.fromCharCode(...buf.slice(0, 4));
  if (buf.length === 0 || (magic !== "%PDF" && magic !== "PK\u0003\u0004")) throw new ResumeFileError("Upload a PDF or DOCX file.");
  if (buf.length > MAX_RESUME_BYTES) throw new ResumeFileError("The file must be under 5 MB.");
  let read: ResumeText | null = null;
  try {
    read = await readResume(buf, browserInflate);
  } catch {
    // The browser couldn't read it (old browser, PDF reader trouble): let the server try.
  }
  if (read && !read.text.trim()) throw new ResumeFileError("We couldn't find any text in that file. If it's a scan, export it from a word processor instead.");
  if (read) {
    fd.set("text", read.text);
    fd.set("pages", String(read.pages));
  } else {
    fd.set("file", file);
  }
  return fd;
}
