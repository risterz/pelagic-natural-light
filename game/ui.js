import { DIVE_BOUNDS, DIVE_CIRCLE } from './dive-bounds.js';
import { TRAILHEADS, trailStations } from './deep-trails.js';
import { DIVE_CONDITIONS, getDiveCondition } from './dive-conditions.js';

// A stable address book: additions never change a returning diver's shortcuts.
const siteIds = ['reef', 'wreck', 'open', 'trench', 'hold', 'kelp', 'caverns', 'smokers',
                 'seagrass', 'atoll', 'dunes', 'ridge'];
const {minX, maxX, minZ, maxZ} = DIVE_BOUNDS;
const chartWidth = maxX - minX, chartHeight = maxZ - minZ;
const headings = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const panels = {journal:'Field journal', map:'Dive map', settings:'Settings', help:'Dive controls', expeditions:'Expeditions', forecast:'Dive forecast', notebook:'Field notebook'};
const shortcuts = {f:'scan', b:'flashlight', p:'photo', h:'hide', j:'journal', m:'map', t:'tour', v:'watch', e:'echo', r:'reset', g:'expeditions', x:'wideLens', n:'forecast', '?':'help'};
const qualityCopy = {
  lite: 'Lite lowers detail for smoother swimming on slower devices.',
  high: 'High balances detail and smooth movement.',
  ultra: 'Ultra renders at a higher resolution to smooth fine edges. Switch to High if movement slows.'
};
const esc = 'Escape';
const byId = id => document.getElementById(id);
const all = selector => document.querySelectorAll(selector);
const pad = (n, places = 2) => String(n).padStart(places, '0');
function write(node, text) {
  if (node.textContent !== text) node.textContent = text;
}
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function svg(tag, attrs = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}
function icon(name, className) {
  const node = svg('svg', {'aria-hidden':'true', class:className});
  node.append(svg('use', {href:'#i-' + name}));
  return node;
}

// Original ink silhouettes. These stay legible even before the first discovery.
const silhouettes = {
  kelpfish:'M1 21L7 17Q11 14 13 10L15 14L18 9L20 13L23 9L25 13L29 10L31 13Q41 14 47 19L50 19L59 13Q58 21 60 28L50 24H43Q37 28 32 28L33 25L23 26Q17 33 16 31L16 25L6 23ZM8 19a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0ZM16 18Q30 16 42 21Q29 19 16 21Z',
  'reef-octopus':'M21 17C10 -3 51 -4 39 18Q43 18 45 23C49 29 53 16 58 21Q54 20 54 25Q51 33 40 27Q43 36 52 33Q55 32 54 30Q60 37 47 38Q39 38 36 30Q36 42 43 40Q34 45 30 31Q26 43 18 40Q24 39 24 30Q16 42 6 36Q2 33 7 30Q6 35 12 33Q16 32 19 26Q6 33 5 23Q4 21 1 21C8 17 9 30 16 21ZM20 20a2 2 0 1 0 4 0a2 2 0 1 0 -4 0ZM36 20a2 2 0 1 0 4 0a2 2 0 1 0 -4 0Z',
  'vent-squat-lobster':'M25 13L19 2L27 12L30 8L33 12L41 2L35 13L42 11L46 7L51 2L49 8L55 6L50 13L38 17L46 18L55 14L60 20L54 17L46 22L38 21L49 25L56 32L48 28L37 25L43 30L46 38L40 32L35 30L37 35L34 39L30 37L26 39L23 35L25 30L20 32L14 38L17 30L23 25L12 28L4 32L11 25L22 21L14 22L6 17L0 20L5 14L14 18L22 17L10 13L5 6L11 8L9 2L14 7L18 11ZM25 15h2v3h-2ZM33 15h2v3h-2ZM25 23h10v1H25ZM26 27h8v1H26Z',
  hawksbill: 'M14 22C8 18 3 19 1 16Q1 11 12 13L16 15Q16 6 7 1Q22 -1 26 11Q38 7 47 16L56 12Q61 11 58 17L53 22L59 25L53 27Q57 31 54 32L47 28Q38 34 27 30Q22 43 8 40Q15 35 17 27L14 25Q3 27 2 22Q2 19 14 22Z',
  manta:'M24 11Q20 6 25 3L28 8H32L35 3Q40 6 36 11Q51 12 60 7Q58 18 40 24L32 29Q31 38 29 42L29 29L20 24Q4 20 0 7Q8 11 24 11Z',
  'whale-shark':'M1 20Q1 13 12 13L23 13L33 6L34 13Q44 18 49 17Q54 15 59 8L56 20L59 29Q51 24 49 22L43 23L47 26L36 24Q26 26 23 25L31 33Q22 32 15 26Q1 26 1 20ZM9 17h2v2H9ZM16 19h2v2h-2ZM22 16h2v2h-2ZM28 19h2v2h-2ZM35 18h2v2h-2Z',
  butterflyfish:'M4 24L11 19Q18 3 29 5L36 1L32 8Q42 11 45 18Q52 15 56 15Q53 23 56 28L45 25Q42 32 34 34Q15 36 11 27L3 27ZM17 14L14 20L16 28L19 30L18 20L21 10ZM38 15a3 3 0 1 0 .01 0Z',
  anthias:'M1 21Q10 13 20 13Q21 10 30 8L37 15L44 19Q53 16 59 8Q53 20 59 33Q49 24 44 23L33 26L27 31L26 27L17 30L18 27Q3 26 1 21ZM9 20a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0Z',
  fusilier:'M1 20Q13 14 24 14L28 11L41 17L47 19L59 10L55 21L59 31L47 23Q26 30 10 25ZM12 18Q28 17 43 20Q28 14 12 18ZM7 20a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0Z',
  lanternfish:'M2 20Q9 11 20 14L30 12L28 16L39 18L42 16L44 19L47 20L58 13L56 21L58 29L47 23L36 25L33 29L28 26Q4 30 3 24L14 23ZM8 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0ZM17 24h2v2h-2ZM23 23h2v2h-2ZM29 22h2v2h-2ZM35 21h2v2h-2Z',
  'moon-jelly':'M9 22C7 -4 53 -4 51 22Q45 25 41 21C35 29 50 33 39 41Q43 36 39 31Q35 26 39 21Q36 24 33 22C27 29 40 34 31 41Q34 35 29 31Q27 26 31 22Q26 23 25 21Q21 26 24 31Q28 37 22 40Q24 36 21 31Q18 25 23 22Q20 23 17 21C10 28 23 32 14 36Q18 33 14 29Q12 25 15 21ZM19 14Q28 5 40 13Q31 2 19 14Z'
};
function specimenIcon(id, custom) {
  const image = svg('svg', {viewBox:'0 0 60 42', class:'creature', 'aria-hidden':'true'});
  image.append(svg('path', {d:custom || silhouettes[id] || silhouettes.fusilier, 'fill-rule':'evenodd'}));
  return image;
}

