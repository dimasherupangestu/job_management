export function addSignatureBlock(worksheet, signerName) {
  const startRow = worksheet.rowCount + 3;
  const startColumn = Math.max(1, worksheet.columns.length - 2);
  const endColumn = worksheet.columns.length;

  worksheet.mergeCells(startRow, startColumn, startRow, endColumn);
  worksheet.getCell(startRow, startColumn).value = 'Mengetahui,';
  worksheet.getCell(startRow, startColumn).alignment = { horizontal: 'center' };

  for (let row = startRow + 1; row < startRow + 5; row += 1) {
    worksheet.mergeCells(row, startColumn, row, endColumn);
    worksheet.getRow(row).height = 20;
  }

  worksheet.mergeCells(startRow + 5, startColumn, startRow + 5, endColumn);
  worksheet.getCell(startRow + 5, startColumn).value = signerName;
  worksheet.getCell(startRow + 5, startColumn).alignment = { horizontal: 'center' };
  worksheet.getCell(startRow + 5, startColumn).font = { bold: true };
}
