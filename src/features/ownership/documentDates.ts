import { validDate } from './dates.ts';

export type DocumentDates = { issuedOn?: string; expiresOn?: string; candidates: string[] };

const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const separator = '[-/.]';
const iso = String.raw`(\d{4})${separator}(\d{1,2})${separator}(\d{1,2})`;
const numeric = String.raw`(\d{1,2})${separator}(\d{1,2})${separator}(\d{4}|\d{2})`;
const named = String.raw`(\d{1,2})(?:st|nd|rd|th)?[ \t,/-]+(${months.join('|')})[a-z]*[ \t,/-]+(\d{4}|\d{2})`;
const datePattern = new RegExp(String.raw`\b(?:${iso}|${numeric}|${named})\b`, 'gi');

const policyPeriod = /\b(?:period\s+of\s+(?:insurance|cover(?:age)?)|(?:insurance|policy|coverage)\s+(?:period|validity))\b/i;
const validity = /\b(?:validity|valid\s+from)\b/i;
const start = /\b(?:effective\s+(?:date|from)|(?:policy|coverage|cover)\s+(?:start|inception|commencement)(?:\s+date)?|valid\s+from|commencement(?:\s+date)?)\b/i;
const expiry = /\b(expir(?:y|es|ation)?|valid(?:ity)?\s*(?:until|till|through|to)|(?:policy|coverage|cover)\s+ends?(?:\s+date)?|cover\s+(?:up\s+to|until))\b/i;
const issue = /\b(?:issued(?:\s+on)?|issue\s+date|date\s+of\s+issue)\b/i;
const historical = /\b(?:previous|prior|old|expired|last[- ]year)\s+(?:policy|insurance|cover(?:age)?|insur(?:er|ance))\b/i;
const rangeJoin = /\b(?:to|till|until|through)\b|\s[-–—]\s/i;

function dateTokens(text: string) {
  return [...text.matchAll(datePattern)].flatMap(match => {
    const [, yyyy, mm, dd, numericDay, numericMonth, numericYear, namedDay, namedMonth, namedYear] = match;
    const year = yyyy ?? numericYear ?? namedYear;
    const month = mm ?? numericMonth ?? String(months.indexOf(namedMonth?.toLowerCase()) + 1);
    const day = dd ?? numericDay ?? namedDay;
    const value = `${year.length === 2 ? '20' + year : year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    return validDate(value) ? [{ value, index: match.index, end: match.index + match[0].length }] : [];
  });
}

function unique(values: string[]) {
  const distinct = [...new Set(values)];
  return distinct.length === 1 ? distinct[0] : undefined;
}

function rangeAt(rows: string[], index: number, labelEnd: number) {
  let text = rows[index].slice(labelEnd);
  for (let next = index; next < Math.min(rows.length, index + 3); next++) {
    if (next !== index) {
      // OCR can place a whole value on the next line, or wrap after the day.
      // Stop at the next label instead of attaching an unrelated date.
      if (!/^(?:\d|from\b|to\b|till\b|until\b|through\b|[-–—]|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(rows[next])) break;
      text += ' ' + rows[next];
    }
    const [first, second, extra] = dateTokens(text);
    if (first && second && !extra && first.value <= second.value && rangeJoin.test(text.slice(first.end, second.index))) {
      return { start: first.value, end: second.value };
    }
  }
  return undefined;
}

function labelledDate(row: string, next: string | undefined, label: RegExp) {
  const match = label.exec(row);
  if (!match) return [];
  const tail = row.slice(match.index + match[0].length);
  if (!tail.replace(/[\s:–—-]/g, '') && next && /^\d/.test(next)) return dateTokens(next).slice(0, 1).map(date => date.value);
  const tokens = dateTokens(tail);
  return tokens.length === 1 ? [tokens[0].value] : [];
}

export function parseDocumentDates(text: string, today: string) {
  const rows = text.slice(0, 120_000).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const candidates = new Set(rows.flatMap(row => dateTokens(row).map(date => date.value)));
  const primary: string[] = [], secondary: string[] = [];
  const issued: string[] = [], starts: string[] = [], expiries: string[] = [];
  for (const [index, row] of rows.entries()) {
    if (historical.test(row)) continue;
    const main = policyPeriod.exec(row);
    const rangeLabel = main ?? validity.exec(row);
    if (rangeLabel) {
      const range = rangeAt(rows, index, rangeLabel.index + rangeLabel[0].length);
      if (range) {
        candidates.add(range.start);
        candidates.add(range.end);
        (main ? primary : secondary).push(range.start + '/' + range.end);
        continue;
      }
    }
    const next = rows[index + 1];
    starts.push(...labelledDate(row, next, start));
    issued.push(...labelledDate(row, next, issue).filter(date => date <= today));
    expiries.push(...labelledDate(row, next, expiry));
  }
  const ranges = primary.length ? primary : secondary;
  const selected = unique(ranges)?.split('/');
  const issuedOn = selected?.[0] ?? unique(starts) ?? unique(issued);
  const expiresOn = selected?.[1] ?? (ranges.length ? undefined : unique(expiries));
  return { candidates: [...candidates].sort(), issuedOn, expiresOn } satisfies DocumentDates;
}
