// Gold (XAU/USD) and EUR/USD daily history for the charts on the site.
// Gold: xaus.com (free, no key). EUR/USD: Frankfurter (ECB reference rates, free, no key).
const iso = d => d.toISOString().slice(0, 10);

async function getJSON(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'najiriachy.com' } });
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r.json();
}

async function gold() {
  const j = await getJSON('https://xaus.com/api/v1/history');
  const pts = (j.points || [])
    .map(p => ({ d: p.d, v: Number(p.c) }))
    .filter(p => p.d && isFinite(p.v) && p.v > 0)
    .sort((a, b) => (a.d < b.d ? -1 : 1));
  return pts.slice(-400);
}

async function eurusd() {
  const start = new Date(Date.now() - 400 * 864e5);
  const urls = [
    `https://api.frankfurter.dev/v1/${iso(start)}..?from=EUR&to=USD`,
    `https://api.frankfurter.app/${iso(start)}..?from=EUR&to=USD`
  ];
  for (const u of urls) {
    try {
      const j = await getJSON(u);
      const pts = Object.entries(j.rates || {})
        .map(([d, r]) => ({ d, v: Number(r.USD) }))
        .filter(p => isFinite(p.v) && p.v > 0)
        .sort((a, b) => (a.d < b.d ? -1 : 1));
      if (pts.length) return pts;
    } catch (e) {}
  }
  throw new Error('eurusd unavailable');
}

module.exports = async (req, res) => {
  const [g, e] = await Promise.allSettled([gold(), eurusd()]);
  const out = {
    gold: g.status === 'fulfilled' ? g.value : null,
    eurusd: e.status === 'fulfilled' ? e.value : null
  };
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', out.gold && out.eurusd
    ? 's-maxage=21600, stale-while-revalidate=86400'
    : 's-maxage=600');
  res.status(out.gold || out.eurusd ? 200 : 502).send(JSON.stringify(out));
};
