// api/index.js

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();

  const rawUrl = req.url || '/';
  const path = rawUrl.split('?')[0];

  try {
    if (path.includes('manifest.json')) return res.json(getManifest());

    if (path.includes('/catalog/')) {
      const parts = path.split('/catalog/')[1].split('/');
      const type = parts[0];
      let id = parts[1].replace('.json', '');
      let extraStr = parts.length > 2 ? parts.slice(2).join('/').replace('.json', '') : null;
      return res.json(await getCatalog(type, id, extraStr));
    }

    if (path.includes('/meta/')) {
      const parts = path.split('/meta/')[1].split('/');
      const type = parts[0];
      let id = parts[1].replace('.json', '');
      return res.json(await getMeta(type, id));
    }

    if (path.includes('/stream/')) {
      const parts = path.split('/stream/')[1].split('/');
      const type = parts[0];
      let id = parts[1].replace('.json', '');
      return res.json(await getStreams(type, id));
    }

    return landingPage(req, res, rawUrl);
  } catch (err) {
    return res.status(500).json({ error: err.message, url: rawUrl });
  }
}

function landingPage(req, res, rawUrl) {
  const host = req.headers.host || 'your-app.vercel.app';
  const origin = `https://${host}`;
  const manifestUrl = `${origin}/manifest.json`;
  const stremioInstallUrl = `stremio://${manifestUrl.replace('https://', '')}`;
  
  res.setHeader('Content-Type', 'text/html');
  res.status(200).send(`
    <!DOCTYPE html>
    <html><head><title>Made2Seed Stremio Addon</title>
    <style>body{font-family:sans-serif;background:#121212;color:#fff;text-align:center;padding:50px;}h1{color:#4CAF50;}</style>
    </head><body>
      <h1>🎬 Made2Seed Addon (Stream X-Ray Edition)</h1>
      <p>Catalog is working! Bulletproof stream extractor installed.</p>
      <a href="${stremioInstallUrl}" style="display:inline-block;padding:15px 40px;background:#4CAF50;color:white;text-decoration:none;border-radius:8px;font-size:20px;font-weight:bold;margin-top:20px;">Install in Stremio</a>
    </body></html>
  `);
}

