/**
 * ATS-friendly resume template: single column, standard fonts, plain text headings,
 * simple bullets, no tables, images or text boxes. Used for both DOCX and PDF export.
 */
export type BlockType = 'name' | 'contact' | 'heading' | 'bullet' | 'text' | 'blank';
export interface Block { type: BlockType; text: string; }

const HEADING = /^[A-Z][A-Z &/]{2,}$/;

export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let seenName = false;
  let seenHeading = false;
  let lastBlank = true;
  for (const raw of text.split('\n')) {
    const t = raw.trim();
    if (!t) {
      if (!lastBlank) blocks.push({ type: 'blank', text: '' });
      lastBlank = true;
      continue;
    }
    lastBlank = false;
    if (!seenName) { blocks.push({ type: 'name', text: t }); seenName = true; continue; }
    if (HEADING.test(t)) { blocks.push({ type: 'heading', text: t }); seenHeading = true; continue; }
    if (t.startsWith('•')) { blocks.push({ type: 'bullet', text: t.replace(/^•\s*/, '') }); continue; }
    blocks.push({ type: seenHeading ? 'text' : 'contact', text: t });
  }
  return blocks;
}

export async function buildDocx(text: string): Promise<Blob> {
  const { Document, Packer, Paragraph, TextRun, AlignmentType, BorderStyle } = await import('docx');
  const children: InstanceType<typeof Paragraph>[] = [];
  for (const b of parseBlocks(text)) {
    switch (b.type) {
      case 'name':
        children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [new TextRun({ text: b.text, bold: true, size: 36 })] }));
        break;
      case 'contact':
        children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 20 }, children: [new TextRun({ text: b.text, size: 20, color: '374151' })] }));
        break;
      case 'heading':
        children.push(new Paragraph({
          spacing: { before: 240, after: 100 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: '1E3A8A', space: 2 } },
          children: [new TextRun({ text: b.text, bold: true, size: 24, color: '1E3A8A' })],
        }));
        break;
      case 'bullet':
        children.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 40 }, children: [new TextRun({ text: b.text })] }));
        break;
      case 'text':
        children.push(new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: b.text })] }));
        break;
      default:
        break; // spacing is handled by paragraph spacing
    }
  }
  const doc = new Document({
    title: 'Resume',
    styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
    sections: [{ properties: { page: { margin: { top: 720, bottom: 720, left: 900, right: 900 } } }, children }],
  });
  return Packer.toBlob(doc);
}

export async function buildPdf(text: string): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.setProperties({ title: 'Resume' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const m = 50;
  const maxW = W - 2 * m;
  let y = m;
  const clean = (s: string) => s.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '');
  const ensure = (h: number) => {
    if (y + h > H - m) { doc.addPage(); y = m; }
  };
  const write = (s: string, x: number, width: number, size: number, lh: number, align: 'left' | 'center' = 'left') => {
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(clean(s), width) as string[];
    for (const l of lines) {
      ensure(lh);
      if (align === 'center') doc.text(l, W / 2, y + size, { align: 'center' });
      else doc.text(l, x, y + size);
      y += lh;
    }
  };
  for (const b of parseBlocks(text)) {
    switch (b.type) {
      case 'name':
        doc.setFont('helvetica', 'bold'); doc.setTextColor(17, 24, 39);
        write(b.text, m, maxW, 20, 26, 'center');
        break;
      case 'contact':
        doc.setFont('helvetica', 'normal'); doc.setTextColor(55, 65, 81);
        write(b.text, m, maxW, 10, 14, 'center');
        break;
      case 'heading':
        ensure(40);
        y += 12;
        doc.setFont('helvetica', 'bold'); doc.setTextColor(30, 58, 138);
        write(b.text, m, maxW, 12, 16);
        doc.setDrawColor(30, 58, 138); doc.setLineWidth(1);
        doc.line(m, y, W - m, y);
        y += 8;
        break;
      case 'bullet': {
        doc.setFont('helvetica', 'normal'); doc.setTextColor(17, 24, 39);
        ensure(14);
        doc.setFillColor(17, 24, 39);
        doc.circle(m + 6, y + 7, 1.6, 'F');
        write(b.text, m + 16, maxW - 16, 10.5, 14);
        y += 2;
        break;
      }
      case 'text':
        doc.setFont('helvetica', 'normal'); doc.setTextColor(17, 24, 39);
        write(b.text, m, maxW, 10.5, 14);
        y += 2;
        break;
      default:
        y += 4;
    }
  }
  return doc.output('blob');
}
