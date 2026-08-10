import { Injectable } from '@nestjs/common';
import * as PDFDocument from 'pdfkit';

@Injectable()
export class ExportService {
  /**
   * Generates a standard UTF-8 CSV string with BOM prefix to ensure Excel parses characters correctly.
   */
  convertToCSV(headers: string[], rows: any[][]): string {
    const bom = '\uFEFF';
    const csvRows = [
      headers.map(h => `"${String(h).replace(/"/g, '""')}"`).join(','),
      ...rows.map(row =>
        row
          .map(val => {
            const stringVal = val === null || val === undefined ? '' : String(val);
            return `"${stringVal.replace(/"/g, '""')}"`;
          })
          .join(',')
      ),
    ];
    return bom + csvRows.join('\n');
  }

  /**
   * Generates a Microsoft Excel compliant HTML table workbook with custom styling.
   */
  convertToExcel(title: string, headers: string[], rows: any[][]): string {
    let html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">`;
    html += `<head><meta http-equiv="content-type" content="text/html; charset=utf-8" /><style>`;
    html += `table { border-collapse: collapse; width: 100%; } `;
    html += `th { background-color: #4f46e5; color: #ffffff; font-weight: bold; } `;
    html += `th, td { border: 1px solid #e2e8f0; padding: 8px; text-align: left; font-family: Arial, sans-serif; font-size: 11px; }`;
    html += `tr:nth-child(even) { background-color: #f8fafc; }`;
    html += `</style></head><body>`;
    html += `<h2 style="font-family: Arial, sans-serif; color: #1e1b4b; margin-bottom: 15px;">${title}</h2>`;
    html += `<table><thead><tr>`;
    headers.forEach(h => {
      html += `<th>${h}</th>`;
    });
    html += `</tr></thead><tbody>`;
    rows.forEach(row => {
      html += `<tr>`;
      row.forEach(val => {
        const cleanVal = val === null || val === undefined ? '' : String(val);
        html += `<td>${cleanVal}</td>`;
      });
      html += `</tr>`;
    });
    html += `</tbody></table></body></html>`;
    return html;
  }

  /**
   * Generates a landscape A4 PDF report with custom tables, header bars, and pagination support.
   */
  generatePDF(title: string, headers: string[], rows: any[][]): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 30, size: 'A4', layout: 'landscape' });
        const buffers: Buffer[] = [];
        doc.on('data', chunk => buffers.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(buffers)));
        doc.on('error', err => reject(err));

        // Document Title
        doc.fontSize(16).fillColor('#1e1b4b').text(title, { align: 'center' });
        doc.moveDown(0.5);
        doc.fontSize(8).fillColor('#64748b').text(`Generated on: ${new Date().toLocaleString()}`, { align: 'right' });
        doc.moveDown(1.5);

        const tableTop = doc.y;
        const itemHeight = 18;
        const pageWidth = 780; // Total printable landscape width
        const colWidth = pageWidth / headers.length;

        // Table Header
        let currentY = doc.y;
        doc.rect(30, currentY, pageWidth, 20).fill('#4f46e5');
        doc.fillColor('#ffffff').fontSize(8).font('Helvetica-Bold');
        headers.forEach((header, i) => {
          doc.text(header, 35 + i * colWidth, currentY + 6, { width: colWidth - 10, align: 'left' });
        });
        doc.moveDown(1.2);
        currentY = doc.y;
        doc.font('Helvetica');

        // Table Rows
        rows.forEach((row, rowIndex) => {
          // Check for page overflow (limit table rendering to 520px height)
          if (currentY > 520) {
            doc.addPage({ margin: 30, size: 'A4', layout: 'landscape' });
            currentY = 40;

            // Draw header bar on new page
            doc.rect(30, currentY, pageWidth, 20).fill('#4f46e5');
            doc.fillColor('#ffffff').fontSize(8).font('Helvetica-Bold');
            headers.forEach((header, i) => {
              doc.text(header, 35 + i * colWidth, currentY + 6, { width: colWidth - 10, align: 'left' });
            });
            doc.moveDown(1.2);
            currentY = doc.y;
            doc.font('Helvetica');
          }

          // Shading for alternating rows
          if (rowIndex % 2 === 1) {
            doc.rect(30, currentY, pageWidth, itemHeight).fill('#f8fafc');
          }

          // Draw bottom border line
          doc.moveTo(30, currentY + itemHeight)
            .lineTo(30 + pageWidth, currentY + itemHeight)
            .strokeColor('#e2e8f0')
            .lineWidth(0.5)
            .stroke();

          // Render Row Cells
          doc.fillColor('#334155').fontSize(7.5);
          row.forEach((val, colIndex) => {
            const textVal = val === null || val === undefined ? '' : String(val);
            doc.text(textVal, 35 + colIndex * colWidth, currentY + 5, {
              width: colWidth - 10,
              height: itemHeight - 2,
              lineBreak: false,
            });
          });

          currentY += itemHeight;
        });

        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }
}
