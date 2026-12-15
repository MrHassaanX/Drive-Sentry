import type { Station } from '../stations/provider.ts';
import { stationReferences } from '../stations/identity.ts';
import { checkedOutletListing } from '../stations/indiaFuelPumps.ts';

export const E0_FINDER_ROUTE = '/fuel/e0';
export const E0_FINDER_TITLE = 'E0 Finder';
export const e0Composition = {
  source: 'Ministry of Petroleum and Natural Gas · Lok Sabha answer 782',
  date: '2026-07-23',
  url: 'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU782_7EHBKr.pdf?source=lsapps',
  copy: 'https://policyindex.ai/in/gazette/parliament-question-ethanol-blending-in-premium-petrol-x4k5bh',
} as const;

const day = 86400000;
const productEvidence = {
  IOCL: { name: 'XP100', key: 'xp100', host: 'locator.iocl.com' },
  BPCL: { name: 'Speed 100', key: 'speed100', host: 'api.cep.bpcl.in' },
} as const;

export function e0ProductKey(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function e0OutletEvidence(station: Station, now = Date.now()) {
  const listing = checkedOutletListing(station);
  if (!listing || (listing.brand !== 'IOCL' && listing.brand !== 'BPCL')) return undefined;
  const product = productEvidence[listing.brand];
  // The parliamentary answer names specific products. Octane, brand alone and
  // OSM tags do not establish either the formulation or an outlet's stock.
  const available = listing.products.find(item => item.fuel === 'petrol' && item.type === 'premium' &&
    e0ProductKey(item.name) === product.key);
  if (!available || !listing.outletId || !stationReferences(station).some(reference =>
    reference.omcOutlet === listing.brand + '/' + listing.outletId)) return undefined;
  try {
    const source = new URL(listing.sourceUrl);
    if (source.protocol !== 'https:' || source.hostname !== product.host || source.username || source.password || source.port) {
      return undefined;
    }
  } catch { return undefined; }
  const observation = Date.parse(listing.capturedAt);
  const retrieval = Date.parse(listing.retrievedAt);
  const publication = Date.parse(e0Composition.date);
  // Review the grade statement annually and require an outlet record from the
  // past month. A fresh catalogue download does not renew that outlet record.
  if (!Number.isFinite(observation) || !Number.isFinite(retrieval) || observation > retrieval ||
    retrieval > now || now - observation > 30 * day || now < publication || now - publication > 365 * day) return undefined;
  return { productName: product.name, productKey: product.key, observedAt: listing.capturedAt,
    outletSource: listing.brand + ' outlet listing via ForceGT', outletUrl: listing.sourceUrl, composition: e0Composition };
}
