import "server-only";
import { sha256 } from "./crypto";
import { activeContentReason } from "./security-policy";

export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024; // 3 Mo (limite des fonctions : 4,5 Mo)

const SIGNATURES: { mime: string; ext: string; check: (b: Buffer) => boolean }[] = [
  { mime: "application/pdf", ext: "pdf", check: (b) => b.subarray(0, 5).toString("latin1") === "%PDF-" },
  { mime: "image/png", ext: "png", check: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/jpeg", ext: "jpg", check: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: "image/webp",
    ext: "webp",
    check: (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP",
  },
  {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ext: "docx",
    // Archive ZIP contenant bien un document Word (et pas n'importe quelle archive).
    check: (b) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04 && b.includes("[Content_Types].xml") && b.includes("word/"),
  },
];

export type CheckedFile = { fileName: string; mimeType: string; size: number; sha256: string; data: Buffer };

/** Valide un fichier envoyé : taille, type réel (octets magiques), nom assaini. */
export async function checkUpload(file: File | null, opts: { required?: boolean } = {}): Promise<CheckedFile | null | string> {
  if (!file || file.size === 0) return opts.required ? "Fichier requis." : null;
  if (file.size > MAX_UPLOAD_BYTES) return "Fichier trop volumineux (3 Mo maximum).";
  const data = Buffer.from(await file.arrayBuffer());
  const sig = SIGNATURES.find((s) => s.check(data));
  if (!sig) return "Type de fichier non autorisé (PDF, PNG, JPEG, WEBP ou DOCX).";
  const active = activeContentReason(sig.mime, data);
  if (active) return active;
  const base = file.name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/\.[^.]+$/, "")
    .slice(0, 80);
  return { fileName: `${base || "document"}.${sig.ext}`, mimeType: sig.mime, size: data.length, sha256: sha256(data), data };
}
