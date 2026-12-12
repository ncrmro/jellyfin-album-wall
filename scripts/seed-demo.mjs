import {mkdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';

const cacheDir = process.argv[2];
if (!cacheDir) {
    console.error('Usage: node scripts/seed-demo.mjs <cache-dir>');
    process.exit(1);
}

mkdirSync(cacheDir, {recursive: true});

const DEMO_ALBUMS = [
    {id: 'demo-01', name: 'Discovery', artist: 'Daft Punk', year: 2001, c1: '#1a1f36', c2: '#ff6b6b', accent: '#ffd166'},
    {id: 'demo-02', name: 'In Rainbows', artist: 'Radiohead', year: 2007, c1: '#141414', c2: '#e63946', accent: '#f4a261'},
    {id: 'demo-03', name: 'Random Access Memories', artist: 'Daft Punk', year: 2013, c1: '#0d1117', c2: '#c9a227', accent: '#e5e7eb'},
    {id: 'demo-04', name: 'Music Has the Right to Children', artist: 'Boards of Canada', year: 1998, c1: '#1d4e5f', c2: '#7fb3b5', accent: '#f2e8cf'},
    {id: 'demo-05', name: 'Selected Ambient Works', artist: 'Aphex Twin', year: 1992, c1: '#23272a', c2: '#99aab5', accent: '#ffffff'},
    {id: 'demo-06', name: 'Currents', artist: 'Tame Impala', year: 2015, c1: '#2b193d', c2: '#c77dff', accent: '#ff9e00'},
    {id: 'demo-07', name: 'Mezzanine', artist: 'Massive Attack', year: 1998, c1: '#111315', c2: '#3a3f47', accent: '#e0e0e0'},
    {id: 'demo-08', name: 'Kind of Blue', artist: 'Miles Davis', year: 1959, c1: '#0b2545', c2: '#134074', accent: '#8da9c4'},
    {id: 'demo-09', name: 'Dummy', artist: 'Portishead', year: 1994, c1: '#12263a', c2: '#06bcc1', accent: '#f4edea'},
    {id: 'demo-10', name: 'Vespertine', artist: 'Björk', year: 2001, c1: '#222831', c2: '#eeeeee', accent: '#76abae'},
    {id: 'demo-11', name: 'Untrue', artist: 'Burial', year: 2007, c1: '#0f172a', c2: '#334155', accent: '#94a3b8'},
    {id: 'demo-12', name: 'Moon Safari', artist: 'Air', year: 1998, c1: '#1e3a5f', c2: '#ee6c4d', accent: '#f7ede2'},
    {id: 'demo-13', name: 'Geogaddi', artist: 'Boards of Canada', year: 2002, c1: '#5c1a1b', c2: '#d97706', accent: '#fef3c7'},
    {id: 'demo-14', name: 'Cross', artist: 'Justice', year: 2007, c1: '#111111', c2: '#d4af37', accent: '#fff8dc'},
    {id: 'demo-15', name: 'Endtroducing.....', artist: 'DJ Shadow', year: 1996, c1: '#1b263b', c2: '#415a77', accent: '#e0e1dd'},
    {id: 'demo-16', name: 'Blonde', artist: 'Frank Ocean', year: 2016, c1: '#1f2937', c2: '#10b981', accent: '#f9fafb'},
    {id: 'demo-17', name: 'Cosmogramma', artist: 'Flying Lotus', year: 2010, c1: '#18181b', c2: '#a855f7', accent: '#fde047'},
    {id: 'demo-18', name: 'Donuts', artist: 'J Dilla', year: 2006, c1: '#3b1f2b', c2: '#db162f', accent: '#f4d35e'},
    {id: 'demo-19', name: 'Madvillainy', artist: 'Madvillain', year: 2004, c1: '#1c1917', c2: '#78716c', accent: '#f97316'},
    {id: 'demo-20', name: 'Since I Left You', artist: 'The Avalanches', year: 2000, c1: '#1e3a8a', c2: '#38bdf8', accent: '#fef08a'},
    {id: 'demo-21', name: 'Homework', artist: 'Daft Punk', year: 1997, c1: '#09090b', c2: '#dc2626', accent: '#facc15'},
    {id: 'demo-22', name: 'Kid A', artist: 'Radiohead', year: 2000, c1: '#0f172a', c2: '#e11d48', accent: '#f8fafc'},
    {id: 'demo-23', name: 'Immunity', artist: 'Jon Hopkins', year: 2013, c1: '#1e1b4b', c2: '#6366f1', accent: '#c7d2fe'},
    {id: 'demo-24', name: 'Syro', artist: 'Aphex Twin', year: 2014, c1: '#14532d', c2: '#84cc16', accent: '#f7fee7'},
];

function escapeXml(str) {
    return str
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;');
}

const catalog = DEMO_ALBUMS.map((album, idx) => {
    const fileName = `${album.id}-demo.svg`;
    const filePath = path.join(cacheDir, fileName);
    const angle = (idx * 37) % 360;
    const cx = 180 + ((idx * 43) % 160);
    const cy = 140 + ((idx * 29) % 160);

    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" gradientTransform="rotate(${angle})">
      <stop offset="0%" stop-color="${album.c1}"/>
      <stop offset="100%" stop-color="${album.c2}"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <circle cx="${cx}" cy="${cy}" r="145" fill="${album.accent}" fill-opacity="0.22"/>
  <circle cx="${cx}" cy="${cy}" r="88" fill="${album.c1}" fill-opacity="0.38"/>
  <circle cx="${cx}" cy="${cy}" r="22" fill="${album.accent}" fill-opacity="0.85"/>
  <rect x="0" y="376" width="512" height="136" fill="#000000" fill-opacity="0.38"/>
  <text x="28" y="432" font-family="sans-serif" font-size="26" font-weight="700" fill="#ffffff">${escapeXml(album.name)}</text>
  <text x="28" y="468" font-family="sans-serif" font-size="18" fill="#e5e7eb">${escapeXml(album.artist)} · ${album.year}</text>
</svg>
`;
    writeFileSync(filePath, svg, 'utf8');

    return {
        id: album.id,
        name: album.name,
        artist: album.artist,
        year: album.year,
        primaryImageTag: 'demo',
        coverUrl: null,
        cachedCoverPath: filePath,
    };
});

writeFileSync(path.join(cacheDir, 'catalog.json'), JSON.stringify(catalog, null, 2), 'utf8');
console.log(`[seed-demo] Seeded ${catalog.length} demo albums in ${cacheDir}`);
