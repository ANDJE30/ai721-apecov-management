/**
 * Mise en forme commune des livrables APECOV (Word) : page de garde, en-têtes, titres numérotés,
 * tableaux, encadrés, figures. Génération : node docs/build/cahier.cjs | manuel.cjs
 */
const fs = require("fs");
const path = require("path");
const d = require("docx");

const C = { navy: "1B2A6B", navy2: "22337D", orange: "E8692A", teal: "1F929E", text: "121A33", muted: "5B6480", light: "EEF2FB", lightOrange: "FFF4ED", border: "CFD5E3", zebra: "F6F7FB" };
const FONT = "Calibri";
const PAGE_W = 11906; // A4 en DXA
const MARGIN = 1247; // 2,2 cm
const CONTENT_W = PAGE_W - 2 * MARGIN; // 9412 DXA
const CONTENT_PX = Math.round((CONTENT_W / 1440) * 96); // ≈ 627 px

/** Typographie française : espaces insécables avant : ; ! ? et dans les guillemets. */
function fr(t) {
  return String(t)
    .replace(/ ([:;!?»])/g, " $1")
    .replace(/« /g, "« ")
    .replace(/(\d) (\d{3})\b/g, "$1 $2");
}

function runs(content, base = {}) {
  const arr = Array.isArray(content) ? content : [content];
  return arr.map((c) =>
    typeof c === "string" ? new d.TextRun({ text: fr(c), font: FONT, ...base }) : new d.TextRun({ font: FONT, ...base, ...c, text: fr(c.text) }),
  );
}

function P(content, opts = {}) {
  return new d.Paragraph({
    children: runs(content, { size: 22, color: C.text, ...(opts.run || {}) }),
    spacing: { after: 120, line: 300, lineRule: d.LineRuleType.AUTO, ...(opts.spacing || {}) },
    alignment: opts.align ?? d.AlignmentType.JUSTIFIED,
    keepNext: opts.keepNext,
    indent: opts.indent,
  });
}

function H(level, text) {
  const map = { 1: d.HeadingLevel.HEADING_1, 2: d.HeadingLevel.HEADING_2, 3: d.HeadingLevel.HEADING_3 };
  return new d.Paragraph({ heading: map[level], children: runs(text), pageBreakBefore: level === 1 });
}

function bullets(items, level = 0, ref = "puces") {
  return items.map(
    (it) =>
      new d.Paragraph({
        numbering: { reference: ref, level },
        children: runs(it, { size: 22, color: C.text }),
        spacing: { after: 60, line: 290, lineRule: d.LineRuleType.AUTO },
      }),
  );
}

function numbered(items, ref) {
  return bullets(items, 0, ref);
}

const cellBorder = { style: d.BorderStyle.SINGLE, size: 4, color: C.border };
const borders = { top: cellBorder, bottom: cellBorder, left: cellBorder, right: cellBorder };

function table(headers, rows, widthsPct, opts = {}) {
  const total = CONTENT_W;
  const widths = widthsPct.map((p) => Math.round((p / 100) * total));
  widths[widths.length - 1] = total - widths.slice(0, -1).reduce((a, b) => a + b, 0);
  const mkCell = (content, i, header, zebra) =>
    new d.TableCell({
      width: { size: widths[i], type: d.WidthType.DXA },
      borders,
      shading: header ? { type: d.ShadingType.CLEAR, color: "auto", fill: C.navy } : zebra ? { type: d.ShadingType.CLEAR, color: "auto", fill: C.zebra } : undefined,
      margins: { top: 70, bottom: 70, left: 110, right: 110 },
      verticalAlign: d.VerticalAlign.CENTER,
      children: String(content)
        .split("\n")
        .map(
          (line) =>
            new d.Paragraph({
              children: runs(line, { size: header ? 19 : opts.size ?? 19, bold: header || (opts.boldFirst && i === 0), color: header ? "FFFFFF" : C.text }),
              spacing: { after: 30, line: 260, lineRule: d.LineRuleType.AUTO },
            }),
        ),
    });
  return new d.Table({
    width: { size: total, type: d.WidthType.DXA },
    columnWidths: widths,
    rows: [
      new d.TableRow({ tableHeader: true, cantSplit: true, children: headers.map((h, i) => mkCell(h, i, true)) }),
      ...rows.map((r, k) => new d.TableRow({ cantSplit: true, children: r.map((c, i) => mkCell(c, i, false, k % 2 === 1)) })),
    ],
  });
}

