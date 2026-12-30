// api/index.js

export default async function handler(req, res) {
  // CORS Headers for Stremio
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();

  let path = req.url.split('?')[0];
  if (path !== '/' && path.endsWith('/')) path = path.slice(0, -1);

  try {
    if (path === '/' || path === '') return landingPage(req, res);
    if (path === '/debug') return runDebug(res);
    if (path === '/manifest.json') return res.json(getManifest());

    if (path.startsWith('/catalog/')) {
      const parts = path.replace(/^\/catalog\//, '').split('/');
      const type = parts[0];
      let id = parts[1].replace('.json', '');
      let extraStr = parts.length > 2 ? parts.slice(2).join('/').replace('.json', '') : null;
      return res.json(await getCatalog(type, id, extraStr));
    }

    if (path.startsWith('/meta/')) {
      const parts = path.replace(/^\/meta\//, '').split('/');
      const type = parts[0];
      let id = parts[1].replace('.json', '');
      return res.json(await getMeta(type, id));
    }

    if (path.startsWith('/stream/')) {
      const parts = path.replace(/^\/stream\//, '').split('/');
      const type = parts[0];
      let id = parts[1].replace('.json', '');
      return res.json(await getStreams(type, id));
    }

    return res.status(404).json({ error: 'Route not found', path });
  } catch (err) {
    return res.status(500).json({ error: err.message, stack: err.stack });
  }
}

function landingPage(req, res) {
  const origin = `https://${req.headers.host}`;
  const manifestUrl = `${origin}/manifest.json`;
  const stremioInstallUrl = `stremio://${manifestUrl.replace('https://', '')}`;
  
  res.setHeader('Content-Type', 'text/html');
  res.status(200).send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Made2Seed Stremio Addon</title>
      <style>
        body { font-family: sans-serif; background: #121212; color: #fff; text-align: center; padding: 50px; }
        h1 { color: #4CAF50; }
        a.btn { display: inline-block; padding: 15px 40px; background: #4CAF50; color: white; text-decoration: none; border-radius: 8px; font-size: 20px; font-weight: bold; margin-top: 20px; }
        .debug { margin-top: 20px; padding: 15px; background: #ff9800; color: #000; border-radius: 8px; display: inline-block; font-weight: bold; text-decoration: none; }
      </style>
    </head>
    <body>
      <h1>🎬 Made2Seed Addon (Vercel Version)</h1>
      <a href="${stremioInstallUrl}" class="btn">Install in Stremio</a>
      <br><br>
      <a href="/debug" class="debug">🔍 Run Diagnostics (/debug)</a>
    </body>
    </html>
  `);
}

async function runDebug(res) {
  const results = [];
  try {
    const cat = await getCatalog('movie', 'm2s_movies', null);
    results.push({ test: 'Direct getCatalog', items: cat.metas.length, error: cat.error || 'None', sample: cat.metas[0]?.name });
  } catch (e) {
    results.push({ test: 'Direct getCatalog', error: e.message });
  }
  res.json(results);
}

function getManifest() {
  return {
    id: 'community.made2seed.vercel',
    version: '2.0.0',
    name: 'Made2Seed',
    description: 'Vercel-deployed add-on for Made2Seed.org with full filters, search, and streams.',
    resources: ['catalog', 'meta', 'stream'],
    types: ['movie', 'series'],
    catalogs: [
        { type: 'movie', id: 'm2s_movies', name: 'Made2Seed Movies', extra: [
            { name: 'search' }, { name: 'genre', options: ["Action", "Adventure", "Animation", "Biography", "Comedy", "Crime", "Documentary", "Drama", "Family", "Fantasy", "Film-Noir", "Game-Show", "History", "Horror", "Music", "Musical", "Mystery", "Romance", "Sci-Fi", "Sport", "Thriller", "War", "Western", "Bollywood"] },
            { name: 'order_by', options: ['rating', 'downloads', 'latest'] }, { name: 'quality', options: ["2160p", "1080p", "720p", "480p", "3D"] },
            { name: 'language', options: ["en", "es", "fr", "de", "it", "pt", "ru", "ja", "ko", "hi", "ta", "te", "zh", "ar", "tr", "pl"] },
            { name: 'country', options: ["United States", "United Kingdom", "Canada", "France", "Germany", "Japan", "South Korea", "India", "Spain", "Italy", "Australia", "Brazil", "Mexico", "China", "Turkey", "Poland"] }
        ]},
        { type: 'series', id: 'm2s_series', name: 'Made2Seed Series', extra: [
            { name: 'search' }, { name: 'genre', options: ["Action", "Adventure", "Animation", "Comedy", "Crime", "Documentary", "Drama", "Family", "Fantasy", "History", "Horror", "Mystery", "Romance", "Sci-Fi", "Thriller"] },
            { name: 'network', options: ["Netflix", "Prime Video", "Disney+", "Apple TV", "HBO", "Paramount+", "Hulu", "Peacock", "BBC One", "Channel 4", "Max"] },
            { name: 'order_by', options: ['rating', 'downloads', 'latest'] }, { name: 'quality', options: ["2160p", "1080p", "720p", "480p", "3D"] }
        ]},
        { type: 'movie', id: 'm2s_trending_movies', name: 'Trending Movies' },
        { type: 'series', id: 'm2s_trending_series', name: 'Trending Series' }
    ],
    idPrefixes: ['m2s:'],
    behaviorHints: { adult: true, configurable: false, configurationRequired: false }
  };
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
  if (!resp.ok) {
    throw new Error(`Made2Seed blocked Vercel IP! Status: ${resp.status}`);
  }
  const text = await resp.text();
  if (text.includes("Just a moment") || text.includes("Attention Required")) {
    throw new Error(`Made2Seed returned a Cloudflare challenge page!`);
  }
  return text;
}

async function getCatalog(type, id, extraStr) {
  try {
    let basePath = '';
    if (id === 'm2s_movies') basePath = '/movies';
    else if (id === 'm2s_series') basePath = '/series';
    else if (id === 'm2s_trending_movies') basePath = '/trending/movies';
    else if (id === 'm2s_trending_series') basePath = '/trending/series';
    else basePath = '/movies';
    
    const params = new URLSearchParams();
    if (extraStr) {
      const filters = extraStr.split('&');
      let page = 1;
      for (const f of filters) {
        const eqIdx = f.indexOf('=');
        if (eqIdx > -1) {
          const key = decodeURIComponent(f.substring(0, eqIdx));
          const val = decodeURIComponent(f.substring(eqIdx + 1));
          if (key === 'search') { params.set('q', val); basePath = '/search'; }
          else if (key === 'skip') { page = Math.floor(parseInt(val) / 24) + 1; }
          else { params.set(key, val); }
        }
      }
      if (page > 1) params.set('page', page.toString());
    }
    
    let urlStr = `https://made2seed.org${basePath}`;
    if (params.toString()) urlStr += `?${params.toString()}`;
    
    const html = await fetchHtml(urlStr);
    const metas = parseCatalogHtml(html, type);
    return { metas };
  } catch (err) {
    return { metas: [], error: err.message }; 
  }
}

function parseCatalogHtml(html, type) {
  const metas = [];
  const regex = /<a[^>]*class="block"[^>]*href="(https:\/\/made2seed\.org\/(?:movies|series)\/[^"]+)"[^>]*title="([^"]*)"[^>]*>[\s\S]*?<img[^>]*src="([^"]+)"[^>]*>[\s\S]*?<h3[^>]*>([\s\S]+?)<\/h3>[\s\S]*?<span>(\d{4})<\/span>/g;
  let match;
  while ((match = regex.exec(html)) !== null) {
    metas.push({
      id: `m2s:${match[1].split('/').pop()}`, type: type, name: match[4].replace(/<[^>]+>/g, '').trim(), poster: match[3], year: parseInt(match[5]), description: match[2]
    });
  }
  return metas;
}

async function getMeta(type, id) {
  try {
    const slug = id.replace('m2s:', '');
    const url = `https://made2seed.org/${type === 'movie' ? 'movies' : 'series'}/${slug}`;
    const html = await fetchHtml(url);
    const meta = parseMetaHtml(html, type, slug);
    return { meta };
  } catch (err) {
    return { meta: { id: id, type: type, name: 'Failed to load details', description: err.message } };
  }
}

function parseMetaHtml(html, type, slug) {
  const titleMatch = html.match(/<h1[^>]*>([^<]+)<\/h1>/);
  const title = titleMatch ? titleMatch[1].trim() : 'Unknown';
  const yearMatch = slug.match(/-(\d{4})$/);
  const year = yearMatch ? parseInt(yearMatch[1]) : 2026;
  const posterMatch = html.match(/src="(https:\/\/image\.tmdb\.org\/t\/p\/[^"]+)"/);
  const poster = posterMatch ? posterMatch[1] : '';
  const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]+)"/);
  const description = descMatch ? descMatch[1] : '';
  
  const genres = [];
  const genreRegex = /href="\?genre=([^"]+)"[^>]*>([^<]+)<\/a>/g;
  let gMatch;
  while ((gMatch = genreRegex.exec(html)) !== null) genres.push(gMatch[2].trim());
  
  const meta = { id: `m2s:${slug}`, type: type, name: title, poster: poster, year: year, description: description, genres: genres };
  
  if (type === 'series') {
    const videos = [];
    const epRegex = /data-e="(\d+)"\s+data-s="(\d+)"\s+data-watch-label="S\d+E\d+\s*·\s*([^"]+)"/g;
    let eMatch;
    while ((eMatch = epRegex.exec(html)) !== null) {
      videos.push({ id: `m2s:${slug}:${eMatch[2]}:${eMatch[1]}`, title: eMatch[3].trim(), season: parseInt(eMatch[2]), episode: parseInt(eMatch[1]) });
    }
    meta.videos = videos;
  }
  return meta;
}

