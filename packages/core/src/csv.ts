export function escapeCsvValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  // Prevent spreadsheet formula injection, including after leading whitespace.
  if (/^(\s*[=+\-@]|[\t\r\n])/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) text = `"${text.replaceAll('"', '""')}"`;
  return text;
}

export function formatCsvRow(values: readonly unknown[]): string {
  return values.map(escapeCsvValue).join(",");
}