function callout(title, text, tone = "orange") {
  const fill = tone === "orange" ? C.lightOrange : C.light;
  const bar = tone === "orange" ? C.orange : C.navy;
  return new d.Table({
    width: { size: CONTENT_W, type: d.WidthType.DXA },
    columnWidths: [CONTENT_W],
    rows: [
      new d.TableRow({
        children: [
          new d.TableCell({
            width: { size: CONTENT_W, type: d.WidthType.DXA },
            shading: { type: d.ShadingType.CLEAR, color: "auto", fill },
            borders: { left: { style: d.BorderStyle.SINGLE, size: 24, color: bar }, top: { style: d.BorderStyle.NONE, size: 0, color: "FFFFFF" }, bottom: { style: d.BorderStyle.NONE, size: 0, color: "FFFFFF" }, right: { style: d.BorderStyle.NONE, size: 0, color: "FFFFFF" } },
            margins: { top: 120, bottom: 120, left: 200, right: 200 },
            children: [
              ...(title ? [new d.Paragraph({ children: runs(title, { bold: true, size: 21, color: bar }), spacing: { after: 60 } })] : []),
              ...(Array.isArray(text) ? text : [text]).map((t) => new d.Paragraph({ children: runs(t, { size: 20, color: C.text }), spacing: { after: 40, line: 280, lineRule: d.LineRuleType.AUTO } })),
            ],
          }),
        ],
      }),
    ],
  });
}

function spacer(after = 120) {
  return new d.Paragraph({ children: [], spacing: { after } });
}

/** Dimensions d'une image PNG ou JPEG (sans dépendance). */
function imageSize(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), type: "png" };
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7), type: "jpg" };
    i += 2 + len;
  }
  throw new Error("Format d'image non reconnu");
}

let figureNo = 0;
function figure(file, caption, opts = {}) {
  const buf = fs.readFileSync(file);
  const { w, h, type } = imageSize(buf);
  const maxW = Math.round(CONTENT_PX * (opts.widthPct ?? 100) / 100);
  const maxH = opts.maxH ?? 820;
  let width = maxW;
  let height = Math.round((h / w) * width);
  if (height > maxH) {
    height = maxH;
    width = Math.round((w / h) * height);
  }
  figureNo++;
  return [
    new d.Paragraph({
      alignment: d.AlignmentType.CENTER,
      keepNext: true,
      spacing: { before: 120, after: 60, line: 240, lineRule: d.LineRuleType.AUTO },
      children: [new d.ImageRun({ type, data: buf, transformation: { width, height }, altText: { title: caption, description: caption, name: path.basename(file) } })],
    }),
    new d.Paragraph({
      alignment: d.AlignmentType.CENTER,
      spacing: { after: 220 },
      children: runs(`Figure ${figureNo}. ${caption}`, { italics: true, size: 18, color: C.muted }),
    }),
  ];
}

function cover({ logo, kind, title, subtitle, meta }) {
  const logoBuf = fs.readFileSync(logo);
  return [
    new d.Paragraph({ children: [], spacing: { before: 600 } }),
    new d.Paragraph({ alignment: d.AlignmentType.CENTER, spacing: { line: 240, lineRule: d.LineRuleType.AUTO }, children: [new d.ImageRun({ type: "png", data: logoBuf, transformation: { width: 170, height: 170 }, altText: { title: "Logo APECOV", description: "Logo APECOV", name: "logo" } })] }),
    new d.Paragraph({ alignment: d.AlignmentType.CENTER, spacing: { before: 280, after: 80 }, children: runs("ASSOCIATION DU PERSONNEL DU COLLÈGE FRANÇOIS-XAVIER VOGT", { bold: true, size: 22, color: C.navy, characterSpacing: 20 }) }),
    new d.Paragraph({ alignment: d.AlignmentType.CENTER, spacing: { after: 500 }, children: runs("Yaoundé, Cameroun · « Ora et Labora »", { size: 20, color: C.muted, italics: true }) }),
    new d.Paragraph({
      alignment: d.AlignmentType.CENTER,
      border: { top: { style: d.BorderStyle.SINGLE, size: 18, color: C.orange, space: 12 } },
      spacing: { before: 200, after: 120 },
      children: runs(kind, { bold: true, size: 26, color: C.orange, characterSpacing: 40 }),
    }),
    new d.Paragraph({ alignment: d.AlignmentType.CENTER, spacing: { after: 160 }, children: runs(title, { bold: true, size: 48, color: C.navy }) }),
    new d.Paragraph({
      alignment: d.AlignmentType.CENTER,
      border: { bottom: { style: d.BorderStyle.SINGLE, size: 18, color: C.orange, space: 12 } },
      spacing: { after: 700 },
      children: runs(subtitle, { size: 26, color: C.navy2 }),
    }),
    table(
      ["Rubrique", "Information"],
      meta,
      [32, 68],
      { boldFirst: true, size: 20 },
    ),
    new d.Paragraph({
      alignment: d.AlignmentType.CENTER,
      spacing: { before: 400 },
      children: [
        ...runs("Une application ", { size: 20, color: C.muted }),
        ...runs("AI721", { bold: true, size: 20, color: C.navy }),
        ...runs(" · « Per ardua, ad astra »", { size: 20, color: C.orange, italics: true }),
      ],
    }),
    new d.Paragraph({ children: [new d.PageBreak()] }),
  ];
}

