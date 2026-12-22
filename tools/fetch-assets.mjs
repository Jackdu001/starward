// Downloads every free asset the film uses into assets/raw/<group>/ (not committed).
// Usage: node tools/fetch-assets.mjs [group ...]   Finished files are skipped, so it can be re-run.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
const ROOT = path.resolve(import.meta.dirname, '..', 'assets', 'raw');
const SSS = 'https://www.solarsystemscope.com/textures/download/';
const NASA = 'https://assets.science.nasa.gov/content/dam/science/';
const SVS = NASA + 'cds/svs/a000000/';
const NIGHT = NASA + 'esd/eo/images/imagerecords/144000/144898/';
const PH = 'https://dl.polyhaven.org/file/ph-assets/';
const GF = 'https://raw.githubusercontent.com/google/fonts/main/ofl/';
const PLATEAU = 'https://assets.cms.plateau.reearth.io/assets/16/b016d3-42ef-4428-ad99-d229310b39fd/13113_shibuya-ku_pref_2025_citygml_1_op_bldg_3dtiles_13113_shibuya-ku_lod2/';
export const CROSSING = { lat: 35.6595, lon: 139.7005 };

const files = [
  ['night', 'BlackMarble_2016_D1.jpg', NIGHT + 'BlackMarble_2016_D1.jpg'],
  ['night', 'BlackMarble_2016_3km.jpg', NIGHT + 'BlackMarble_2016_3km.jpg'],
  ['night', 'ISS054-E-62910.jpg', 'https://eol.jsc.nasa.gov/DatabaseImages/ESC/large/ISS054/ISS054-E-62910.JPG'],
  ...['8k_earth_daymap.jpg', '8k_earth_clouds.jpg', '8k_earth_specular_map.tif', '4k_venus_atmosphere.jpg', '8k_mars.jpg', '8k_jupiter.jpg',
    '8k_saturn.jpg', '8k_saturn_ring_alpha.png', '2k_uranus.jpg', '2k_neptune.jpg'].map(f => ['planets', f, SSS + f]),
  ['moon', 'lroc_color_16bit_srgb_4k.tif', SVS + 'a004700/a004720/lroc_color_16bit_srgb_4k.tif'],
  ['moon', 'ldem_16_uint.tif', SVS + 'a004700/a004720/ldem_16_uint.tif'],
  ['pluto', 'PIA11707.jpg', NASA + 'psd/photojournal/pia/pia11/pia11707/PIA11707.jpg'],
  ['asteroids', 'Vesta_1_100.glb', NASA + 'psd/solar/2023/09/v/Vesta_1_100.glb'],
  ['asteroids', 'Eros_1_10.glb', NASA + 'psd/solar/2023/09/e/Eros_1_10.glb'],
  ['asteroids', 'Arrokoth.glb', NASA + 'psd/solar/2023/09/a/Arrokoth.glb'],
  ['stars', 'starmap_2020_8k.exr', SVS + 'a004800/a004851/starmap_2020_8k.exr'],
  ['stars', 'hyg_v44.csv.gz', 'https://codeberg.org/astronexus/hyg/media/branch/main/data/hyg/CURRENT/hyg_v44.csv.gz'],
  ['pillars', 'webb_nircam_weic2216b.jpg', 'https://cdn.esawebb.org/archives/images/large/weic2216b.jpg'],
  ['pillars', 'webb_miri_weic2218a.jpg', 'https://cdn.esawebb.org/archives/images/large/weic2218a.jpg'],
  ['pillars', 'hubble_heic1501a.jpg', 'https://cdn.esahubble.org/archives/images/large/heic1501a.jpg'],
  ['pillars', 'pillars_model.stl', 'https://stsci-opo.org/STScI-01HZ7NPAH73C19RNBBEAHDN01F.stl'],
  ['galaxy', 'PIA10748.jpg', NASA + 'psd/photojournal/pia/pia10/pia10748/PIA10748.jpg'],
  ...['diff', 'nor_gl', 'rough'].map(m => ['street', `asphalt_01_${m}_4k.jpg`, `${PH}Textures/jpg/4k/asphalt_01/asphalt_01_${m}_4k.jpg`]),
  ['street', 'shanghai_bund_4k.hdr', PH + 'HDRIs/hdr/4k/shanghai_bund_4k.hdr'],
  ['fonts', 'NotoSansSC.ttf', GF + 'notosanssc/NotoSansSC%5Bwght%5D.ttf'], ['fonts', 'NotoSansSC-OFL.txt', GF + 'notosanssc/OFL.txt'],
  ['fonts', 'Jura.ttf', GF + 'jura/Jura%5Bwght%5D.ttf'], ['fonts', 'Jura-OFL.txt', GF + 'jura/OFL.txt'],
  ['fonts', 'ShareTechMono.ttf', GF + 'sharetechmono/ShareTechMono-Regular.ttf'], ['fonts', 'ShareTechMono-OFL.txt', GF + 'sharetechmono/OFL.txt'],
];
const MAGIC = { jpg: ['ffd8ff'], png: ['89504e47'], tif: ['49492a00', '4d4d002a', '49492b00', '4d4d002b'], glb: ['676c5446'], exr: ['762f3101'], gz: ['1f8b'], hdr: ['233f'], ttf: ['00010000', '4f54544f'], b3dm: ['6233646d'] };

