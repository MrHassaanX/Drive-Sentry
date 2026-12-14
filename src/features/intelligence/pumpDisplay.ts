import { singleCandidate, type Candidate, type ParsedReceipt } from './parsing.ts';

type Reading = 'total' | 'quantity' | 'rate';
const readings: Reading[] = ['total', 'quantity', 'rate'];
const unitPattern = /\b(litres?|liters?|ltrs?|l|kilograms?|kgs?)\b/i;
const density = /\bdensity\b|kg\s*(?:\/\s*m[³3]|m[⁻-][³3])/i;
const currency = /₹|\b(?:inr|rs)\b\.?/i;
const rateLabel = /\b(?:unit price|rate|price per (?:unit|litre|liter|kg))\b|(?:₹|\b(?:rs\.?|inr)\b)\s*\/\s*(?:litres?|liters?|ltrs?|l|kg)\b/i;
const amountLabel = /\b(?:amount(?: paid)?|total(?: amount| paid| sale)?|sale)\b|₹|\b(?:rs|inr)\b/i;
const displayNumber = /(?<![\w.,+−-])(?:\d{1,3}(?:,\s*\d{2})*,\s*\d{3}|\d+)(?:\s*\.\s*\d{1,3})?(?![\w.,])/g;

function unitIn(line: string) {
  const match = unitPattern.exec(line);
  return match ? (/^k/i.test(match[1]) ? ' kg' : ' L') : '';
}

function fits(field: Reading, value: string) {
  const number = Number(value);
  return number > 0 && (field === 'total' || number <= 1000) &&
    (field === 'quantity' || (value.split('.')[1]?.length ?? 0) <= 2);
}

function reconciles(total: string, quantity: string, rate: string) {
  const [rupees, delivered, perUnit] = [total, quantity, rate].map(Number.parseFloat);
  const decimals = quantity.split(' ')[0].split('.')[1]?.length ?? 0;
  const tolerance = Math.min(1, 0.02 + perUnit * 0.5 * 10 ** -decimals);
  return Math.abs(rupees - delivered * perUnit) <= tolerance;
}

export function completePumpScan(parsed: ParsedReceipt) {
  return reconciles(singleCandidate(parsed, 'total'), singleCandidate(parsed, 'quantity'), singleCandidate(parsed, 'rate'));
}

export function reviewPumpScans(scans: ParsedReceipt[]): ParsedReceipt {
  const complete = scans.filter(completePumpScan);
  const strongest = scans.reduce((best, candidate) =>
    Object.keys(candidate.fields).length > Object.keys(best.fields).length ? candidate : best, scans[0]);
  if (!complete.length) return strongest;
  const fields: ParsedReceipt['fields'] = {};
  for (const field of readings) {
    const candidates = complete.flatMap(scan => scan.fields[field] ?? []);
    const distinct = new Map(candidates.map(candidate => [
      Number.parseFloat(candidate.value) + (field === 'quantity' ? unitIn(candidate.value) : ''), candidate,
    ]));
    fields[field] = [...distinct.values()];
  }
  return { fields, items: [], kind: 'fuel' };
}

export function parsePumpDisplay(text: string): ParsedReceipt {
  const fields: ParsedReceipt['fields'] = {};
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).slice(0, 180);
  const labels = { total: amountLabel, quantity: unitPattern, rate: rateLabel };
  const unlabelled: Candidate[] = [];
  const allowedUnits = new Set<string>();
  function add(field: Reading, value: string, source: string) {
    const candidates = fields[field] ?? (fields[field] = []);
    if (candidates.length < 8 && !candidates.some(item => item.value === value)) candidates.push({ value, source });
  }
  for (const [index, source] of lines.entries()) {
    if (density.test(source)) continue;
    const isRate = rateLabel.test(source);
    const isAmount = amountLabel.test(source);
    const unit = unitIn(source);
    if (unit) allowedUnits.add(unit);
    const field = isRate ? 'rate' : isAmount ? 'total' : unit ? 'quantity' : undefined;
    const matches = [...source.matchAll(displayNumber)];
    if (matches.length !== 1) continue;
    const value = matches[0][0].replace(/[\s,]/g, '').replace(/^0+(?=\d)/, '');
    const context = source.replace(matches[0][0], '').replace(/^[\s:()=]+|[\s:()=]+$/g, '');
    if (field && context.replace(labels[field], '').replace(currency, '').replace(unitPattern, '').replace(/[\s:()/=.]/g, '') === '') {
      if (fits(field, value)) add(field, value + (field === 'quantity' ? unit : ''), source);
    } else if (!context && value.includes('.') && !density.test(lines[index + 1] ?? '') &&
      !/\bdensity\b\s*[:=]?$/i.test(lines[index - 1] ?? '') && unlabelled.length < 12) {
      unlabelled.push({ value, source });
    }
  }
  // Detached labels are common. Suggest loose numbers only for a unique, reconcilable sale with a known unit.
  if (allowedUnits.size === 1 && readings.some(field => !fields[field]?.length) &&
    readings.every(field => (fields[field]?.length ?? 0) <= 1)) {
    const [unit] = allowedUnits;
    const candidates = (field: Reading) => fields[field]?.length ? fields[field] : unlabelled
      .filter(item => fits(field, item.value))
      .map(item => ({ ...item, value: item.value + (field === 'quantity' ? unit : '') }));
    const matching = new Map<string, Candidate[]>();
    for (const total of candidates('total') ?? []) {
      for (const quantity of candidates('quantity') ?? []) {
        for (const rate of candidates('rate') ?? []) {
          const sale = [total, quantity, rate];
          const [rupees, delivered, perUnit] = sale.map(item => Number.parseFloat(item.value));
          if (new Set([rupees, delivered, perUnit]).size !== 3) continue;
          if (reconciles(total.value, quantity.value, rate.value)) matching.set(sale.map(item => item.value).join('|'), sale);
        }
      }
    }
    if (matching.size === 1) {
      const [sale] = matching.values();
      readings.forEach((field, index) => {
        if (!fields[field]?.length) add(field, sale[index].value, sale[index].source + ' · matched by quantity × unit price');
      });
    }
  }
  return { fields, items: [], kind: Object.keys(fields).length ? 'fuel' : 'unknown' };
}
