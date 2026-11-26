// Vercel serverless function: GET /api/news
const QUERY = '("Ministry of Finance" OR "Finance Ministry" OR "Finance Minister" OR "Yassine Jaber") Lebanon (tax OR VAT OR budget OR decision OR deadline OR revenue OR customs OR announces OR circular) when:30d';
const BLOCK = /\b(strike|strikes|killed|kill|wound|wounded|attack|bomb|bombing|israel|israeli|hezbollah|war|army|militar|NIS|border towns)\b/i;
const BLOCK_SOURCES = /(jerusalem post|times of israel|ynet|haaretz|israel|britannica|wikipedia|investopedia)/i;
const MUST = /(leban|beirut|jaber|finance ministry|ministry of finance|\bvat\b|\btax|budget|customs|\bimf\b|world bank|eurobond|revenue|fiscal)/i;

const decode = s => s
  .replace(/<!\[CDATA\[|\]\]>/g, '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

module.exports = async (req, res) => {
  const url = 'https://news.google.com/rss/search?q=' + encodeURIComponent(QUERY) + '&hl=en-LB&gl=LB&ceid=LB:en';
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (news widget)' } });
    const xml = await r.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => {
      const get = t => decode((m[1].match(new RegExp('<' + t + '[^>]*>([\\s\\S]*?)</' + t + '>')) || [])[1] || '');
      const source = get('source');
      let title = get('title');
      if (source && title.endsWith(' - ' + source)) title = title.slice(0, -(source.length + 3));
      return { title, link: get('link'), date: get('pubDate'), source };
    }).filter(i => i.title && i.link && MUST.test(i.title) && !BLOCK.test(i.title) && !BLOCK_SOURCES.test(i.source || ''));
    res.setHeader('Cache-Control', 's-maxage=21600, stale-while-revalidate=86400');
    res.status(200).json({ updated: new Date().toISOString(), items: items.slice(0, 5) });
  } catch (e) {
    res.status(200).json({ items: [] });
  }
};