// Sample the same continuous heightfield used by swimming and collision.
// North is −Z. Both charts and all pins share this exact metre projection.
function bathymetry(heightAt) {
  // 200 intervals across the expanded sea. Only sample the disc; project
  // the outer corners of rim-crossing cells onto the last swimmable point.
  const nx = 200, nz = 200;
  const dx = chartWidth/nx, dz = chartHeight/nz, stride = nx + 1;
  const depths = new Float32Array(stride * (nz+1)).fill(NaN);
  const {x:cx, z:cz, radius} = DIVE_CIRCLE;
  const outer = radius + Math.hypot(dx,dz);
  let deepest = 0;
  for (let j = 0; j <= nz; ++j) {
    for (let i = 0; i <= nx; ++i) {
      const u = minX + i*dx - cx, v = minZ + j*dz - cz;
      const distance = Math.hypot(u,v);
      if (distance > outer) continue;
      const f = distance > radius ? radius/distance : 1;
      const depth = -heightAt(cx + u*f, cz + v*f);
      depths[i + j*stride] = depth;
      deepest = Math.max(deepest, depth);
    }
  }
  const map = svg('svg', {class:'chart-lines', 'aria-hidden':'true', viewBox:'0 0 '+chartWidth+' '+chartHeight});
  const tint = svg('g', {stroke:'none', fill:'#001327', 'fill-opacity':.26});
  const lines = svg('g', {fill:'none'});
  map.append(tint, lines);
  // True 100 m range rings and cardinal crosshairs, centred on the survey.
  const grid = svg('g', {opacity:.3, 'stroke-width':1.6, 'stroke-dasharray':'5 9'});
  for (let r = 100; r < radius; r += 100)
    grid.append(svg('circle', {cx:cx-minX, cy:cz-minZ, r}));
  grid.append(svg('path', {d:'M0 '+radius+'H'+chartWidth+'M'+radius+' 0V'+chartHeight}));
  lines.append(grid);

  // Marching squares. Every fourth isoline adds a depth wash; uninterrupted
  // runs share one rectangle so the local chart stays cheap to pan.
  const point = (x,z) => (x*dx).toFixed(1)+' '+(z*dz).toFixed(1);
  for (let level = 5; level <= deepest; level += 5) {
    const shade = level%20 === 0;
    let d = '', fill = '';
    for (let z = 0; z < nz; ++z) {
      let start = -1;
      for (let x = 0; x <= nx; ++x) {
        const i = x + z*stride;
        const a = depths[i], b = depths[i+1], c = depths[i+stride+1], e = depths[i+stride];
        if (x < nx && Math.min(a,b,c,e) >= level) {
          if (shade && start < 0) start = x;
          continue;
        }
        if (start >= 0) {
          fill += 'M'+point(start,z)+'H'+(x*dx)+'V'+((z+1)*dz)+'H'+(start*dx)+'Z';
          start = -1;
        }
        if (x === nx || !Number.isFinite(a+b+c+e) || Math.max(a,b,c,e) < level) continue;
        const corners = [[x,z,a], [x+1,z,b], [x+1,z+1,c], [x,z+1,e]];
        const cuts = [], polygon = [];
        for (let k = 0; k < 4; k++) {
          const [u,v,h] = corners[k], [r,s,t] = corners[(k+1)%4];
          if (shade && h >= level) polygon.push(point(u,v));
          if ((h >= level) === (t >= level)) continue;
          const f = (level-h)/(t-h);
          const hit = point(u+(r-u)*f, v+(s-v)*f);
          cuts.push(hit);
          if (shade) polygon.push(hit);
        }
        // Diagonal saddle: keep the tint and both branches on the same side.
        const highCenter = (a+b+c+e)/4 >= level;
        if (cuts.length === 4 && !highCenter && shade) {
          for (let k = 0; k < 4; k++) {
            if (corners[k][2] >= level) {
              fill += 'M'+cuts[(k+3)%4]+'L'+point(...corners[k])+'L'+cuts[k]+'Z';
            }
          }
        } else if (shade) fill += 'M'+polygon.join('L')+'Z';
        if (cuts.length === 4 && highCenter !== (a >= level)) cuts.unshift(cuts.pop());
        for (let k = 0; k < cuts.length; k += 2) d += 'M'+cuts[k]+'L'+cuts[k+1];
      }
    }
    if (fill) tint.append(svg('path', {d:fill}));
    if (d) lines.append(svg('path', {d, 'data-depth':level, opacity:level%10 ? .21 : .44, 'stroke-width':level%10 ? 1 : 1.5}));
  }
  return map;
}
const east = x => 100 * (x-minX)/chartWidth;
const south = z => 100 * (z-minZ)/chartHeight;
function place(node, x, z) {
  node.style.left = east(x).toFixed(3) + '%';
  node.style.top = south(z).toFixed(3) + '%';
}

// Separate tightly grouped labels so they remain legible and selectable even
// on a small phone. Their survey dots and the local chart never move.
const callout = {reef:[-21,103], wreck:[85,59], open:[-81,-70], trench:[-70,-24],
  smokers:[-26,-68], caverns:[59,65], ridge:[-91,44]};