function getManifest() {
  return {
    id: 'community.made2seed.vercel',
    version: '4.0.0',
    name: 'Made2Seed',
    description: 'Complete Made2Seed experience with full filters and bulletproof streams.',
    resources: ['catalog', 'meta', 'stream'],
    types: ['movie', 'series'],
    catalogs: [
      { type: 'movie', id: 'm2s_movies', name: 'All Movies', extra: [{ name: 'search' }, { name: 'genre', options: ["Action", "Adventure", "Animation", "Biography", "Comedy", "Crime", "Documentary", "Drama", "Family", "Fantasy", "Horror", "Mystery", "Romance", "Sci-Fi", "Thriller", "Bollywood", "Anime"] }, { name: 'country', options: ["United States", "United Kingdom", "Canada", "France", "Germany", "Japan", "South Korea", "India", "Spain", "Italy", "Australia", "Brazil", "Mexico", "China", "Turkey", "Poland"] }, { name: 'language', options: ["en", "es", "fr", "de", "it", "pt", "ru", "ja", "ko", "hi", "ta", "te", "zh", "ar", "tr", "pl"] }, { name: 'quality', options: ["2160p", "1080p", "720p", "480p", "3D"] }, { name: 'order_by', options: ['rating', 'downloads', 'latest'] }] },
      { type: 'movie', id: 'm2s_trending_movies', name: 'Trending Movies' },
      { type: 'movie', id: 'm2s_new_releases', name: 'New Releases' },
      { type: 'movie', id: 'm2s_in_cinemas', name: 'In Cinemas' },
      { type: 'movie', id: 'm2s_now_in_4k', name: 'Now in 4K' },
      { type: 'movie', id: 'm2s_just_added', name: 'Just Added' },
      { type: 'series', id: 'm2s_series', name: 'All Series', extra: [{ name: 'search' }, { name: 'genre', options: ["Action", "Adventure", "Animation", "Comedy", "Crime", "Documentary", "Drama", "Family", "Fantasy", "Horror", "Mystery", "Romance", "Sci-Fi", "Thriller", "Anime", "Asian TV"] }, { name: 'quality', options: ["2160p", "1080p", "720p", "480p", "3D"] }, { name: 'order_by', options: ['rating', 'downloads', 'latest'] }] },
      { type: 'series', id: 'm2s_trending_series', name: 'Trending Series' },
      { type: 'series', id: 'm2s_aired_this_week', name: 'Aired This Week' },
      { type: 'series', id: 'm2s_netflix', name: 'Netflix' },
      { type: 'series', id: 'm2s_prime', name: 'Prime Video' },
      { type: 'series', id: 'm2s_disney', name: 'Disney+' },
      { type: 'series', id: 'm2s_apple', name: 'Apple TV+' },
      { type: 'series', id: 'm2s_hbo', name: 'HBO' },
      { type: 'series', id: 'm2s_max', name: 'Max' },
      { type: 'series', id: 'm2s_hulu', name: 'Hulu' },
      { type: 'series', id: 'm2s_paramount', name: 'Paramount+' },
      { type: 'series', id: 'm2s_peacock', name: 'Peacock' },
      { type: 'series', id: 'm2s_bbc', name: 'BBC One' }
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
    'Cache-Control': 'no-cache'
  };
  const resp = await fetch(urlStr, { headers, redirect: 'follow' });
  if (!resp.ok) throw new Error(`Made2Seed blocked Vercel IP! Status: ${resp.status}`);
  return await resp.text();
}

async function getCatalog(type, id, extraStr) {
  try {
    let basePath = '';
    const params = new URLSearchParams();

    if (id === 'm2s_movies' || id === 'm2s_in_cinemas' || id === 'm2s_now_in_4k' || id === 'm2s_just_added') basePath = '/movies';
    else if (id === 'm2s_trending_movies') basePath = '/trending/movies';
    else if (id === 'm2s_new_releases') basePath = '/latest';
    else if (id === 'm2s_trending_series') basePath = '/trending/series';
    else if (id.startsWith('m2s_')) basePath = '/series';
    else basePath = type === 'movie' ? '/movies' : '/series';

    if (id === 'm2s_in_cinemas') params.set('show', 'theaters');
    if (id === 'm2s_now_in_4k') params.set('quality', '2160p');
    if (id === 'm2s_just_added' || id === 'm2s_aired_this_week') params.set('order_by', 'latest');
    
    const networkMap = { 'm2s_netflix': 'Netflix', 'm2s_prime': 'Prime Video', 'm2s_disney': 'Disney+', 'm2s_apple': 'Apple TV', 'm2s_hbo': 'HBO', 'm2s_max': 'Max', 'm2s_hulu': 'Hulu', 'm2s_paramount': 'Paramount+', 'm2s_peacock': 'Peacock', 'm2s_bbc': 'BBC One' };
    if (networkMap[id]) params.set('network', networkMap[id]);

    let page = 1;
    if (extraStr) {
      const filters = extraStr.split('&');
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
    }
    if (page > 1) params.set('page', page.toString());

    let urlStr = `https://made2seed.org${basePath}`;
    if (params.toString()) urlStr += `?${params.toString()}`;
    
    const html = await fetchHtml(urlStr);
    return { metas: parseCatalogHtml(html, type) };
  } catch (err) {
    return { metas: [], error: err.message }; 
  }
}

function parseCatalogHtml(html, type) {
  const metas = [];
  const cards = html.split('<div class="card');
  for (const card of cards) {
    const hrefMatch = card.match(/href="([^"]*(?:movies|series)\/[^"]+)"/);
    if (!hrefMatch) continue;
    let href = hrefMatch[1];
    if (href.startsWith('/')) href = `https://made2seed.org${href}`;
    
    const posterMatch = card.match(/src="([^"]+image\.tmdb\.org[^"]+)"/);
    const poster = posterMatch ? posterMatch[1] : '';
    const titleMatch = card.match(/<h3[^>]*>([^<]+)<\/h3>/);
    const title = titleMatch ? titleMatch[1].trim() : '';
    const yearMatch = card.match(/<span>(\d{4})<\/span>/);
    const year = yearMatch ? parseInt(yearMatch[1]) : 0;
    
    if (href && title) {
      const idSlug = href.split('/').pop();
      metas.push({ id: `m2s:${idSlug}`, type: type, name: title, poster: poster, year: year });
    }
  }
  return metas;
}

async function getMeta(type, id) {
  try {
    const slug = id.replace('m2s:', '');
    const url = `https://made2seed.org/${type === 'movie' ? 'movies' : 'series'}/${slug}`;
    const html = await fetchHtml(url);
    return { meta: parseMetaHtml(html, type, slug) };
  } catch (err) {
    return { meta: { id: id, type: type, name: 'Failed to load details' } };
  }
}

function parseMetaHtml(html, type, slug) {
  const titleMatch = html.match(/<h1[^>]*>([^<]+)<\/h1>/);
  const title = titleMatch ? titleMatch[1].trim() : 'Unknown';
  const yearMatch = slug.match(/-(\d{4})$/);
  const year = yearMatch ? parseInt(yearMatch[1]) : 0;
  const posterMatch = html.match(/src="(https:\/\/image\.tmdb\.org\/t\/p\/[^"]+)"/);
  const poster = posterMatch ? posterMatch[1] : '';
  const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]+)"/);
  const description = descMatch ? descMatch[1] : '';
  
  const genres = [...html.matchAll(/href="\?genre=[^"]*"[^>]*>([^<]+)<\/a>/g)].map(m => m[1].trim());
  
  const meta = { id: `m2s:${slug}`, type: type, name: title, poster: poster, year: year, description: description, genres: genres };
  
  if (type === 'series') {
    meta.videos = [...html.matchAll(/data-e="(\d+)"\s+data-s="(\d+)"\s+data-watch-label="S\d+E\d+\s*·\s*([^"]+)"/g)]
      .map(m => ({ id: `m2s:${slug}:${m[2]}:${m[1]}`, title: m[3].trim(), season: parseInt(m[2]), episode: parseInt(m[1]) }));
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
    
    // STREAM X-RAY: If no streams are found, return diagnostic info so you can see exactly why in the browser!
    if (streams.length === 0) {
      const magnetMatches = [...html.matchAll(/magnet:\?xt=urn:btih:([^"&'\\]+)/g)];
      const foundHashes = magnetMatches.map(m => m[1]);
      return { 
        streams: [], 
        debug: {
          message: "Regex found 0 streams. Here is the diagnostic data:",
          htmlLength: html.length,
          containsMagnet: html.includes('magnet:'),
          foundHashes: foundHashes.slice(0, 5),
          requestedSeasonEpisode: season ? `S${season}E${episode}` : 'Movie'
        }
      };
    }
    
    return { streams };
  } catch (err) {
    return { streams: [], debug: err.message };
  }
}

function parseStreamsHtml(html, type, season, episode) {
  const streams = [];
  // BULLETPROOF REGEX: Catches magnets inside quotes, single quotes, or JavaScript functions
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
