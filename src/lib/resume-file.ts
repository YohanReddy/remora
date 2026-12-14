import { inflateRawSync } from "node:zlib";
import { readResume, ResumeFileError, submittedText, type ResumeText } from "@/lib/resume-text";

export { docxText, MAX_RESUME_BYTES, ResumeFileError } from "@/lib/resume-text";

const nodeInflate = async (data: Uint8Array) => new Uint8Array(inflateRawSync(data, { maxOutputLength: 20 * 1024 * 1024 }));

/** Plain text of an uploaded PDF or DOCX, parsed on the server. Throws ResumeFileError with a user-facing message. */
export async function resumeText(file: File): Promise<ResumeText> {
  return readResume(new Uint8Array(await file.arrayBuffer()), nodeInflate);
}

/**
 * The resume in an upload form. Browsers normally send `text` and `pages` they extracted themselves
 * (src/lib/resume-file-client.ts), which costs the server no parsing; `file` is the fallback for browsers that couldn't.
 */
export async function resumeFromForm(form: FormData): Promise<ResumeText> {
  const sent = submittedText(form.get("text"), form.get("pages"));
  if (sent) return sent;
  const file = form.get("file");
  if (!(file instanceof File)) throw new ResumeFileError("Upload a PDF or DOCX file.");
  return resumeText(file);
}