// Keep just three paired choices visible, without moving the chart or its
// twelve destinations. Remember the chosen sector across map visits.
const sectors = {
  north:['northwest','north','northeast'],
  east:['eastnortheast','eastsoutheast','southeast'],
  west:['south','southwest','west']
};
function chooseSector(sector) {
  const routes = sectors[sector];
  for (const button of all('[data-sector]'))
    button.setAttribute('aria-pressed',String(button.dataset.sector === sector));
  for (const button of all('[data-trail], [data-boundary-echo]'))
    button.hidden = !routes.includes(button.dataset.trail || button.dataset.boundaryEcho);
  for (const track of all('#large-chart [data-track]'))
    track.classList.toggle('outside-sector',!routes.includes(track.dataset.track));
}
// Project actual feeding grounds, not a straight line to an echo. The hollow
// dot marks where a glide ends; the chevron points along the voluntary swim.
function wildlifeTrails(condition = 'clear') {
  const layer = svg('svg', {class:'chart-trails', 'aria-hidden':'true', viewBox:'0 0 '+chartWidth+' '+chartHeight});
  const stations = trailStations(condition);
  const project = (x,z) => (x-minX).toFixed(2)+' '+(z-minZ).toFixed(2);
  for (const {route,eye,dx,dz} of Object.values(TRAILHEADS)) {
    const points = stations.filter(p => p.route === route && !p.offshoot);
    const ink = svg('g', {'data-track':route});
    const d = 'M'+project(eye[0],eye[2]) + points.map(p => 'L'+project(p.x,p.z)).join('');
    const i = Math.floor(points.length/2), mid = points[i];
    const angle = i && points[i+1]
      ? Math.atan2(points[i+1].x-points[i-1].x, points[i-1].z-points[i+1].z)*180/Math.PI
      : Math.atan2(dx,-dz)*180/Math.PI;
    ink.append(
      svg('path', {d, 'data-trail-path':route}),
      svg('circle', {cx:eye[0]-minX, cy:eye[2]-minZ, r:10}),
      svg('path', {d:'M-12 8L0 -10L12 8L0 4Z', transform:'translate('+project(mid.x,mid.z)+') rotate('+angle+')'})
    );
    layer.append(ink);
  }
  return layer;
}
function compassRose() {
  const dial = svg('svg', {class:'chart-dial', 'aria-hidden':'true', viewBox:'0 0 360 360'});
  for (let angle=0; angle<360; angle+=5) {
    if (angle%90 === 0) continue;
    dial.append(svg('line', {x1:180, y1:2, x2:180, y2:angle%15 ? 5 : 9,
      'stroke-width':angle%15 ? .85 : 1.5, transform:'rotate('+angle+' 180 180)'}));
  }
  for (const [label,x,y] of [['N',180,13],['E',347,180],['S',180,347],['W',13,180]]) {
    const letter = svg('text', {x,y, 'text-anchor':'middle','dominant-baseline':'central'});
    letter.textContent = label;
    dial.append(letter);
  }
  return dial;
}
export function charts(sites, heightAt, condition = 'clear') {
  const small = byId('small-chart'), big = byId('large-chart'), list = byId('sites');
  const base = bathymetry(heightAt), trails = wildlifeTrails(condition);
  const local = element('span', '', 'local-chart');
  const scale = element('span','','chart-scale');
  scale.append(element('span','100 m'));
  const size = element('span',DIVE_CIRCLE.radius*2/1000+' km across','chart-size');
  scale.style.width = (10000/chartWidth)+'%';
  byId('chart-key').replaceChildren(scale,size);
  const localDiameter = 300;
  local.style.width = (100*chartWidth/localDiameter)+'%';
  local.style.height = (100*chartHeight/localDiameter)+'%';
  local.append(base.cloneNode(true), trails.cloneNode(true));
  small.replaceChildren(local);
  big.style.aspectRatio = chartWidth+' / '+chartHeight;
  const leads = svg('svg', {class:'chart-leads', 'aria-hidden':'true', viewBox:'0 0 '+chartWidth+' '+chartHeight});
  big.replaceChildren(base, trails, compassRose(), leads);
  list.replaceChildren();
  const nodes = [], pins = new Map();
  for (const [i, site] of sites.entries()) {
    const key = String(i+1);
    const row = element('button');
    row.dataset.site = site.id;
    if (key.length === 1) row.setAttribute('aria-keyshortcuts', key);
    const survey = element('span', site.depth + ' m · ' + site.species + ' species');
    survey.dataset.survey = site.id;
    row.append(element('b', pad(i+1)), document.createTextNode(site.name), survey);
    list.append(row);
    nodes.push(row);
    // The cargo hold is directly inside the wreck. Use one geographic pin
    // instead of placing two competing touch targets on top of one another.
    if (site.id === 'hold') {
      row.id = 'hold';
      row.title = 'Enter the wreck’s hold (5)';
    } else {
      const dot = element('span', '', 'marker');
      const pin = element('button', key, 'marker');
      pin.setAttribute('aria-label', site.name);
      pin.title = site.name+' · '+site.depth+' m · '+site.species+' species'+(key.length === 1?' ('+key+')':'');
      if (callout[site.id]) {
        const [dx,dz] = callout[site.id];
        // Percentage margins are relative to the width of this 1:1 chart.
        pin.style.marginLeft = 100*dx/chartWidth+'%';
        pin.style.marginTop = 100*dz/chartWidth+'%';
        const x = site.x-minX, y = site.z-minZ;
        leads.append(svg('line',{x1:x,y1:y,x2:x+dx,y2:y+dz}),svg('circle',{cx:x,cy:y,r:8}));
      }
      pins.set(site.id, pin);
      for (const item of [dot, pin]) {
        item.dataset.site = site.id;
        place(item, site.x, site.z);
        nodes.push(item);
      }
      local.append(dot);
      big.append(pin);
    }
    const pin = pins.get(site.id === 'hold' ? 'wreck' : site.id);
    const pair = (from,to) => {
      for (const name of ['mouseenter','focus']) from.addEventListener(name, () => to.classList.add('preview'));
      for (const name of ['mouseleave','blur']) from.addEventListener(name, () => to.classList.remove('preview'));
    };
    pair(row,pin);
    if (row.id !== 'hold') pair(pin,row);
  }
  const miniCursor = element('span', '', 'diver'), cursor = miniCursor.cloneNode();
  small.append(miniCursor); big.append(cursor);
  let lastSelected;
  let lastPoint = '', lastHeading = '';
  return function updateChart(pos, heading, selected) {
    const {x,z} = pos;
    const point = x.toFixed(1)+','+z.toFixed(1);
    if (lastPoint !== point) {
      // The north-up neighbourhood follows the diver, even along the rim.
      local.style.transform = 'translate3d('+(-east(x)).toFixed(3)+'%,'+(-south(z)).toFixed(3)+'%,0)';
      place(cursor, x, z);
      cursor.classList.toggle('near-pin', sites.some(s => {
        const [dx,dz] = callout[s.id] || [0,0];
        return s.id !== 'hold' && Math.hypot(s.x+dx-x,s.z+dz-z)<50;
      }));
      write(byId('chart-bed'), 'Bed '+Math.round(-heightAt(x,z))+' m');
      write(byId('coords'), Math.abs(Math.round(x))+' m '+(x<0?'W':'E')+' · '+Math.abs(Math.round(z))+' m '+(z<0?'N':'S'));
      lastPoint = point;
    }
    const bearing = heading.toFixed(1)+'deg';
    if (lastHeading !== bearing) {
      for (const item of [miniCursor, cursor]) item.style.setProperty('--course', bearing);
      lastHeading = bearing;
    }
    if (lastSelected !== selected) {
      for (const item of nodes) {
        const here = item.dataset.site === selected || (selected === 'hold' && item.matches('.marker[data-site=wreck]'));
        item.classList.toggle('here', here);
        if (here) item.setAttribute('aria-current', 'location');
        else item.removeAttribute('aria-current');
      }
      lastSelected = selected;
    }
  };
}

