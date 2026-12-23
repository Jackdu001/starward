// Every word on screen. tools/check-text.mjs compares this with docs/facts.md, so change both together.
export const TITLE_CARD = { t0: 0.15, t1: 4.0, en: 'SHIBUYA CROSSING', zh: '涩谷十字路口', place: 'Tokyo, Japan 日本东京', line: "Often called the world's busiest crossing", ask: 'Ready for your space journey?' };
// at = where the text sits on a 1920x1080 frame. to = what the thin line points at (see engine labels).
// also = a second, smaller body the title names; x = where its short line leaves the top of the title. big = a thick ring that reads on a phone.
export const CALLOUTS = [
  { id: 'earthmoon', t0: 7.7, t1: 10.0, en: 'EARTH AND MOON', zh: '地球与月球', to: 'earth', at: [1240, 720], also: { to: 'moon', t0: 8.1, t1: 9.6, x: 60 } },
  { id: 'venusmars', t0: 10.35, t1: 12.2, en: 'VENUS AND MARS', zh: '金星与火星', to: 'mars', side: 'right', at: [140, 230] },
  { id: 'asteroid', t0: 13.2, t1: 16.4, en: 'ASTEROID BELT', zh: '小行星带', line: 'Mostly empty space', to: 'vesta', at: [1180, 220] },
  { id: 'jupiter', t0: 17.35, t1: 20.1, en: 'JUPITER', zh: '木星', to: 'jupiter', tag: true },
  { id: 'saturn', t0: 17.68, t1: 20.1, en: 'SATURN', zh: '土星', to: 'saturn', tag: true },
  { id: 'uranus', t0: 17.45, t1: 20.1, en: 'URANUS', zh: '天王星', to: 'uranus', tag: true },
  { id: 'neptune', t0: 17.55, t1: 20.1, en: 'NEPTUNE', zh: '海王星', to: 'neptune', tag: true },
  { id: 'pluto', t0: 21.2, t1: 24.0, en: 'PLUTO', zh: '冥王星', to: 'pluto', at: [1240, 250] },
  { id: 'kuiper', t0: 26.3, t1: 29.5, en: 'KUIPER BELT', zh: '柯伊伯带', line: 'Icy worlds past Neptune', to: 'kuiper', at: [140, 250] },
  { id: 'heliopause', t0: 32.5, t1: 35.5, en: 'HELIOPAUSE', zh: '日球层顶', line: 'Where the solar wind stops', to: 'heliopause', at: [1150, 250] },
  { id: 'oort', t0: 42.6, t1: 46.5, en: 'OORT CLOUD', zh: '奥尔特云', line: 'Predicted, never directly seen', to: 'oort', at: [140, 240] },
  { id: 'alphacen', t0: 48.5, t1: 50.4, en: 'ALPHA CENTAURI', zh: '半人马座α星', to: 'alphacen', at: [1080, 260] },
  { id: 'orion', t0: 53.5, t1: 56.1, en: 'ORION ARM', zh: '猎户臂', line: 'Our home spiral arm', to: 'orion', at: [140, 240] },
  { id: 'pillars', t0: 59.4, t1: 63.2, en: 'PILLARS OF CREATION', zh: '创生之柱', line: 'In the Eagle Nebula 鹰状星云', to: 'pillars', at: [1080, 200] },
  { id: 'starlight', t0: 65.2, t1: 68.8, en: 'SHAPED BY STARLIGHT', zh: '星光塑造', line: 'Young stars erode the gas', to: 'starlight', at: [1060, 104] },
  { id: 'nursery', t0: 71.0, t1: 74.4, en: 'STAR NURSERY', zh: '恒星摇篮', line: 'Stars are being born inside', to: 'nursery', at: [1140, 240] },
  { id: 'webb', t0: 76.0, t1: 79.4, en: 'HUBBLE TO WEBB', zh: '从哈勃到韦布', line: 'Same pillars, infrared view', to: 'webb', at: [140, 220] },
  { id: 'milkyway', t0: 84.8, t1: 88.4, en: 'MILKY WAY', zh: '银河系', line: 'Hundreds of billions of stars', to: 'gc', at: [140, 200] },
  { id: 'here', t0: 87.0, t1: 90.8, en: 'YOU ARE HERE', zh: '你在这里', to: 'sun', tag: true, big: true },
];
export const COUNTER = { label: 'FROM EARTH', au: 'AU', ly: 'LIGHT YEARS' };
export const CREDITS = { t0: 95.7, t1: 97, lines: [
  'Pillars, Webb view: NASA, ESA, CSA, STScI; J. DePasquale, A. Koekemoer, A. Pagan (STScI)',
  'Pillars, Hubble view: NASA, ESA/Hubble and the Hubble Heritage Team',
  'Earth, planets and galaxy: NASA; Solar System Scope (CC BY 4.0)',
  'Tokyo: © OpenStreetMap contributors; MLIT Project PLATEAU, processed. Stars: HYG (CC BY-SA 4.0)',
  'Music: “Age of Wonder” by Scott Buckley (CC BY 4.0), shortened',
] };
