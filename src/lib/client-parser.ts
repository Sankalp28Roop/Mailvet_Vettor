import PostalMime from "postal-mime";

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_EMAIL_CHARS = 25_000;
export const MAX_RESUME_CHARS = 60_000;

const RESUME_EXTENSIONS = new Set(["pdf", "docx", "txt", "md"]);
const EMAIL_EXTENSIONS = new Set(["eml", "txt"]);

function getExtension(filename: string): string {
  const parts = filename.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

export function normalizeText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function cleanIncomingMessage(raw: string): string {
  return raw
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/^(forwarded message|forwarded|---+\s*forwarded\s*---+)\s*/gim, "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

async function extractPdfTextBrowser(arrayBuffer: ArrayBuffer): Promise<string> {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
  });
  const pdf = await loadingTask.promise;

  const pageTexts: string[] = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .filter(Boolean);
    pageTexts.push(strings.join(" "));
  }

  return pageTexts.join("\n\n");
}

async function extractDocxTextBrowser(arrayBuffer: ArrayBuffer): Promise<string> {
  const mammothModule = await import("mammoth/mammoth.browser");
  const result = await mammothModule.extractRawText({ arrayBuffer });
  return result.value ?? "";
}

export async function parseResumeFileClient(file: File): Promise<string> {
  if (file.size === 0) {
    throw new Error("The selected resume file is empty.");
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("Resume file exceeds the 5 MB size limit.");
  }

  const ext = getExtension(file.name);
  if (!RESUME_EXTENSIONS.has(ext)) {
    throw new Error(
      "Unsupported resume format. Please select a .pdf, .docx, .txt, or .md file."
    );
  }

  let extracted = "";
  if (ext === "pdf") {
    const buffer = await file.arrayBuffer();
    extracted = await extractPdfTextBrowser(buffer);
  } else if (ext === "docx") {
    const buffer = await file.arrayBuffer();
    extracted = await extractDocxTextBrowser(buffer);
  } else {
    extracted = await file.text();
  }

  const cleaned = normalizeText(extracted);
  if (!cleaned) {
    throw new Error(
      "Could not extract readable text from this file. Try pasting your resume text directly."
    );
  }

  return cleaned.slice(0, MAX_RESUME_CHARS);
}

export async function parseEmailFileClient(file: File): Promise<{
  subject?: string;
  sender?: string;
  body: string;
}> {
  if (file.size === 0) {
    throw new Error("The selected email file is empty.");
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("Email file exceeds the 5 MB size limit.");
  }

  const ext = getExtension(file.name);
  if (!EMAIL_EXTENSIONS.has(ext)) {
    throw new Error(
      "Unsupported email format. Please drop an .eml or .txt file."
    );
  }

  if (ext === "txt") {
    const body = cleanIncomingMessage(await file.text());
    if (!body) {
      throw new Error("The selected email text file is empty.");
    }
    return { body: body.slice(0, MAX_EMAIL_CHARS) };
  }

  const buffer = await file.arrayBuffer();
  const parsed = await PostalMime.parse(buffer);

  const senderParts: string[] = [];
  if (parsed.from?.name) senderParts.push(parsed.from.name);
  if (parsed.from?.address) {
    senderParts.push(
      parsed.from.name ? `<${parsed.from.address}>` : parsed.from.address
    );
  }

  const rawBody =
    parsed.text?.trim() || (parsed.html ? stripHtml(parsed.html) : "");
  const body = cleanIncomingMessage(rawBody);

  if (!body) {
    throw new Error("Could not extract readable text from the .eml file.");
  }

  return {
    subject: parsed.subject?.trim() || undefined,
    sender: senderParts.join(" ").trim() || undefined,
    body: body.slice(0, MAX_EMAIL_CHARS),
  };
}