function instruments() {
  const tape = byId('ticks'), gauge = byId('depth-ticks');
  for (let angle = -90; angle <= 450; angle += 5) {
    const tick = element('i');
    tick.style.left = (angle * 3) + 'px';
    if (!(angle % 45)) {
      tick.classList.add('major');
      const label = headings[(angle/45 + 8)%8];
      tick.append(element('span', label));
      if (label === 'N') tick.classList.add('north');
    }
    tape.append(tick);
  }
  let ticks = 0;
  return function updateInstruments(heading, depth, location) {
    // Keep at least one full ruler below the deepest reading.
    while (ticks <= depth + 24) {
      const i = ticks++, tick = element('i');
      tick.style.top = (i * 6) + 'px';
      if (i%5 === 0) {
        tick.classList.add('major');
        if (i%10 === 0) tick.append(element('span', i));
      }
      gauge.append(tick);
    }
    write(byId('location'), location);
    write(byId('bearing'), pad(Math.round(heading)%360,3)+'°');
    write(byId('cardinal'), headings[Math.round(heading / 45)%8]);
    write(byId('depth-value'), depth.toFixed(1));
    tape.style.transform = 'translate3d(' + (-heading*3).toFixed(1) + 'px,0,0)';
    gauge.style.transform = 'translate3d(0,' + (-depth*6).toFixed(1) + 'px,0)';
  };
}

// Common names complement the field guide's species-specific labels.
const alsoKnownAs = {
  'blue-sea-star':'starfish',
  'basket-star':'brittle star',
  'spanish-dancer':'sea slug nudibranch',
  'long-spined-urchin':'sea urchin',
  'coiled-tubeworm':'tube worm tubeworm',
  'giant-clam':'bivalve shellfish',
  'commercial-scallop':'bivalve shellfish',
  'cockscomb-oyster':'bivalve shellfish',
  'pearl-oyster':'bivalve shellfish',
  'green-mussel':'bivalve shellfish'
};

function journal(sites) {
  let specimens = [], discovered = new Set();
  const rows = byId('entries'), search = byId('filter'), seafloor = byId('seafloor');
  const floorOnly = () => seafloor.getAttribute('aria-pressed') === 'true';
  function render() {
    const visible = specimens.filter(item => discovered.has(item.id));
    const count = visible.length, total = specimens.length;
    write(byId('counter'), count+'/'+total);
    write(byId('progress-label'), count+' of '+total+' recorded');
    byId('progress').max = Math.max(1, total);
    byId('progress').value = count;
    const expanded = new Set([...rows.querySelectorAll('details[open]')].map(row => row.dataset.id));
    rows.replaceChildren();
    const keywords = search.value.trim().toLowerCase().split(/\s+/);
    const benthic = floorOnly();
    for (const item of specimens) {
      if (benthic && !item.benthic) continue;
      const {id, name, scientific, region, description, habitatHint} = item;
      const site = sites.find(site => site.id === region);
      const found = discovered.has(id);
      const fields = [name, site?.name, region, scientific, habitatHint, alsoKnownAs[id],
        item.benthic ? 'seafloor seabed benthic' : ''].join(' ').toLowerCase();
      if (!keywords.every(word => fields.includes(word) ||
          (word.length > 3 && word.endsWith('s') && fields.includes(word.slice(0,-1))))) continue;
      const row = element('details', undefined, found ? 'logged' : '');
      row.dataset.id = id;
      row.open = expanded.has(id);
      const title = element('summary'), info = element('span');
      info.append(element('b',name), element('small',(site?.name || region) + (found?' · Recorded':' · Not scanned')));
      title.append(specimenIcon(id,item.icon),info);
      if (found) title.append(icon('check','status'));
      title.append(icon('down','chevron'));
      const copy = element('div',undefined,'entry-copy');
      if (found && scientific) copy.append(element('em',scientific));
      copy.append(element('p',found ? description : (habitatHint || 'Scan this species to unlock its field notes and follow camera.')));
      if (item.benthic && !found) {
        const guide = element('button','Approach','approach');
        guide.dataset.site = id;
        guide.setAttribute('aria-label','Approach '+name.toLowerCase());
        copy.append(guide);
      }
      if (found || site) {
        const visit = element('button',found?'Follow '+name.toLowerCase():'Visit '+site.name);
        visit.dataset.site = found ? id : site.id;
        copy.append(visit);
      }
      row.append(title,copy); rows.append(row);
    }
    if (!rows.children.length) rows.append(element('p',benthic
      ? 'No seafloor matches. Turn off Seafloor to search all wildlife.'
      : 'No matches. Try a different name or dive site.'));
  }
  seafloor.addEventListener('click', () => {
    seafloor.setAttribute('aria-pressed',String(!floorOnly()));
    seafloor.title = floorOnly() ? 'Show all wildlife' : 'Show only seafloor wildlife';
    render(); rows.scrollTop = 0;
  });
  search.addEventListener('input', render);
  return {
    setSpecimens(items) {
      specimens = Array.from(items).sort((a,b) => siteIds.indexOf(a.region) - siteIds.indexOf(b.region));
      write(byId('intro'),'Find '+specimens.length+' species across '+sites.length+' dive sites.');
      render();
    },
    setDiscovered(items) {
      discovered = new Set(Array.from(items, item => typeof item === 'string' ? item : item.id));
      const recorded = new Map();
      for (const item of specimens) if (discovered.has(item.id))
        recorded.set(item.region, (recorded.get(item.region)||0) + 1);
      for (const site of sites) {
        const count = recorded.get(site.id) || 0;
        const label = byId('sites').querySelector('[data-survey="'+site.id+'"]');
        if (!label) continue;
        label.title = count + ' of ' + site.species + ' home species logged';
        write(label, site.depth + ' m · ' + count + '/' + site.species + ' logged');
      }
      render();
    },
    open() { search.value = ''; render(); rows.scrollTop = 0; }
  };
}

