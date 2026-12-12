import {existsSync, mkdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';

const rawCacheDir = process.argv[2];
if (!rawCacheDir) {
    console.error('Usage: node scripts/seed-demo.mjs <cache-dir>');
    process.exit(1);
}
const cacheDir = path.resolve(rawCacheDir);

mkdirSync(cacheDir, {recursive: true});

const DEMO_ALBUMS = [
    {id: 'demo-01', name: 'Discovery', artist: 'Daft Punk', year: 2001},
    {id: 'demo-02', name: 'In Rainbows', artist: 'Radiohead', year: 2007},
    {id: 'demo-03', name: 'Wolfgang Amadeus Phoenix', artist: 'Phoenix', year: 2009},
    {id: 'demo-04', name: 'Moon Safari', artist: 'Air', year: 1998},
    {id: 'demo-05', name: 'Currents', artist: 'Tame Impala', year: 2015},
    {id: 'demo-06', name: 'Kind of Blue', artist: 'Miles Davis', year: 1959},
    {id: 'demo-07', name: 'Dummy', artist: 'Portishead', year: 1994},
    {id: 'demo-08', name: 'Blonde', artist: 'Frank Ocean', year: 2016},
    {id: 'demo-09', name: 'Cross', artist: 'Justice', year: 2007},
    {id: 'demo-10', name: 'Donuts', artist: 'J Dilla', year: 2006},
    {id: 'demo-11', name: 'Geogaddi', artist: 'Boards of Canada', year: 2002},
    {id: 'demo-12', name: 'Syro', artist: 'Aphex Twin', year: 2014},
    {id: 'demo-13', name: 'Mezzanine', artist: 'Massive Attack', year: 1998},
    {id: 'demo-14', name: 'Vespertine', artist: 'Bjork', year: 2001},
    {id: 'demo-15', name: 'Untrue', artist: 'Burial', year: 2007},
    {id: 'demo-16', name: 'Madvillainy', artist: 'Madvillain', year: 2004},
    {id: 'demo-17', name: 'Kid A', artist: 'Radiohead', year: 2000},
    {id: 'demo-18', name: 'Immunity', artist: 'Jon Hopkins', year: 2013},
    {id: 'demo-19', name: 'Homework', artist: 'Daft Punk', year: 1997},
    {id: 'demo-20', name: 'Since I Left You', artist: 'The Avalanches', year: 2000},
    {id: 'demo-21', name: 'Cosmogramma', artist: 'Flying Lotus', year: 2010},
    {id: 'demo-22', name: 'Endtroducing', artist: 'DJ Shadow', year: 1996},
    {id: 'demo-23', name: 'Random Access Memories', artist: 'Daft Punk', year: 2013},
    {id: 'demo-24', name: 'Selected Ambient Works 85-92', artist: 'Aphex Twin', year: 1992},
    {id: 'demo-25', name: 'Lonerism', artist: 'Tame Impala', year: 2012},
    {id: 'demo-26', name: 'xx', artist: 'The xx', year: 2009},
    {id: 'demo-27', name: 'Souvlaki', artist: 'Slowdive', year: 1993},
    {id: 'demo-28', name: 'Loveless', artist: 'my bloody valentine', year: 1991},
    {id: 'demo-29', name: 'Homogenic', artist: 'Bjork', year: 1997},
    {id: 'demo-30', name: 'OK Computer', artist: 'Radiohead', year: 1997},
    {id: 'demo-31', name: 'channel ORANGE', artist: 'Frank Ocean', year: 2012},
    {id: 'demo-32', name: 'AM', artist: 'Arctic Monkeys', year: 2013},
    {id: 'demo-33', name: 'Melodrama', artist: 'Lorde', year: 2017},
    {id: 'demo-34', name: 'IGOR', artist: 'Tyler, The Creator', year: 2019},
    {id: 'demo-35', name: 'Flower Boy', artist: 'Tyler, The Creator', year: 2017},
    {id: 'demo-36', name: 'Awaken, My Love!', artist: 'Childish Gambino', year: 2016},
    {id: 'demo-37', name: 'Modern Vampires of the City', artist: 'Vampire Weekend', year: 2013},
    {id: 'demo-38', name: 'Plastic Beach', artist: 'Gorillaz', year: 2010},
    {id: 'demo-39', name: 'Demon Days', artist: 'Gorillaz', year: 2005},
    {id: 'demo-40', name: 'Teen Dream', artist: 'Beach House', year: 2010},
    {id: 'demo-41', name: 'Bloom', artist: 'Beach House', year: 2012},
    {id: 'demo-42', name: 'Rodeo', artist: 'Travis Scott', year: 2015},
    {id: 'demo-43', name: 'Ctrl', artist: 'SZA', year: 2017},
    {id: 'demo-44', name: 'DAMN.', artist: 'Kendrick Lamar', year: 2017},
    {id: 'demo-45', name: 'good kid, m.A.A.d city', artist: 'Kendrick Lamar', year: 2012},
    {id: 'demo-46', name: 'BUBBA', artist: 'KAYTRANADA', year: 2019},
    {id: 'demo-47', name: '99.9%', artist: 'KAYTRANADA', year: 2016},
    {id: 'demo-48', name: 'In Colour', artist: 'Jamie xx', year: 2015},
];

async function fetchCoverJpeg(album) {
    const filePath = path.join(cacheDir, `${album.id}-demo.jpg`);
    if (existsSync(filePath)) {
        return filePath;
    }

    const query = encodeURIComponent(`${album.artist} ${album.name}`);
    const searchUrl = `https://itunes.apple.com/search?term=${query}&entity=album&limit=1`;
    try {
        const res = await fetch(searchUrl, {signal: AbortSignal.timeout(8000)});
        if (!res.ok) {
            return null;
        }
        const data = await res.json();
        const art100 = data?.results?.[0]?.artworkUrl100;
        if (!art100) {
            return null;
        }
        const art600 = art100.replace('100x100bb', '600x600bb');
        const imgRes = await fetch(art600, {signal: AbortSignal.timeout(8000)});
        if (!imgRes.ok) {
            return null;
        }
        const buf = Buffer.from(await imgRes.arrayBuffer());
        writeFileSync(filePath, buf);
        return filePath;
    } catch {
        return null;
    }
}

async function runWithConcurrency(items, limit, fn) {
    const results = new Array(items.length);
    let next = 0;
    const workers = Array.from({length: Math.min(limit, items.length)}, async () => {
        while (next < items.length) {
            const idx = next++;
            results[idx] = await fn(items[idx], idx);
        }
    });
    await Promise.all(workers);
    return results;
}

const coverPaths = await runWithConcurrency(DEMO_ALBUMS, 8, fetchCoverJpeg);

const catalog = [];
for (let i = 0; i < DEMO_ALBUMS.length; i++) {
    const album = DEMO_ALBUMS[i];
    const cachedCoverPath = coverPaths[i];
    if (!cachedCoverPath) {
        continue;
    }
    catalog.push({
        id: album.id,
        name: album.name,
        artist: album.artist,
        year: album.year,
        primaryImageTag: 'demo',
        coverUrl: null,
        cachedCoverPath,
    });
}

writeFileSync(path.join(cacheDir, 'catalog.json'), JSON.stringify(catalog, null, 2), 'utf8');
console.log(
    `[seed-demo] Seeded ${catalog.length}/${DEMO_ALBUMS.length} real album covers in ${cacheDir}`,
);