function toc() {
  return [
    new d.Paragraph({ children: runs("Sommaire", { bold: true, size: 32, color: C.navy }), spacing: { after: 200 } }),
    new d.TableOfContents("Sommaire", { hyperlink: true, headingStyleRange: "1-2" }),
  ];
}

function buildDocument({ title, shortTitle, version, children }) {
  const header = new d.Header({
    children: [
      new d.Paragraph({
        alignment: d.AlignmentType.RIGHT,
        border: { bottom: { style: d.BorderStyle.SINGLE, size: 6, color: C.orange, space: 4 } },
        children: runs(`APECOV · ${shortTitle} · ${version}`, { size: 16, color: C.muted }),
      }),
    ],
  });
  const footer = new d.Footer({
    children: [
      new d.Paragraph({
        alignment: d.AlignmentType.CENTER,
        children: [
          new d.TextRun({ text: "AI721 · « Per ardua, ad astra »   ·   ", font: FONT, size: 16, color: C.muted, italics: true }),
          new d.TextRun({ text: "Page ", font: FONT, size: 16, color: C.muted }),
          new d.TextRun({ children: [d.PageNumber.CURRENT], font: FONT, size: 16, color: C.muted }),
          new d.TextRun({ text: " sur ", font: FONT, size: 16, color: C.muted }),
          new d.TextRun({ children: [d.PageNumber.TOTAL_PAGES], font: FONT, size: 16, color: C.muted }),
        ],
      }),
    ],
  });
  const heading = (size, color, before, after, extra = {}) => ({
    run: { font: FONT, size, bold: true, color },
    paragraph: { spacing: { before, after }, keepNext: true, keepLines: true, ...extra },
  });
  return new d.Document({
    creator: "AI721",
    title,
    description: title,
    features: { updateFields: true },
    styles: {
      default: { document: { run: { font: FONT, size: 22, color: C.text }, paragraph: { spacing: { line: 276, lineRule: d.LineRuleType.AUTO } } } },
      paragraphStyles: [
        { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, ...heading(34, C.navy, 120, 220, { outlineLevel: 0, border: { bottom: { style: d.BorderStyle.SINGLE, size: 12, color: C.orange, space: 6 } } }) },
        { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, ...heading(27, C.navy2, 300, 140, { outlineLevel: 1 }) },
        { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true, ...heading(23, C.orange, 220, 100, { outlineLevel: 2 }) },
      ],
    },
    numbering: {
      config: [
        {
          reference: "puces",
          levels: [
            { level: 0, format: d.LevelFormat.BULLET, text: "▪", alignment: d.AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 260 } }, run: { color: C.orange } } },
            { level: 1, format: d.LevelFormat.BULLET, text: "–", alignment: d.AlignmentType.LEFT, style: { paragraph: { indent: { left: 950, hanging: 260 } } } },
          ],
        },
        ...Array.from({ length: 30 }, (_, k) => ({
          reference: `num${k}`,
          levels: [{ level: 0, format: d.LevelFormat.DECIMAL, text: "%1.", alignment: d.AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 320 } }, run: { bold: true, color: C.navy } } }],
        })),
      ],
    },
    sections: [
      {
        properties: { page: { size: { width: PAGE_W, height: 16838 }, margin: { top: 1300, bottom: 1200, left: MARGIN, right: MARGIN, header: 600, footer: 600 } }, titlePage: true },
        headers: { default: header, first: new d.Header({ children: [] }) },
        footers: { default: footer, first: new d.Footer({ children: [] }) },
        children,
      },
    ],
  });
}

async function save(doc, file) {
  const buf = await d.Packer.toBuffer(doc);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  console.log("Écrit :", file, Math.round(buf.length / 1024), "Ko");
}

module.exports = { d, C, fr, P, H, bullets, numbered, table, callout, spacer, figure, cover, toc, buildDocument, save, runs };
