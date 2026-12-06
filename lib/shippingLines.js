// Shipping lines and the page where you look up a B/L number.
// Edit this list any time: add a line, or fix a link if the shipping line changes its website.
// A line that is not in this list (or has no link here) opens a web search for "<line> track B/L" instead.
export const SHIPPING_LINES = [
  { name: 'MSC', url: 'https://www.msc.com/en/track-a-shipment' },
  { name: 'Maersk', url: 'https://www.maersk.com/tracking/' },
  { name: 'CMA CGM', url: 'https://www.cma-cgm.com/ebusiness/tracking' },
  { name: 'COSCO', url: 'https://elines.coscoshipping.com/ebusiness/cargoTracking' },
  { name: 'Evergreen', url: 'https://www.shipmentlink.com/' },
  { name: 'ONE', url: 'https://ecomm.one-line.com/one-ecom/manage-shipment/cargo-tracking' },
  { name: 'Hapag-Lloyd', url: 'https://www.hapag-lloyd.com/en/online-business/track/track-by-booking-solution.html' },
  { name: 'OOCL', url: 'https://www.oocl.com/eng/ourservices/eservices/cargotracking/' },
  { name: 'Yang Ming', url: 'https://www.yangming.com/e-service/track_trace/track_trace_cargo_tracking.aspx' },
  { name: 'HMM', url: 'https://www.hmm21.com/e-service/general/trackNTrace/TrackNTrace.do' },
];

export function trackingUrl(lineName) {
  const name = (lineName || '').trim();
  const hit = SHIPPING_LINES.find((l) => l.name.toLowerCase() === name.toLowerCase());
  if (hit) return hit.url;
  return `https://www.google.com/search?q=${encodeURIComponent(`${name} track bill of lading`.trim())}`;
}
