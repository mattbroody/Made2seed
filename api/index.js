// api/index.js
// MADE2SEED STREAM-ONLY PROVIDER v6.0.0

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();

  const rawUrl = req.url || '/';
  const path = rawUrl.split('?')[0];

  try {
    if (path.includes('manifest.json')) return res.json(getManifest());

    // Stream-Only Router
    if (path.includes('/stream/')) {
      const parts = path.split('/stream/')[1].split('/');
      const type = parts[0];
      let id = parts[1].replace('.json', '');
      return res.json(await getStreams(type, id));
    }

    return landingPage(req, res);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

function landingPage(req, res) {
  const host = req.headers.host || 'your-app.vercel.app';
  const origin = `https://${host}`;
  const manifestUrl = `${origin}/manifest.json`;
  const stremioInstallUrl = `stremio://${manifestUrl.replace('https://', '')}`;
  
  res.setHeader('Content-Type', 'text/html');
  res.status(200).send(`
    <!DOCTYPE html>
    <html><head><title>Made2Seed Stream Provider</title>
    <style>body{font-family:sans-serif;background:#121212;color:#fff;text-align:center;padding:50px;}h1{color:#4CAF50;}</style>
    </head><body>
      <h1>🎬 Made2Seed Stream Provider (v6.0)</h1>
      <p>This addon provides streams for your existing catalog addons (like Torrentio).</p>
      <a href="${stremioInstallUrl}" style="display:inline-block;padding:15px 40px;background:#4CAF50;color:white;text-decoration:none;border-radius:8px;font-size:20px;font-weight:bold;margin-top:20px;">Install in Stremio</a>
    </body></html>
  `);
}

function getManifest() {
  return {
    id: 'community.made2seed.streams',
    version: '6.0.0',
    name: 'Made2Seed Streams',
    description: 'Provides high-quality streams from Made2Seed for your existing catalog addons.',
    resources: ['stream'], // Stream ONLY!
    types: ['movie', 'series'],
    catalogs: [], // NO catalogs
    idPrefixes: ['tt'] // Standard IMDB prefix used by Stremio
  };
}

async function fetchHtml(urlStr) {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cache-Control': 'no-cache'
  };
  const resp = await fetch(urlStr, { headers, redirect: 'follow' });
  if (!resp.ok) throw new Error(`Made2Seed blocked Vercel IP! Status: ${resp.status}`);
  return await resp.text();
}

// 1. Resolve IMDB ID to Title using free public APIs
async function getTitleFromImdb(imdbId, type) {
  try {
    if (type === 'series') {
      const resp = await fetch(`https://api.tvmaze.com/lookup/shows?imdb=${imdbId}`);
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.name) return { title: data.name, year: data.premiered ? parseInt(data.premiered.split('-')[0]) : null };
      }
    }
    
    // Fallback/Primary for movies: YTS API (free, no key needed)
    const resp = await fetch(`https://yts.mx/api/v2/list_movies.json?query_term=${imdbId}`);
    if (resp.ok) {
      const data = await resp.json();
      if (data && data.data && data.data.movies && data.data.movies.length > 0) {
        return { title: data.data.movies[0].title, year: data.data.movies[0].year };
      }
    }
  } catch (e) { /* ignore */ }
  return null;
}

// 2. Search Made2Seed for the Title
async function searchMade2Seed(title) {
  try {
    const url = `https://made2seed.org/search?q=${encodeURIComponent(title)}`;
    const html = await fetchHtml(url);
    const cards = html.split('<div class="card');
    
    for (const card of cards) {
      const hrefMatch = card.match(/href="([^"]*(?:movies|series)\/[^"]+)"/);
      const titleMatch = card.match(/<h3[^>]*>([^<]+)<\/h3>/);
      
      if (hrefMatch && titleMatch) {
        const foundTitle = titleMatch[1].trim().toLowerCase();
        // Simple fuzzy match: check if the first word of the search title is in the result
        const firstWord = title.toLowerCase().split(' ')[0];
        if (foundTitle.includes(firstWord)) {
          let href = hrefMatch[1];
          if (href.startsWith('/')) href = `https://made2seed.org${href}`;
          return href;
        }
      }
    }
  } catch (e) { /* ignore */ }
  return null;
}

// 3. Extract Streams from the Page
function parseStreamsHtml(html, type, season, episode) {
  const streams = [];
  const magnetRegex = /(magnet:\?xt=urn:btih:[A-Fa-f0-9]{40}[^"'\s<>\\]*)/g;
  
  let match;
  while ((match = magnetRegex.exec(html)) !== null) {
    let magnetUri = match[1].replace(/&amp;/g, '&').replace(/\\u0026/g, '&');
    const dnMatch = magnetUri.match(/dn=([^&]+)/);
    let dn = '';
    try { dn = dnMatch ? decodeURIComponent(dnMatch[1].replace(/\+/g, ' ')) : ''; } catch(e) { dn = dnMatch ? dnMatch[1] : ''; }
    
    if (type === 'series' && season !== null && episode !== null) {
      if (!new RegExp(`S0*${season}E0*${episode}\\b`, 'i').test(dn)) continue; 
    }
    
    let quality = 'Unknown';
    if (/2160p|4K/i.test(dn)) quality = '2160p';
    else if (/1080p/i.test(dn)) quality = '1080p';
    else if (/720p/i.test(dn)) quality = '720p';
    else if (/480p/i.test(dn)) quality = '480p';
    
    const sizeMatch = dn.match(/(\d+\.?\d*)\s*(GB|MB)/i);
    const size = sizeMatch ? `${sizeMatch[1]} ${sizeMatch[2].toUpperCase()}` : '';
    const infoHash = magnetUri.match(/btih:([A-Fa-f0-9]{40})/)?.[1].toLowerCase();
    
    if (infoHash) {
      streams.push({ infoHash, name: `Made2Seed\n${quality} ${size}`, title: dn || 'Made2Seed', sources: [magnetUri] });
    }
  }
  
  // Remove duplicates
  const uniqueStreams = [];
  const seenHashes = new Set();
  for (const s of streams) {
    if (!seenHashes.has(s.infoHash)) {
      seenHashes.add(s.infoHash);
      uniqueStreams.push(s);
    }
  }
  return uniqueStreams;
}

// Main Stream Handler
async function getStreams(type, id) {
  try {
    // Parse Stremio ID: tt1234567 or tt1234567:1:1
    const parts = id.split(':');
    const imdbId = parts[0];
    const season = parts.length > 1 ? parseInt(parts[1]) : null;
    const episode = parts.length > 2 ? parseInt(parts[2]) : null;
    
    // Step 1: Get Title from IMDB ID
    const info = await getTitleFromImdb(imdbId, type);
    if (!info || !info.title) return { streams: [] };
    
    // Step 2: Search Made2Seed for the Title
    const detailUrl = await searchMade2Seed(info.title);
    if (!detailUrl) return { streams: [] };
    
    // Step 3: Fetch the page and extract magnets
    const html = await fetchHtml(detailUrl);
    const streams = parseStreamsHtml(html, type, season, episode);
    
    return { streams };
  } catch (err) {
    return { streams: [] };
  }
}