// Ink studies belong to the assignment brief, never the species list. A
// successful shot replaces its study with the diver's actual camera image.
const studies = {
  'crown-hydra':'M1 18Q2 11 9 14L11 12Q11 16 14 20Q17 26 22 26C14 18 22 13 12 11L10 9Q12 4 18 6L20 3L21 8C25 12 19 20 28 23C31 16 24 14 26 7L25 2L28 4Q31 0 34 4L37 2L35 8C36 14 30 16 33 23C41 20 36 11 40 9L41 5L43 7Q49 4 51 10L49 11C39 12 46 19 39 26Q45 25 47 19L49 12L51 15Q57 13 59 19L56 20Q53 18 51 23Q49 28 43 31L51 36L39 35L42 40L32 37L26 41L22 36L10 39L17 32Q12 29 10 23Q8 18 5 19ZM28 8l2 1v2l-2-1ZM34 8l-2 1v2l2-1Z',
  riftback:'M1 22Q2 15 10 15L14 12L15 14L21 10L21 13L28 7L28 13L34 9L34 14L39 12L38 15L43 14L42 16Q48 20 52 17L59 9L57 21L60 29L51 24Q39 22 30 26L38 34Q28 34 19 28Q6 30 2 25L11 24ZM8 19a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M15 17Q18 19 16 24ZM18 17Q21 19 19 24Z',
  'vault-ray':'M0 9Q8 16 22 14L26 10L26 5L30 11L35 5L34 11L39 13Q52 11 60 3Q56 19 39 24L35 28Q35 33 25 42L31 28L26 26Q9 29 0 9ZM13 19Q17 21 25 19Q19 23 13 19ZM48 14Q44 18 37 18Q42 21 48 14ZM27 15l2 1v2l-2-1ZM35 14l-2 1v2l2-1Z'
};
function missionCard({id,subject,title,description,hint,route,approach,best}, specimens) {
  const card = element('article');
  card.dataset.mission = id;
  card.dataset.missionKind = approach ? 'seafloor' : 'giants';
  const shot = element('div',undefined,'mission-shot');
  shot.append(specimenIcon(id, approach ? specimens.get(approach)?.icon : studies[id]));
  const meta = element('div',undefined,'mission-meta');
  meta.append(element('span',subject));
  if (best) {
    const score = element('span','Best '+best.score+'/100','best-score');
    score.prepend(icon('check','status'));
    meta.append(score);
    // A saved entry cannot request a remote URL or inject markup.
    const unavailable = () => shot.replaceChildren(element('span','Photo preview unavailable'));
    if (typeof best.thumbnail === 'string' && /^data:image\/jpeg;base64,/i.test(best.thumbnail)) {
      const photo = element('img');
      photo.alt = 'Best photograph of '+subject;
      photo.addEventListener('error', unavailable, {once:true});
      photo.src = best.thumbnail;
      shot.replaceChildren(photo);
    } else unavailable();
  }
  const brief = element('div',undefined,'mission-brief');
  brief.append(meta, element('h4',title), element('p',description), element('p',hint,'technique'));
  // Reuse the real map label and arrival, without duplicating its route hooks.
  const echo = [...all('#boundary-echoes [data-boundary-echo]')].find(b => b.dataset.boundaryEcho === route);
  if (approach) {
    const go = element('button','Approach');
    go.type = 'button';
    go.dataset.approach = approach;
    go.setAttribute('aria-label','Approach '+subject.toLowerCase());
    go.prepend(icon('scan','signal'));
    go.append(element('small','Close-up'));
    brief.append(go);
  } else if (echo) {
    const go = element('button',echo.lastChild.textContent.trim());
    go.type = 'button';
    go.dataset.missionRoute = route;
    go.title = echo.title;
    go.prepend(icon('echo','signal'));
    go.append(element('small',echo.querySelector('span').firstChild.textContent));
    brief.append(go);
  }
  card.append(shot, brief);
  return card;
}
function filterMissions(kind) {
  for (const option of all('#mission-filter [data-kind]'))
    option.setAttribute('aria-pressed',String(option.dataset.kind === kind));
  const rows = [...all('#missions [data-mission-kind]')];
  for (const article of rows)
    article.hidden = kind !== 'all' && kind !== article.dataset.missionKind;
  const visible = rows.filter(r => !r.hidden);
  const completed = group => group.filter(r => r.querySelector('.best-score')).length;
  const group = kind === 'all' ? '' : ' · '+(kind === 'giants' ? 'Giants' : 'Seafloor')+' '+completed(visible)+'/'+visible.length;
  write(byId('missionCount'),completed(rows)+' of '+rows.length+' complete'+group);
}
function setExpedition({missions,survey,persistent}, specimens) {
  const rows = byId('missions');
  const focus = document.activeElement?.dataset;
  const active = focus?.missionRoute || focus?.approach;
  byId('albumStorage').hidden = persistent !== false;
  rows.replaceChildren(...missions.map(m => missionCard(m, specimens)));
  filterMissions(document.querySelector('#mission-filter [aria-pressed=true]').dataset.kind);
  if (active) [...rows.querySelectorAll('button')].find(b => (b.dataset.missionRoute || b.dataset.approach) === active)?.focus({preventScroll:true});
  write(byId('surveyTitle'), survey ? survey.title : 'Missing survey log');
  write(byId('recordState'), survey ? 'Recovered' : '');
  write(byId('surveyText'), survey ? survey.text : 'At Amber Current’s third squid shoal, follow the blue lanternfish east.');
}

