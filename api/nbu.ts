import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=7200');

  try {
    const [eurRes, usdRes] = await Promise.all([
      fetch('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=EUR&json'),
      fetch('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=USD&json')
    ]);
    const eurJson = await eurRes.json();
    const usdJson = await usdRes.json();

    const eur = Array.isArray(eurJson) && eurJson[0] ? eurJson[0] : null;
    const usd = Array.isArray(usdJson) && usdJson[0] ? usdJson[0] : null;

    if (!eur || !usd) {
      return res.status(502).json({ error: 'Unexpected NBU response' });
    }

    return res.status(200).json({
      eur: Number(eur.rate),
      usd: Number(usd.rate),
      exchangeDate: eur.exchangedate || usd.exchangedate || '',
      fetchedAt: new Date().toISOString()
    });
  } catch (err) {
    return res.status(502).json({ error: String(err) });
  }
}
