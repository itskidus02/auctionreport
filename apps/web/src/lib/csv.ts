/** Largest CSV accepted by the import dialogs. */
export const MAX_CSV_FILE_BYTES = 512 * 1024;

/** Minimal RFC-4180 style parser: quoted fields, escaped quotes, CRLF. */
export function parseCsv(text: string): { rows: string[][]; error: string | null } {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const source = text.replace(/^\uFEFF/, "");

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];

    if (inQuotes) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }

  row.push(field);
  rows.push(row);

  return {
    rows: rows.filter((cells) => cells.some((cell) => cell.trim() !== "")),
    error: inQuotes ? "The file has an unclosed quote." : null,
  };
}
