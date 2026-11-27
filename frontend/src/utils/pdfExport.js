/**
 * Lightweight zero-dependency PDF-1.4 report exporter for tabular audit reports.
 * Produces a valid multi-page downloadable .pdf file using standard Type1 Courier/Helvetica fonts.
 */

function escapePdfText(str) {
  return String(str ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function truncatePad(str, width) {
  const s = String(str ?? '').replace(/\s+/g, ' ').trim();
  if (s.length > width) {
    return s.slice(0, Math.max(1, width - 2)) + '..';
  }
  return s.padEnd(width, ' ');
}

export function downloadTablePdf({ title, subtitle, summaryLines = [], columns = [], rows = [], filename = 'report.pdf' }) {
  const pageWidth = 792; // Landscape Letter (11 x 8.5 in)
  const pageHeight = 612;
  const marginLeft = 36;
  const startY = 568;
  const lineHeight = 13;
  const maxLinesPerPage = 38;

  // Format header and data lines in fixed-width monospace columns
  const headerLine = columns.map((c) => truncatePad(c.label, c.width)).join(' | ');
  const separatorLine = columns.map((c) => '-'.repeat(c.width)).join('-+-');
  const dataLines = rows.map((row) =>
    columns.map((c, idx) => truncatePad(row[idx], c.width)).join(' | ')
  );

  // Build pages
  const pagesContent = [];
  let cursor = 0;
  let pageNum = 1;

  while (cursor < dataLines.length || pageNum === 1) {
    const lines = [];
    if (pageNum === 1) {
      lines.push({ text: title, font: 'F2', size: 14 });
      if (subtitle) lines.push({ text: subtitle, font: 'F1', size: 9 });
      summaryLines.forEach((s) => lines.push({ text: s, font: 'F1', size: 9 }));
      lines.push({ text: '', font: 'F1', size: 8 });
    } else {
      lines.push({ text: `${title} (Page ${pageNum})`, font: 'F2', size: 11 });
      lines.push({ text: '', font: 'F1', size: 8 });
    }

    lines.push({ text: headerLine, font: 'F3', size: 8 });
    lines.push({ text: separatorLine, font: 'F3', size: 8 });

    const available = maxLinesPerPage - lines.length - 2;
    const slice = dataLines.slice(cursor, cursor + Math.max(1, available));
    slice.forEach((dl) => lines.push({ text: dl, font: 'F3', size: 8 }));
    cursor += slice.length;

    if (dataLines.length === 0 && pageNum === 1) {
      lines.push({ text: 'No records matched the selected filter criteria.', font: 'F1', size: 9 });
    }

    pagesContent.push(lines);
    pageNum++;
    if (cursor >= dataLines.length) break;
  }

  // Construct PDF objects
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  // 1: Catalog, 2: Pages (placeholder), 3: Helvetica, 4: Helvetica-Bold, 5: Courier
  addObj(''); // 1
  addObj(''); // 2
  const f1 = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const f2 = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const f3 = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');

  const pageIds = [];
  const totalPages = pagesContent.length;

  pagesContent.forEach((lines, idx) => {
    const streamParts = ['BT'];
    let y = startY;
    lines.forEach((line) => {
      streamParts.push(`/${line.font} ${line.size} Tf`);
      streamParts.push(`1 0 0 1 ${marginLeft} ${y} Tm`);
      streamParts.push(`(${escapePdfText(line.text)}) Tj`);
      y -= line.size >= 13 ? 18 : lineHeight;
    });
    // Footer
    streamParts.push(`/F1 8 Tf`);
    streamParts.push(`1 0 0 1 ${marginLeft} 24 Tm`);
    streamParts.push(`(${escapePdfText(`Smart Intel Financial Fraud Detection System | Generated ${new Date().toLocaleString()} | Page ${idx + 1} of ${totalPages}`)}) Tj`);
    streamParts.push('ET');

    const streamStr = streamParts.join('\n');
    const contentId = addObj(`<< /Length ${streamStr.length} >>\nstream\n${streamStr}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R /F3 ${f3} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  });

  objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  // Assemble PDF byte layout
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