async function get(group, name, url) {
  const dir = path.join(ROOT, group), out = path.join(dir, name);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (fs.existsSync(out)) return `have ${group}/${name}`;
  await run('curl', ['-fsSL', '--retry', '3', '--retry-delay', '2', '--max-time', '900', '-o', out + '.part', url]);
  const want = MAGIC[name.split('.').pop()];
  if (want) {
    const fd = fs.openSync(out + '.part', 'r'), b = Buffer.alloc(4); fs.readSync(fd, b, 0, 4, 0); fs.closeSync(fd);
    if (!want.some(w => b.toString('hex').startsWith(w))) { fs.rmSync(out + '.part'); throw Error(`${name} is not a real ${name.split('.').pop()} file`); }
  }
  fs.renameSync(out + '.part', out);
  return `got  ${group}/${name} ${(fs.statSync(out).size / 1e6).toFixed(1)} MB`;
}

// Shibuya: only the building tiles within 300 m of the crossing.
async function plateauList() {
  await get('plateau', 'tileset.json', PLATEAU + 'tileset.json');
  const t = JSON.parse(fs.readFileSync(path.join(ROOT, 'plateau', 'tileset.json'), 'utf8'));
  const R = Math.PI / 180, la = CROSSING.lat * R, lo = CROSSING.lon * R, out = [];
  (function walk(n) {
    const b = n.boundingVolume?.region, u = n.content?.uri || n.content?.url;
    if (u && b) {
      const d = Math.hypot(Math.max(b[0] - lo, 0, lo - b[2]) * 6371000 * Math.cos(la), Math.max(b[1] - la, 0, la - b[3]) * 6371000);
      if (d <= 300 && /^[\w./-]+$/.test(u) && !u.includes('..')) out.push(['plateau', u, PLATEAU + u]);
    }
    n.children?.forEach(walk);
  })(t.root);
  return out;
}

// OpenStreetMap: the crossing in detail, buildings for the skyline, main roads for the climb.
const at = (r) => `(around:${r},${CROSSING.lat},${CROSSING.lon})`;
const OSM = {
  'crossing.json': `[out:json][timeout:90];(way${at(350)}[highway];way${at(350)}["area:highway"];node${at(350)}[highway];way${at(350)}[railway];node${at(350)}[natural=tree];);out body geom;`,
  'buildings.json': `[out:json][timeout:120];way${at(2500)}[building];out tags geom;`,
  'roads.json': `[out:json][timeout:180];way(35.45,139.40,35.90,140.05)[highway~"^(motorway|trunk|primary|secondary)$"];out tags geom;`,
  'streets.json': `[out:json][timeout:180];way${at(5000)}[highway~"^(tertiary|residential|unclassified)$"];out tags geom;`,
  'coast.json': `[out:json][timeout:120];way(35.20,139.40,35.90,140.20)[natural=coastline];out geom;`,
};
async function osm() {
  const dir = path.join(ROOT, 'osm'); fs.mkdirSync(dir, { recursive: true });
  const hosts = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
  const log = [];
  for (const [name, q] of Object.entries(OSM)) {
    const out = path.join(dir, name);
    if (fs.existsSync(out)) { log.push(`have osm/${name}`); continue; }
    let ok = false;
    for (let i = 0; i < 6 && !ok; i++) {
      try {
        await run('curl', ['-fsS', '--max-time', '240', '-A', 'map-extract-script/1.0', '-H', 'Accept: application/json', '-o', out + '.part', '--data-urlencode', `data=${q}`, hosts[i % hosts.length]]);
        const n = JSON.parse(fs.readFileSync(out + '.part', 'utf8')).elements.length;
        if (!n) throw Error('empty');
        fs.renameSync(out + '.part', out); log.push(`got  osm/${name} ${n} items`); ok = true;
      } catch { await new Promise(r => setTimeout(r, 4000)); }
    }
    if (!ok) log.push(`FAIL osm/${name}`);
  }
  return log.join('\n');
}

const only = process.argv.slice(2), want = g => !only.length || only.includes(g);
const jobs = files.filter(f => want(f[0]));
if (want('plateau')) jobs.push(...await plateauList());
let bad = 0;
const queue = jobs.slice(), worker = async () => { while (queue.length) { const j = queue.shift(); try { console.log(await get(...j)); } catch (e) { bad++; console.log(`FAIL ${j[0]}/${j[1]}: ${String(e.message).split('\n').pop()}`); } } };
await Promise.all([...Array(10).fill().map(worker), want('osm') ? osm().then(l => { console.log(l); if (l.includes('FAIL')) bad++; }) : null]);
console.log(bad ? `${bad} failed, run again to retry` : 'all assets in place');
process.exitCode = bad ? 1 : 0;