// Use the world's descriptors for both the pre-dive briefing and the chart.
// Only replace the trail layer on a change. The surveyed floor and the diver
// stay put; focus and the player's chosen sector survive the update.
const weatherIcon = id => id === 'clear' ? 'forecast' : id;
function forecastOptions() {
  const options = Object.values(DIVE_CONDITIONS).map(({id,name,forecast,clue}) => {
    const button = element('button');
    button.type = 'button';
    button.dataset.condition = id;
    const copy = element('span',undefined,'forecast-copy');
    const label = element('span',undefined,'forecast-label');
    const title = element('strong',name), outlook = element('span',forecast), tip = element('span',clue,'forecast-clue');
    title.id = 'weather-'+id;
    outlook.id = 'outlook-'+id;
    tip.id = 'tip-'+id;
    button.setAttribute('aria-labelledby',title.id);
    button.setAttribute('aria-describedby',outlook.id+' '+tip.id);
    label.append(title, element('small','Active'));
    copy.append(label, outlook, tip);
    button.append(icon(weatherIcon(id),'forecast-icon'),copy);
    return button;
  });
  byId('forecast-options').replaceChildren(...options);
}
function showForecast(id) {
  const active = getDiveCondition(id);
  for (const label of all('[data-weather]')) write(label, active.name);
  for (const clue of all('[data-clue]')) write(clue, active.clue);
  for (const glyph of all('[data-weather-icon]')) glyph.setAttribute('href','#i-'+weatherIcon(active.id));
  for (const button of all('#forecast-options [data-condition]')) {
    const selected = button.dataset.condition === active.id;
    button.setAttribute('aria-pressed',String(selected));
    button.querySelector('small').hidden = !selected;
  }
  byId('forecast-quick').setAttribute('aria-label','Dive forecast: '+active.name);
}
function fieldNotes({entries,persistent}) {
  for (const count of all('[data-note-count]')) {
    count.hidden = !entries.length;
    write(count, String(entries.length));
  }
  byId('notebookStorage').hidden = persistent !== false;
  const notes = byId('notes');
  if (!entries.length) {
    const start = element('div',undefined,'empty-notes');
    start.append(icon('book',''),element('h3','Your first observation'),
      element('p','Try a seafloor assignment in Expeditions. Watch the animal closely, then take its picture as it moves.'));
    notes.replaceChildren(start);
    return;
  }
  notes.replaceChildren(...entries.map(({id,name,notes,comparison}) => {
    const article = element('article');
    article.dataset.note = id;
    const heading = element('h3',name);
    const count = element('small',notes.length === 1 ? '1 condition' : notes.length+' conditions');
    heading.append(count);
    const observations = element('dl');
    for (const {condition,note} of notes) {
      const weather = getDiveCondition(condition);
      const key = element('dt', weather.name);
      key.prepend(icon(weatherIcon(weather.id),''));
      observations.append(key,element('dd',note));
    }
    article.append(heading, observations);
    if (comparison) {
      const finding = element('p',comparison,'comparison');
      finding.prepend(element('strong','Pattern · '));
      article.append(finding);
    }
    return article;
  }));
}

