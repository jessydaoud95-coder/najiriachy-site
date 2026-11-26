// Vercel serverless function: GET /api/rates
const CODES = ['EUR', 'LBP', 'GBP', 'CHF', 'CAD', 'AUD', 'AED', 'SAR', 'QAR', 'KWD'];

const toMap = j => {
  const out = {};
  const rows = Array.isArray(j) ? j : Array.isArray(j && j.rates) ? j.rates : null;
  if (rows) rows.forEach(x => { const c = x.quote || x.currency; if (c && x.rate != null) out[c] = { rate: Number(x.rate), date: x.date }; });
  else if (j && j.rates && typeof j.rates === 'object') Object.entries(j.rates).forEach(([c, r]) => { out[c] = { rate: Number(r), date: j.date }; });
  return out;
};

module.exports = async (req, res) => {
  try {
    let map = toMap(await fetch('https://api.frankfurter.dev/v2/rates?base=USD&quotes=' + CODES.join(',')).then(r => r.json()));
    const missing = CODES.filter(c => !map[c]);
    if (missing.length) {
      const v1 = toMap(await fetch('https://api.frankfurter.dev/v1/latest?from=USD').then(r => r.json()).catch(() => null));
      missing.forEach(c => { if (v1[c]) map[c] = v1[c]; });
    }
    if (!map.EUR || !map.LBP) throw new Error('missing core rates');
    const rates = { USD: 1 };
    let date = null;
    CODES.forEach(c => { if (map[c] && map[c].rate > 0) { rates[c] = map[c].rate; date = date || map[c].date; } });
    res.setHeader('Cache-Control', 's-maxage=43200, stale-while-revalidate=86400');
    res.status(200).json({ date, rates, usd_lbp: rates.LBP, usd_eur: rates.EUR, eur_usd: 1 / rates.EUR });
  } catch (e) {
    res.status(200).json({ error: true });
  }
};
