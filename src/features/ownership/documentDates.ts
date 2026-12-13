import { validDate } from './dates.ts';

export type DocumentDates = { issuedOn?: string; expiresOn?: string; candidates: string[] };

const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
function toIso(match: RegExpExecArray) {
  let year: string, month: string, day: string;
  if (match[1]) [year, month, day] = [match[1], match[2], match[3]];
  else [year, month, day] = [match[6].length === 2 ? '20' + match[6] : match[6], match[5], match[4]];
  const result = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  return validDate(result) ? result : undefined;
}

function datesIn(line: string) {
  const found: string[] = [];
  const numeric = /\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b|\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})\b/g;
  for (const match of line.matchAll(numeric)) {
    const normalized = toIso(match as unknown as RegExpExecArray);
    if (normalized && !found.includes(normalized)) found.push(normalized);
  }
  const named = /\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[ ,/-]+(\d{2}|\d{4})\b/gi;
  for (const match of line.matchAll(named)) {
    const month = months.indexOf(match[2].slice(0, 3).toLowerCase()) + 1;
    const year = match[3].length === 2 ? '20' + match[3] : match[3];
    const normalized = `${year}-${String(month).padStart(2, '0')}-${match[1].padStart(2, '0')}`;
    if (validDate(normalized) && !found.includes(normalized)) found.push(normalized);
  }
  return found;
}

export function parseDocumentDates(text: string, today: string) {
  const rows = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).slice(0, 240);
  const candidates = [...new Set(rows.flatMap(datesIn))].sort();
  const expiryLabels = /\b(expir(?:y|es|ation)?|valid(?:ity)?\s*(?:until|till|through)|valid\s+from|cover\s+(?:up\s+to|until))\b/i;
  const issueLabels = /\b(issued|issue\s+date|effective\s+from|policy\s+start|valid\s+from|commencement)\b/i;
  const labelled = (pattern: RegExp) => rows.flatMap(line => pattern.test(line) ? datesIn(line) : []);
  const future = (values: string[]) => [...new Set(values)].filter(value => value >= today).sort();
  const expiryCandidates = rows.flatMap(line => {
    const dates = datesIn(line);
    if (!dates.length) return [];
    if (/period\s+of\s+insurance|policy\s+period/i.test(line)) return dates.slice(1);
    if (expiryLabels.test(line)) return /\bfrom\b.*\b(?:to|till|until|through)\b/i.test(line) ? dates.slice(-1) : dates;
    return [];
  });
  const expires = future(expiryCandidates);
  const issued = [...new Set(labelled(issueLabels))].sort().filter(value => value <= today);
  return {
    candidates,
    issuedOn: issued.at(-1),
    expiresOn: expires[0],
  } satisfies DocumentDates;
}