export function bindUI(callbacks) {
  const panel = byId('panel'), overlay = byId('overlay');
  const tools = byId('photo-tools'), hint = byId('hint'), notice = byId('notice');
  const sites = [], updateGauges = instruments(), log = journal(sites);
  let updateChart, condition = 'clear';
  const specimensById = new Map();
  forecastOptions();
  showForecast(condition);
  function setNotebook(snapshot) {
    const next = getDiveCondition(snapshot.condition).id;
    if (next !== condition) {
      condition = next;
      showForecast(condition);
      if (updateChart) {
        const trails = wildlifeTrails(condition);
        document.querySelector('#small-chart .chart-trails').replaceWith(trails.cloneNode(true));
        document.querySelector('#large-chart .chart-trails').replaceWith(trails);
        chooseSector(document.querySelector('[data-sector][aria-pressed=true]').dataset.sector);
      }
    }
    fieldNotes(snapshot);
  }
  function configure({landmarks, heightAt, specimens = []}) {
    // A renderer retry may supply a fresh world. Replace, never append, its chart.
    sites.length = 0;
    for (const id of siteIds) {
      const {name, eye, focus} = landmarks[id];
      sites.push({id, name, x:focus[0], z:focus[2], depth:Math.round(-eye[1]*10)/10, species:specimens.filter(record => record.region === id).length});
    }
    specimensById.clear();
    for (const record of specimens) specimensById.set(record.id,record);
    updateChart = charts(sites, heightAt, condition);
    chooseSector(document.querySelector('[data-sector][aria-pressed=true]').dataset.sector);
  }
  let started = false, ready = false, clean = false, broken = false;
  let sound = false, soundPending = false, touring = false, tracking = null;
  let flashlight = false, watching = false, wideLens = false;
  const watchButton = byId('watch'), echoButton = byId('echo'), surveyButton = byId('surveyLog');
  for (const button of all('[data-trail]')) {
    const head = TRAILHEADS[button.dataset.trail];
    button.title = head.greeting+' · '+Math.round(head.length)+' m swim';
  }
  watchButton.prepend(specimenIcon('hawksbill'));
  let noticeTimer, hintTimer, fadeTimer, initialState;
  byId('pointer-help').hidden = !byId('world').requestPointerLock;
  byId('full').hidden = !document.fullscreenEnabled || !document.documentElement.requestFullscreen;

  function notify(message) {
    if (started) dismiss();
    clearTimeout(noticeTimer);
    write(notice, String(message));
    notice.classList.add('show');
    noticeTimer = setTimeout(() => notice.classList.remove('show'), 3400);
  }
  function dismiss() {
    clearTimeout(hintTimer);
    hint.hidden = true;
  }
  function wakeTools() {
    if (!clean) return;
    clearTimeout(fadeTimer);
    tools.classList.add('awake');
    fadeTimer = setTimeout(() => tools.classList.remove('awake'), 2200);
  }
  function setCleanMode(enabled) {
    clean = enabled;
    dismiss();
    overlay.hidden = clean;
    tools.hidden = !clean;
    wakeTools();
    if (started) byId('world').focus({preventScroll:true});
  }
  function openPanel(view) {
    if (broken || (panel.open && panel.dataset.view === view)) return;
    dismiss();
    if (started && !panel.open) callbacks.onPause(true);
    panel.dataset.view = view;
    for (const key of Object.keys(panels)) byId(key+'-panel').hidden = key !== view;
    write(byId('panel-title'), panels[view]);
    if (view === 'journal') log.open();
    if (panel.open) panel.querySelector('[data-action=close]').focus({preventScroll:true});
    else panel.showModal();
    byId(view+'-panel').scrollTop = 0;
  }
  function openExpedition({survey=false}={}) {
    if (!started || broken) return;
    openPanel('expeditions');
    if (!survey) return;
    const body = byId('expeditions-panel'), record = byId('surveyRecord');
    record.focus({preventScroll:true});
    body.scrollTop += record.getBoundingClientRect().top - body.getBoundingClientRect().top - 6;
  }
  function showLens(enabled) {
    wideLens = enabled;
    const lens = byId('wideLens');
    lens.setAttribute('aria-pressed',String(enabled));
    write(lens.querySelector('span'), enabled ? 'On' : 'Off');
  }
  function closePanel() {
    if (!panel.open) return;
    panel.close();
    if (started && !broken) callbacks.onPause(false);
  }
  function changeQuality(quality) {
    if (!Object.hasOwn(qualityCopy,quality)) return;
    write(byId('graphics-note'),qualityCopy[quality]);
    for (const button of all('.segment button')) {
      const pressed = String(button.dataset.action === quality);
      if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    }
  }
  async function toggleSound() {
    if (soundPending || !ready) return;
    soundPending = true;
    const requested = !sound;
    try {
      sound = Boolean(await callbacks.onSound(requested));
    } catch (error) {
      console.warn('Could not switch sound:', error);
      sound = false;
    } finally { soundPending = false; }
    for (const button of all('[data-action=sound]')) button.setAttribute('aria-pressed', String(sound));
    byId('sound').querySelector('use').setAttribute('href',sound?'#i-sound':'#i-muted');
    byId('sound').title = sound ? 'Mute sound' : 'Turn on sound';
    write(byId('audio-mode'), sound ? 'On' : requested ? 'Unavailable' : 'Off');
    if (requested && !sound && !panel.open) notify('Sound isn’t available in this browser.');
  }
  async function toggleFull() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      closePanel();
      notify('Full screen isn’t available in this view.');
    }
  }
  document.addEventListener('fullscreenchange', () => {
    const full = Boolean(document.fullscreenElement);
    byId('full').querySelector('use').setAttribute('href', full?'#i-exit':'#i-enter');
    write(byId('full').querySelector('span'), full?'Exit full screen':'Full screen');
  });
  function start(guided) {
    if (started || !ready) return;
    started = true;
    byId('world').tabIndex = 0;
    document.body.classList.add('diving');
    byId('fix').hidden = true;
    if (initialState) { update(initialState); initialState = null; }
    callbacks.onStart();
    byId('world').focus({preventScroll:true});
    if (guided) callbacks.onTour(true);
    else {
      hint.hidden = false;
      hintTimer = setTimeout(dismiss, 9000);
    }
  }
  function moveTo(id) {
    if (!started) return;
    closePanel(); dismiss(); callbacks.onWaypoint(id);
  }
  function activate(action) {
    if (action === 'retry') return window.location.reload();
    if (broken) return;
    if (action === 'close') return closePanel();
    if (action === 'forecast' || action === 'notebook') {
      if (ready) openPanel(action);
      return;
    }
    if (action === 'expeditions') {
      if (!panel.open || ['help','forecast','notebook'].includes(panel.dataset.view)) openExpedition();
      return;
    }
    if (action === 'wideLens') {
      if (!started || (panel.open && panel.dataset.view !== 'expeditions')) return;
      const enabled = !wideLens;
      callbacks.onWideLens(enabled);
      showLens(enabled);
      if (!panel.open && !clean) notify(enabled ? 'Wide lens on' : 'Wide lens off');
      return;
    }
    if (!started && (action === 'map' || action === 'journal')) return;
    if (panel.open && !['sound','full','reset','lite','high','ultra'].includes(action)) return;
    if (Object.hasOwn(panels,action)) return openPanel(action);
    switch (action) {
      case 'start': return start(false);
      case 'guided': return start(true);
      case 'sound': return toggleSound();
      case 'full': return toggleFull();
      case 'lite':
      case 'high':
      case 'ultra':
        if (ready) { callbacks.onQuality(action); changeQuality(action); lastQuality = action; }
        return;
    }
    if (!started) return;
    dismiss();
    switch (action) {
      case 'scan': return callbacks.onScan();
      case 'flashlight': if (!panel.open) callbacks.onFlashlight(); return;
      case 'photo': return callbacks.onPhoto();
      case 'survey': if (!clean && !surveyButton.hidden) callbacks.onSurveyLog(); return;
      case 'echo': if (!clean && !echoButton.hidden) callbacks.onEcho(); return;
      case 'watch': return watching ? callbacks.onReturn() : callbacks.onWatch();
      case 'tour': return callbacks.onTour(!touring);
      case 'stop':
        if (watching) return callbacks.onReturn();
        return touring ? callbacks.onTour(false) : moveTo(null);
      case 'hide': return setCleanMode(!clean);
      case 'reset': closePanel(); return callbacks.onReset();
    }
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled || button.hasAttribute('data-swim')) return;
    if (button.dataset.condition && ready && panel.open && panel.dataset.view === 'forecast') {
      const id = button.dataset.condition;
      if (id !== 'surprise' && !Object.hasOwn(DIVE_CONDITIONS,id)) return;
      closePanel();
      if (id !== condition) callbacks.onCondition(id);
      byId(started ? 'world' : 'start').focus({preventScroll:true});
      return;
    }
    if (button.dataset.kind && panel.open && panel.dataset.view === 'expeditions') {
      filterMissions(button.dataset.kind);
      return;
    }
    if (button.dataset.approach && started && panel.open && panel.dataset.view === 'expeditions') {
      moveTo(button.dataset.approach);
      byId('world').focus({preventScroll:true});
      return;
    }
    if (button.dataset.sector && panel.open && panel.dataset.view === 'map') {
      chooseSector(button.dataset.sector);
      return;
    }
    if (button.dataset.site) moveTo(button.dataset.site);
    else if (button.dataset.trail && started && panel.open && panel.dataset.view === 'map') {
      closePanel(); dismiss(); callbacks.onTrail(button.dataset.trail);
      // Keyboard divers should be able to swim immediately, including Space.
      byId('world').focus({preventScroll:true});
      return;
    }
    else if (started && panel.open &&
             ((button.dataset.boundaryEcho && panel.dataset.view === 'map') ||
              (button.dataset.missionRoute && panel.dataset.view === 'expeditions'))) {
      // Echoes are bearings, not numbered dive sites or journal species.
      closePanel(); dismiss(); callbacks.onBoundaryEcho(button.dataset.boundaryEcho || button.dataset.missionRoute);
      byId('world').focus({preventScroll:true});
      return;
    }
    else if (button.dataset.action) activate(button.dataset.action);
    if (started && event.detail > 0 && !panel.open && !broken) byId('world').focus({preventScroll:true});
  });
  panel.addEventListener('cancel', event => { event.preventDefault(); closePanel(); });
  panel.addEventListener('click', event => {
    if (event.target !== panel) return;
    const r = panel.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closePanel();
  });
  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.repeat || event.isComposing || event.metaKey || event.altKey || event.ctrlKey || broken) return;
    const key = event.key;
    const typing = event.target.closest?.('input,textarea,select,[contenteditable]');
    if (started && !typing && (!panel.open || panel.dataset.view === 'map') && /^[1-9]$/.test(key)) {
      const id = siteIds[Number(key)-1];
      if (id) { event.preventDefault(); moveTo(id); }
      return;
    }
    if (panel.open) {
      const view = panel.dataset.view, action = shortcuts[key.toLowerCase()];
      if (key === esc || (view === 'map' && action === 'map') || (view === 'forecast' && action === 'forecast') ||
          (view === 'expeditions' && action === 'expeditions')) {
        event.preventDefault(); closePanel();
      } else if (!typing && (action === 'forecast' ||
                            (['help','forecast','notebook'].includes(view) && action === 'expeditions') ||
                            (view === 'expeditions' && action === 'wideLens'))) {
        event.preventDefault(); activate(action);
      }
      return;
    }
    if (typing) return;
    if (key === esc) {
      if (document.pointerLockElement) return;
      if (clean) setCleanMode(false);
      else if (touring || tracking || watching) activate('stop');
      else dismiss();
      return;
    }
    if (!started && key === 'Enter' && !event.target.closest?.('button')) {
      event.preventDefault(); start(false); return;
    }
    let action = shortcuts[key.toLowerCase()];
    if (action === 'echo') {
      if (clean || (echoButton.hidden && surveyButton.hidden)) return;
      if (!surveyButton.hidden) action = 'survey';
    }
    if (action && (started || action === 'help' || action === 'forecast')) {
      event.preventDefault();
      activate(action);
    }
  });
  window.addEventListener('pointermove',wakeTools,{passive:true});
  window.addEventListener('pointerdown',wakeTools,{passive:true});
  let lastQuality = '';
  function update(state) {
    const {position, depth, location, target, waypoint, quality} = state;
    if (quality && quality !== lastQuality) { changeQuality(quality); lastQuality = quality; }
    if (broken) return;
    if (!started) {
      initialState = state;
      if (location && Number.isFinite(depth)) {
        write(byId('fix-place'),location);
        write(byId('fix-depth'),depth.toFixed(1)+' m');
        byId('fix').hidden = false;
      }
      return;
    }
    const heading = (state.heading%360 + 360)%360;
    updateGauges(heading, depth, location);
    updateChart(position, heading, waypoint);
    const survey = Boolean(state.surveyAvailable && !state.tracking && !state.tour && !state.watch);
    const echo = !survey && Boolean(state.echoAvailable);
    if (surveyButton.hidden === survey) {
      surveyButton.hidden = !survey;
      if (survey) dismiss();
    }
    if (echoButton.hidden === echo) echoButton.hidden = !echo;
    if (typeof state.wideLens === 'boolean' && state.wideLens !== wideLens) showLens(state.wideLens);
    if (flashlight !== Boolean(state.flashlight)) {
      flashlight = Boolean(state.flashlight);
      const button = byId('flashlight');
      button.setAttribute('aria-pressed', String(flashlight));
      button.title = flashlight ? 'Turn off flashlight (B)' : 'Turn on flashlight (B)';
    }
    const follow = state.tracking || null, tour = Boolean(state.tour), watch = Boolean(state.watch);
    if (tour !== touring || follow !== tracking || watch !== watching) {
      touring = tour; tracking = follow; watching = watch;
      watchButton.setAttribute('aria-pressed', String(watch));
      watchButton.title = watch ? 'Return to free swim (V)' : 'Watch turtle (V)';
      byId('tour').setAttribute('aria-pressed',String(tour));
      byId('tour').querySelector('use').setAttribute('href',tour?'#i-pause':'#i-play');
      write(byId('tour').querySelector('span'),tour?'Stop':'Tour');
      byId('following').hidden = !tour && !follow && !watch;
      write(byId('following').querySelector('span'), watch ? 'Watching hawksbill turtle' :
        tour ? 'Guided tour' : follow ? 'Following '+follow : '');
      // Leave the animal unobstructed while the camera handles framing.
      byId('reticle').hidden = watch;
    }
    byId('target').hidden = !target || watching;
    byId('reticle').classList.toggle('on',Boolean(target));
    if (target) {
      write(byId('target-name'), target.name);
      write(byId('target-distance'), target.distance.toFixed(1)+' m');
    }
  }
  function lockLoading(loading) {
    for (const button of all('[data-action=sound],.segment button,#guided,#start,[data-action=forecast]')) button.disabled = loading;
  }
  lockLoading(true);
  return {
    update, notify, configure, setNotebook, openExpedition,
    setExpedition: snapshot => setExpedition(snapshot, specimensById),
    setSpecimens:log.setSpecimens, setDiscovered:log.setDiscovered,
    setReady() {
      if (broken) return;
      ready = true;
      byId('pointer-help').hidden = !byId('world').requestPointerLock;
      lockLoading(false);
      byId('welcome').setAttribute('aria-busy','false');
      write(byId('start-label'),'Start dive');
    },
    setError(message) {
      broken = true; ready = false; started = false;
      closePanel(); setCleanMode(false);
      document.body.classList.remove('diving');
      document.body.classList.add('load-error');
      byId('fix').hidden = true;
      document.querySelector('.tools').hidden = true;
      byId('welcome').setAttribute('aria-busy','false');
      byId('intro').setAttribute('role','alert');
      write(byId('intro'),message);
      write(byId('start-label'),'Try again');
      byId('start').disabled = false;
      byId('start').dataset.action = 'retry';
    },
    get paused() { return panel.open; },
    get started() { return started; }
  };
}
