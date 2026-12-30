// api/index.js

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();

  let path = req.url.split('?')[0];
  if (path !== '/' && path.endsWith('/')) path = path.slice(0, -1);

  try {
    if (path === '/' || path === '') return landingPage(req, res);
    if (path === '/debug') return runXRay(res);
    if (path === '/manifest.json') return res.json(getManifest());

    if (path.startsWith('/catalog/')) {
      const parts = path.replace(/^\/catalog\//, '').split('/');
      const type = parts[0];
      let id = parts[1].replace('.json', '');
      let extraStr = parts.length > 2 ? parts.slice(2).join('/').replace('.json', '') : null;
      return res.json(await getCatalog(type, id, extraStr));
    }
    return res.status(404).json({ error: 'Route not found' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

function landingPage(req, res) {
  const origin = `https://${req.headers.host}`;
  const manifestUrl = `${origin}/manifest.json`;
  res.setHeader('Content-Type', 'text/html');
  res.status(200).send(`
    <!DOCTYPE html>
    <html><head><title>Made2Seed X-Ray</title>
    <style>body{font-family:sans-serif;background:#121212;color:#fff;text-align:center;padding:50px;}h1{color:#4CAF50;}</style>
    </head><body>
      <h1>🎬 Made2Seed X-Ray Tool</h1>
      <p>Click the link below to see the raw HTML data from Made2Seed.</p>
      <a href="/debug" style="color:#4CAF50;font-size:24px;">Run X-Ray Diagnostic (/debug)</a>
    </body></html>
  `);
}

async function runXRay(res) {
  try {
    const urlStr = `https://made2seed.org/movies`;
    const html = await fetchHtml(urlStr);
    
    res.json({
      status: 'SUCCESS! Vercel connected to Made2Seed.',
      htmlLength: html.length,
      containsBlockClass: html.includes('class="block"'),
      containsMovieLinks: html.includes('/movies/'),
      containsCloudflare: html.includes('Just a moment') || html.includes('cf-challenge'),
      // This snippet will tell me EXACTLY what firewall or HTML structure is being used
      htmlSnippet: html.substring(0, 1500) 
    });
  } catch (e) {
    res.json({ status: 'ERROR', error: e.message });
  }
}

async function fetchHtml(urlStr) {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cache-Control': 'no-cache',
    'Sec-CH-UA': '"Chromium";v="120", "Google Chrome";v="120", "Not-A.Brand";v="99"',
    'Sec-CH-UA-Mobile': '?0',
    'Sec-CH-UA-Platform': '"Windows"',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Site': 'none',
    'Sec-Fetch-User': '?1',
    'Upgrade-Insecure-Requests': '1'
  };

  const resp = await fetch(urlStr, { headers, redirect: 'follow' });
  if (!resp.ok) throw new Error(`Made2Seed blocked Vercel IP! Status: ${resp.status}`);
  return await resp.text();
}

function getManifest() {
  return {
    id: 'community.made2seed.vercel',
    version: '2.0.1',
    name: 'Made2Seed',
    description: 'Vercel add-on for Made2Seed.',
    resources: ['catalog', 'meta', 'stream'],
    types: ['movie', 'series'],
    catalogs: [{ type: 'movie', id: 'm2s_movies', name: 'Made2Seed Movies', extra: [{ name: 'search' }] }],
    idPrefixes: ['m2s:'],
    behaviorHints: { adult: true }
  };
}

async function getCatalog(type, id, extraStr) {
  return { metas: [] }; // Temporarily disabled while we run the X-Ray
}
