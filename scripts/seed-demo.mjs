import {mkdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';

const cacheDir = process.argv[2];
if (!cacheDir) {
    console.error('Usage: node scripts/seed-demo.mjs <cache-dir>');
    process.exit(1);
}

mkdirSync(cacheDir, {recursive: true});

const DEMO_ALBUMS = [
    {id: 'demo-01', name: 'DISCOVERY', artist: 'DAFT PUNK', year: 2001, bg: '#0f172a', fg: '#f43f5e', hi: '#fde047', style: 0},
    {id: 'demo-02', name: 'IN RAINBOWS', artist: 'RADIOHEAD', year: 2007, bg: '#111111', fg: '#ef4444', hi: '#f59e0b', style: 1},
    {id: 'demo-03', name: 'WOLFGANG', artist: 'PHOENIX', year: 2009, bg: '#fde2e4', fg: '#e63946', hi: '#1d4ed8', style: 2},
    {id: 'demo-04', name: 'MOON SAFARI', artist: 'AIR', year: 1998, bg: '#f8f4e3', fg: '#1d3557', hi: '#e76f51', style: 3},
    {id: 'demo-05', name: 'CURRENTS', artist: 'TAME IMPALA', year: 2015, bg: '#2e1065', fg: '#c084fc', hi: '#fb923c', style: 4},
    {id: 'demo-06', name: 'KIND OF BLUE', artist: 'MILES DAVIS', year: 1959, bg: '#0c2d48', fg: '#2e8bc0', hi: '#b1d4e0', style: 5},
    {id: 'demo-07', name: 'DUMMY', artist: 'PORTISHEAD', year: 1994, bg: '#083344', fg: '#22d3ee', hi: '#f8fafc', style: 0},
    {id: 'demo-08', name: 'BLONDE', artist: 'FRANK OCEAN', year: 2016, bg: '#f8fafc', fg: '#10b981', hi: '#111827', style: 1},
    {id: 'demo-09', name: 'CROSS', artist: 'JUSTICE', year: 2007, bg: '#09090b', fg: '#eab308', hi: '#fef08a', style: 2},
    {id: 'demo-10', name: 'DONUTS', artist: 'J DILLA', year: 2006, bg: '#7f1d1d', fg: '#facc15', hi: '#fef3c7', style: 3},
    {id: 'demo-11', name: 'GEOGADDI', artist: 'BOARDS OF CANADA', year: 2002, bg: '#c2410c', fg: '#fef3c7', hi: '#431407', style: 4},
    {id: 'demo-12', name: 'SYRO', artist: 'APHEX TWIN', year: 2014, bg: '#ecfccb', fg: '#166534', hi: '#84cc16', style: 5},
    {id: 'demo-13', name: 'MEZZANINE', artist: 'MASSIVE ATTACK', year: 1998, bg: '#f5f5f4', fg: '#1c1917', hi: '#dc2626', style: 0},
    {id: 'demo-14', name: 'VESPERTINE', artist: 'BJORK', year: 2001, bg: '#e2e8f0', fg: '#334155', hi: '#0ea5e9', style: 1},
    {id: 'demo-15', name: 'UNTRUE', artist: 'BURIAL', year: 2007, bg: '#090d16', fg: '#64748b', hi: '#e2e8f0', style: 2},
    {id: 'demo-16', name: 'MADVILLAINY', artist: 'MADVILLAIN', year: 2004, bg: '#292524', fg: '#f97316', hi: '#fafaf9', style: 3},
    {id: 'demo-17', name: 'KID A', artist: 'RADIOHEAD', year: 2000, bg: '#0f172a', fg: '#f43f5e', hi: '#ffffff', style: 4},
    {id: 'demo-18', name: 'IMMUNITY', artist: 'JON HOPKINS', year: 2013, bg: '#312e81', fg: '#818cf8', hi: '#e0e7ff', style: 5},
    {id: 'demo-19', name: 'HOMEWORK', artist: 'DAFT PUNK', year: 1997, bg: '#18181b', fg: '#dc2626', hi: '#facc15', style: 0},
    {id: 'demo-20', name: 'SINCE I LEFT YOU', artist: 'AVALANCHES', year: 2000, bg: '#0284c7', fg: '#fde047', hi: '#ffffff', style: 1},
    {id: 'demo-21', name: 'COSMOGRAMMA', artist: 'FLYING LOTUS', year: 2010, bg: '#171717', fg: '#a855f7', hi: '#fde047', style: 2},
    {id: 'demo-22', name: 'ENDTRODUCING', artist: 'DJ SHADOW', year: 1996, bg: '#fef9c3', fg: '#1e3a8a', hi: '#ef4444', style: 3},
    {id: 'demo-23', name: 'RAM', artist: 'DAFT PUNK', year: 2013, bg: '#111827', fg: '#d4af37', hi: '#f3f4f6', style: 4},
    {id: 'demo-24', name: 'SAW 85-92', artist: 'APHEX TWIN', year: 1992, bg: '#ffffff', fg: '#0f172a', hi: '#64748b', style: 5},
    {id: 'demo-25', name: 'LONERISM', artist: 'TAME IMPALA', year: 2012, bg: '#fef08a', fg: '#dc2626', hi: '#1e293b', style: 0},
    {id: 'demo-26', name: 'ISLANDS', artist: 'THE XX', year: 2009, bg: '#0a0a0a', fg: '#ffffff', hi: '#ec4899', style: 1},
    {id: 'demo-27', name: 'SOUVLAKI', artist: 'SLOWDIVE', year: 1993, bg: '#1e1b4b', fg: '#38bdf8', hi: '#f472b6', style: 2},
    {id: 'demo-28', name: 'LOVELESS', artist: 'MBV', year: 1991, bg: '#be123c', fg: '#fda4af', hi: '#fff1f2', style: 3},
    {id: 'demo-29', name: 'HOMOGENIC', artist: 'BJORK', year: 1997, bg: '#7c2d12', fg: '#fb923c', hi: '#fef3c7', style: 4},
    {id: 'demo-30', name: 'OK COMPUTER', artist: 'RADIOHEAD', year: 1997, bg: '#f1f5f9', fg: '#0284c7', hi: '#0f172a', style: 5},
    {id: 'demo-31', name: 'CHANNEL ORANGE', artist: 'FRANK OCEAN', year: 2012, bg: '#f97316', fg: '#ffffff', hi: '#111827', style: 0},
    {id: 'demo-32', name: 'AM', artist: 'ARCTIC MONKEYS', year: 2013, bg: '#09090b', fg: '#f8fafc', hi: '#38bdf8', style: 1},
    {id: 'demo-33', name: 'MELODRAMA', artist: 'LORDE', year: 2017, bg: '#1d4ed8', fg: '#fb7185', hi: '#fde047', style: 2},
    {id: 'demo-34', name: 'IGOR', artist: 'TYLER', year: 2019, bg: '#f9a8d4', fg: '#111827', hi: '#ffffff', style: 3},
    {id: 'demo-35', name: 'FLOWER BOY', artist: 'TYLER', year: 2017, bg: '#fbbf24', fg: '#ea580c', hi: '#14532d', style: 4},
    {id: 'demo-36', name: 'AWAKEN', artist: 'GAMBINO', year: 2016, bg: '#0f172a', fg: '#06b6d4', hi: '#f43f5e', style: 5},
    {id: 'demo-37', name: 'VAMPIRE', artist: 'VAMPIRE WEEKEND', year: 2013, bg: '#fafafa', fg: '#18181b', hi: '#ef4444', style: 0},
    {id: 'demo-38', name: 'PLASTIC BEACH', artist: 'GORILLAZ', year: 2010, bg: '#fb7185', fg: '#0369a1', hi: '#fef08a', style: 1},
    {id: 'demo-39', name: 'DEMON DAYS', artist: 'GORILLAZ', year: 2005, bg: '#1e293b', fg: '#f43f5e', hi: '#38bdf8', style: 2},
    {id: 'demo-40', name: 'TEEN DREAM', artist: 'BEACH HOUSE', year: 2010, bg: '#f5f5f4', fg: '#111827', hi: '#eab308', style: 3},
    {id: 'demo-41', name: 'BLOOM', artist: 'BEACH HOUSE', year: 2012, bg: '#171717', fg: '#e5e5e5', hi: '#a3a3a3', style: 4},
    {id: 'demo-42', name: 'RODEO', artist: 'TRAVIS SCOTT', year: 2015, bg: '#fef3c7', fg: '#92400e', hi: '#1c1917', style: 5},
    {id: 'demo-43', name: 'CTRL', artist: 'SZA', year: 2017, bg: '#14532d', fg: '#4ade80', hi: '#fef08a', style: 0},
    {id: 'demo-44', name: 'DAMN.', artist: 'KENDRICK', year: 2017, bg: '#991b1b', fg: '#ffffff', hi: '#111111', style: 1},
    {id: 'demo-45', name: 'GKMC', artist: 'KENDRICK', year: 2012, bg: '#e7e5e4', fg: '#0f766e', hi: '#1c1917', style: 2},
    {id: 'demo-46', name: 'BUBBA', artist: 'KAYTRANADA', year: 2019, bg: '#4c1d95', fg: '#f472b6', hi: '#34d399', style: 3},
    {id: 'demo-47', name: '99.9%', artist: 'KAYTRANADA', year: 2016, bg: '#fde047', fg: '#dc2626', hi: '#1d4ed8', style: 4},
    {id: 'demo-48', name: 'IN COLOUR', artist: 'JAMIE XX', year: 2015, bg: '#ec4899', fg: '#3b82f6', hi: '#facc15', style: 5},
];

function esc(s) {
    return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function renderArtwork(a) {
    switch (a.style) {
        case 0: // Bold diagonal color-block + Swiss type
            return `
  <rect width="512" height="512" fill="${a.bg}"/>
  <polygon points="0,0 512,0 512,310 0,430" fill="${a.fg}"/>
  <circle cx="370" cy="175" r="105" fill="${a.hi}"/>
  <text x="34" y="458" font-family="sans-serif" font-size="38" font-weight="900" fill="#ffffff">${esc(a.name)}</text>
  <text x="34" y="490" font-family="sans-serif" font-size="18" font-weight="700" fill="${a.hi}">${esc(a.artist)}</text>`;
        case 1: // Editorial poster stripes
            return `
  <rect width="512" height="512" fill="${a.bg}"/>
  <rect x="0" y="96" width="512" height="72" fill="${a.fg}"/>
  <rect x="0" y="186" width="512" height="44" fill="${a.hi}"/>
  <rect x="0" y="248" width="512" height="22" fill="${a.fg}" fill-opacity="0.7"/>
  <text x="36" y="72" font-family="sans-serif" font-size="40" font-weight="900" fill="${a.hi}">${esc(a.name)}</text>
  <text x="36" y="472" font-family="sans-serif" font-size="22" font-weight="700" fill="${a.fg}">${esc(a.artist)}</text>`;
        case 2: // Bauhaus geometric blocks
            return `
  <rect width="512" height="512" fill="${a.bg}"/>
  <rect x="36" y="36" width="210" height="210" fill="${a.fg}"/>
  <circle cx="356" cy="141" r="105" fill="${a.hi}"/>
  <polygon points="36,476 246,276 476,476" fill="${a.fg}" fill-opacity="0.88"/>
  <text x="42" y="148" font-family="sans-serif" font-size="30" font-weight="900" fill="#ffffff">${esc(a.name)}</text>
  <text x="42" y="182" font-family="sans-serif" font-size="16" font-weight="700" fill="${a.bg}">${esc(a.artist)}</text>`;
        case 3: // Horizon / sunset gradient
            return `
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${a.bg}"/><stop offset="62%" stop-color="${a.fg}"/><stop offset="100%" stop-color="${a.hi}"/></linearGradient></defs>
  <rect width="512" height="512" fill="url(#g)"/>
  <circle cx="256" cy="240" r="110" fill="${a.hi}" fill-opacity="0.9"/>
  <rect x="0" y="310" width="512" height="202" fill="${a.bg}" fill-opacity="0.75"/>
  <text x="256" y="405" text-anchor="middle" font-family="sans-serif" font-size="38" font-weight="900" fill="#ffffff">${esc(a.name)}</text>
  <text x="256" y="445" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="600" fill="${a.hi}">${esc(a.artist)}</text>`;
        case 4: // Framed gallery sleeve
            return `
  <rect width="512" height="512" fill="${a.bg}"/>
  <rect x="44" y="44" width="424" height="340" fill="${a.fg}"/>
  <polygon points="44,384 220,140 468,384" fill="${a.hi}"/>
  <text x="44" y="438" font-family="sans-serif" font-size="34" font-weight="900" fill="${a.hi}">${esc(a.name)}</text>
  <text x="44" y="472" font-family="sans-serif" font-size="18" font-weight="700" fill="${a.fg}">${esc(a.artist)} · ${a.year}</text>`;
        default: // Minimalist op-art bars
            return `
  <rect width="512" height="512" fill="${a.bg}"/>
  <rect x="64" y="90" width="384" height="28" fill="${a.fg}"/>
  <rect x="64" y="144" width="290" height="28" fill="${a.hi}"/>
  <rect x="64" y="198" width="384" height="28" fill="${a.fg}"/>
  <rect x="64" y="252" width="210" height="28" fill="${a.hi}"/>
  <text x="64" y="395" font-family="sans-serif" font-size="40" font-weight="900" fill="${a.fg}">${esc(a.name)}</text>
  <text x="64" y="435" font-family="sans-serif" font-size="20" font-weight="700" fill="${a.hi}">${esc(a.artist)}</text>`;
    }
}

const catalog = DEMO_ALBUMS.map(album => {
    const fileName = `${album.id}-demo.svg`;
    const filePath = path.join(cacheDir, fileName);
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${renderArtwork(album)}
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