async function getStreams(type, id) {
  try {
    const parts = id.split(':');
    const slug = parts[1];
    const season = parts.length > 2 ? parseInt(parts[2]) : null;
    const episode = parts.length > 3 ? parseInt(parts[3]) : null;
    const url = `https://made2seed.org/${type === 'movie' ? 'movies' : 'series'}/${slug}`;
    const html = await fetchHtml(url);
    const streams = parseStreamsHtml(html, type, season, episode);
    return { streams };
  } catch (err) {
    return { streams: [] };
  }
}

function parseStreamsHtml(html, type, season, episode) {
  const streams = [];
  const magnetRegex = /"(magnet:\?xt=urn:btih:[A-Fa-f0-9]{40}[^"]*)"/g;
  let match;
  while ((match = magnetRegex.exec(html)) !== null) {
    let magnetUri = match[1].replace(/&amp;/g, '&');
    const dnMatch = magnetUri.match(/dn=([^&]+)/);
    let dn = '';
    try { dn = dnMatch ? decodeURIComponent(dnMatch[1].replace(/\+/g, ' ')) : ''; } catch(e) { dn = dnMatch ? dnMatch[1] : ''; }
    
    if (type === 'series' && season !== null && episode !== null) {
      const epRegex = new RegExp(`S0*${season}E0*${episode}\\b`, 'i');
      if (!epRegex.test(dn)) continue; 
    }
    
    let quality = 'Unknown';
    if (/2160p|4K/i.test(dn)) quality = '2160p';
    else if (/1080p/i.test(dn)) quality = '1080p';
    else if (/720p/i.test(dn)) quality = '720p';
    else if (/480p/i.test(dn)) quality = '480p';
    
    const sizeMatch = dn.match(/(\d+\.?\d*)\s*(GB|MB)/i);
    const size = sizeMatch ? `${sizeMatch[1]} ${sizeMatch[2].toUpperCase()}` : '';
    const hashMatch = magnetUri.match(/btih:([A-Fa-f0-9]{40})/);
    const infoHash = hashMatch ? hashMatch[1].toLowerCase() : '';
    
    if (infoHash) {
      streams.push({
        infoHash: infoHash, name: `Made2Seed\n${quality} ${size}`, title: dn || 'Made2Seed', sources: [magnetUri]
      });
    }
  }
  return streams;
}
