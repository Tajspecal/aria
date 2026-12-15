import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { geoEquirectangular, geoPath, geoContains, geoBounds, geoArea, geoGraticule10 } from 'd3-geo';
import { feature, mesh as topologyMesh } from 'topojson-client';

import { LANGS, COUNTRY_LANG, TJ_LANG, UNIT_LANG, SPOTS, AREAS } from './langs.js';

const root = document.getElementById('globe-app');
const $ = s => root.querySelector(s);
const localizationData = document.getElementById('globe-localization');
const localization = localizationData
  ? JSON.parse(localizationData.textContent)
  : { ui_language: 'ru', flag_label: 'Флаг', country_names: {}, language_names: {}, language_group_names: {} };
const RAD = Math.PI / 180;
// на телефонах рисуем легче: меньше пикселей и меньше картинки карты
const PHONE = matchMedia('(pointer: coarse)').matches;
const MAX_DPR = PHONE ? 1.5 : 2;
const MAX_TEX = PHONE ? 2048 : 4096;
const MAX_DETAIL_TEX = PHONE ? 1536 : 3072;
const DETAIL_IDLE_MS = 220;
const COLORS = ['#3f8f6b', '#b08a3e', '#a4584f', '#5a78a8', '#7d6aa0', '#4e8f93', '#8a9150'];

async function load() {
  // В одиночном файле данные встроены, на сайте загружаются из static
  const data = window.GLOBE_DATA || await (await fetch(root.dataset.json)).json();
  const atlas = new Image();
  atlas.src = window.GLOBE_FLAGS || root.dataset.flags;
  await atlas.decode();
  return { data, atlas };
}

const vec = (lat, lon, r = 1) => {
  const p = (lon + 180) * RAD, t = (90 - lat) * RAD;
  return new THREE.Vector3(-r * Math.cos(p) * Math.sin(t), r * Math.cos(t), r * Math.sin(p) * Math.sin(t));
};

load().then(async ({ data, atlas }) => {
  const modelPromise = new GLTFLoader().loadAsync(root.dataset.model || 'models/earth.glb');
  const { countries, atlas: A } = data;
  const features = feature(data.topo, data.topo.objects.countries).features;
  // В подробных границах есть микроостровки, схлопнутые в линию: d3 считает такой контур
  // «всей Землёй» и заливает весь шар. Убираем их.
  for (const f of features) {
    if (f.geometry.type !== 'MultiPolygon') continue;
    f.geometry.coordinates = f.geometry.coordinates.filter(p => geoArea({ type: 'Polygon', coordinates: p }) < 2 * Math.PI);
  }
  const byShape = new Map(countries.filter(c => c.shape).map(c => [c.shape, c]));
  for (const f of features) {
    f.country = byShape.get(f.id) || (!f.id && byShape.get(f.properties.name));
    // У Австралии общий код с мелкими островами: берём только сам материк
    if (f.id === '036' && f.properties.name !== 'Australia') f.country = null;
    if (f.country) (f.country.features ||= []).push(f);
  }
  const countryShapes = features.filter(f => f.country).map(f => {
    const [[west, south], [east, north]] = geoBounds(f);
    const width = east >= west ? east - west : east - west + 360;
    return { feature: f, box: { south, north, center: west + width / 2, half: width / 2 } };
  });
  const tj = data.tj;
  const districts = tj.districts.map(d => {
    const f = { type: 'Feature', geometry: d.geometry };
    const [[w, south], [e, north]] = geoBounds(f);
    return { ...d, feature: f, box: { south, north, center: (w + e) / 2, half: (e - w) / 2 } };
  });
  const tajikistan = countries.find(c => c.code === 'tj');
  const TJ_COLORS = ['#9cc069', '#e3cf6a', '#dc9aa6', '#a99bc9', '#e0ab74', '#86bfae'];
  // Области крупных стран
  const solid = p => geoArea({ type: 'Polygon', coordinates: p }) < 2 * Math.PI;
  const byCode = new Map(countries.map(c => [c.code, c]));
  const regions = feature(data.adm.topo, data.adm.topo.objects.adm).features.map((f, i) => {
    const g = f.geometry;
    if (g.type === 'MultiPolygon') g.coordinates = g.coordinates.filter(solid);
    const [[w, south], [e, north]] = geoBounds(f);
    const width = e >= w ? e - w : e - w + 360;
    return { ...data.adm.units[i], feature: f, size: geoArea(f), box: { south, north, center: w + width / 2, half: width / 2 } };
  });
  const withRegions = new Set(regions.map(r => r.cc));
  const ordered = [...countries].sort((a, b) => (b.main - a.main) || (b.area - a.area));

  let selected = null, district = null, region = null, showDistricts = false, showRegions = false, showAdmin = true, showLangs = true, spot = null, dirty = true, stale = 0;

  // ---------- текстура Земли ----------
  const tex = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas: $('#globe-3d'), antialias: !PHONE, alpha: true });
  tex.width = Math.min(MAX_TEX, renderer.capabilities.maxTextureSize);
  tex.height = tex.width / 2;
  const g = tex.getContext('2d');
  const proj = geoEquirectangular().translate([tex.width / 2, tex.height / 2]).scale(tex.width / (2 * Math.PI)).precision(0.1);
  const path = geoPath(proj, g);
  const texture = new THREE.CanvasTexture(tex);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  features.forEach((f, i) => {
    f.color = COLORS[i % COLORS.length];
    const [[w, south], [e, north]] = geoBounds(f);
    const width = e >= w ? e - w : e - w + 360;
    f.box = { south, north, center: w + width / 2, half: width / 2 };
  });

  // Космодром Байконур в наборе выделен отдельным контуром: красим как Казахстан
  const baikonur = features.find(f => f.properties.name === 'Baikonur');
  const kazakhstan = features.find(f => f.country?.code === 'kz');
  if (baikonur && kazakhstan) baikonur.color = kazakhstan.color;

  // Одна и та же отрисовка для всей Земли и для увеличенного участка
  function drawMap(ctx, draw, list, line) {
    const { width, height } = ctx.canvas;
    ctx.fillStyle = '#10345c';
    ctx.fillRect(0, 0, width, height);
    ctx.lineJoin = 'round';
    ctx.beginPath(); draw(geoGraticule10()); ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = line; ctx.stroke();
    for (const f of list) paintFeature(ctx, draw, f, line);
  }
  function paintFeature(ctx, draw, f, line) {
    ctx.beginPath(); draw(f);
    ctx.fillStyle = f.country && f.country === selected ? '#ffd166' : f.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = line; ctx.stroke();
  }
  // ---------- языки ----------
  const countryLang = c => COUNTRY_LANG[c?.code];
  const countryName = country => localization.country_names[country.code]
    || country.name[localization.ui_language]
    || country.name.ru;
  const languageName = key => {
    const name = LANGS[key]?.[0];
    return localization.language_names[name]
      || (localization.ui_language === 'ru' ? name : '');
  };
  const languageGroupName = key => {
    const group = LANGS[key]?.[2];
    if (!group) return '';
    return localization.language_group_names[group]
      || (localization.ui_language === 'ru' ? group : '');
  };
  const countryLanguagePoints = ordered.filter(c => c.main).map(c => ({
    country: c, key: countryLang(c), point: vec(c.lat, c.lon)
  }));
  const unitLang = r => UNIT_LANG[r.cc]?.[r.en] || countryLang(byCode.get(r.cc));
  const districtLang = d => TJ_LANG[d.key] || 'tjS';
  const langColor = key => LANGS[key]?.[1] || '#5d6470';
  const districtEdges = new Map();
  const pointKey = point => `${point[0].toFixed(6)},${point[1].toFixed(6)}`;
  for (const district of districts) {
    const polygons = district.feature.geometry.type === 'Polygon'
      ? [district.feature.geometry.coordinates]
      : district.feature.geometry.coordinates;
    for (const polygon of polygons) for (const ring of polygon) {
      for (let i = 1; i < ring.length; i++) {
        const a = ring[i - 1], b = ring[i];
        const aKey = pointKey(a), bKey = pointKey(b);
        if (aKey === bKey) continue;
        const key = aKey < bKey ? `${aKey}|${bKey}` : `${bKey}|${aKey}`;
        let edge = districtEdges.get(key);
        if (!edge) {
          edge = { coordinates: [a.slice(0, 2), b.slice(0, 2)], languages: new Set() };
          districtEdges.set(key, edge);
        }
        edge.languages.add(districtLang(district));
      }
    }
  }
  const districtLanguageBoundaries = {
    type: 'Feature',
    geometry: {
      type: 'MultiLineString',
      coordinates: [...districtEdges.values()]
        .filter(edge => edge.languages.size > 1)
        .map(edge => edge.coordinates)
    }
  };
  const areas = AREAS.map(([key, lat, lon, a, b, turn]) => {
    const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD);
    // контур по часовой стрелке: иначе d3 закрасит всё, кроме овала
    const ring = Array.from({ length: 33 }, (_, i) => {
      const t = -(i % 32) / 32 * 2 * Math.PI, x = a * Math.cos(t), y = b * Math.sin(t);
      return [lon + x * c - y * s, lat + x * s + y * c];
    });
    return { key, label: [lon, lat], feature: { type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] } } };
  });
  function drawLangs(ctx, draw, px, list, visible) {
    ctx.lineJoin = 'round';
    // обводка тем же цветом убирает швы: внутри одного языка границ не видно
    const fill = (f, key) => {
      ctx.beginPath(); draw(f);
      ctx.fillStyle = ctx.strokeStyle = langColor(key);
      ctx.lineWidth = 0.6 * px; ctx.fill(); ctx.stroke();
    };
    for (const f of list) fill(f, countryLang(f.country));
    for (const r of regions) if (visible(r)) fill(r.feature, unitLang(r));
    for (const d of districts) if (visible(d)) fill(d.feature, districtLang(d));
    for (const a of areas) fill(a.feature, a.key);
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = px;
    for (const f of list) { ctx.beginPath(); draw(f); ctx.stroke(); }
  }
  function redrawEarth() {
    drawMap(g, path, features, 1.2);
    if (showLangs) drawLangs(g, path, 1.2, features, () => true);
    earth.material.map = texture;
    earth.material.needsUpdate = true;
    texture.needsUpdate = true;
    stale = 1; dirty = true;
  }

  // В языковом режиме рисуем только общие границы между разными языками.
  const BIG = new Set(['ru', 'us', 'cn', 'in', 'ca', 'br', 'kz']);
  // кроме больших стран отдельно показываем Каракалпакстан
  const shown = r => BIG.has(r.cc) || (r.cc === 'uz' && ['Karakalpakstan', 'Xorazm', 'Samarqand', 'Bukhara'].includes(r.en));
  const adminObject = data.adm.topo.objects.adm;
  const regionByGeometry = new Map(adminObject.geometries.map((geometry, i) => [geometry, regions[i]]));
  const regionLanguageBoundaries = {
    type: 'Feature',
    geometry: topologyMesh(data.adm.topo, adminObject, (a, b) => {
      const left = regionByGeometry.get(a), right = regionByGeometry.get(b);
      return left && right && left.cc === right.cc && shown(left) && shown(right)
        && unitLang(left) !== unitLang(right);
    })
  };
  const TJ_NAMES = [['Районы республиканского подчинения', 39.05, 69.9], ['Горный Бадахшан', 38.35, 73.0]];
  function drawDistricts(ctx, draw, px) {
    ctx.lineJoin = 'round';
    // внешняя граница взята из другого набора: зазоры между наборами закрашиваем цветом границы
    // с языковым слоем рисуем только линии, цвета остаются языковыми
    for (const r of tj.regions) {
      ctx.beginPath(); draw(r);
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = px; ctx.stroke();
    }
  }
  function drawLanguageBoundaries(ctx, draw, boundaries, px) {
    ctx.beginPath(); draw(boundaries);
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = px; ctx.stroke();
  }

  // ---------- сцена ----------
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
  camera.position.copy(vec(30, 60, 4));
  const model = await modelPromise;
  const earth = model.scene.getObjectByProperty('isMesh', true);
  if (!earth) throw new Error('The globe GLB does not contain a mesh.');
  scene.add(model.scene, new THREE.AmbientLight(0xffffff, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(-1, 1, 2);
  camera.add(sun);
  scene.add(camera);

  // ---------- чёткие границы при приближении ----------
  // Видимый участок заново рисуется из векторных границ с плотностью экрана
  const detail = document.createElement('canvas'), dg = detail.getContext('2d');
  const patch = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhongMaterial({ shininess: 8, polygonOffset: true, polygonOffsetFactor: -2 }));
  patch.visible = false;
  scene.add(patch);
  // stale — время последнего движения камеры; 0 значит, что участок актуален

  const inView = (lon0, half, south, north) => x => x.box.north >= south && x.box.south <= north &&
    Math.abs(((x.box.center - lon0 + 540) % 360) - 180) <= x.box.half + half;
  const containsPoint = (box, lon, lat) => lat >= box.south && lat <= box.north &&
    (box.half >= 180 || Math.abs(((box.center - lon + 540) % 360) - 180) <= box.half);
  let focusCache = { time: 0, key: null, home: null };
  function focusedLanguage(lon, lat) {
    const now = performance.now();
    if (now - focusCache.time < 100) return focusCache;
    const point = [lon, lat];
    const area = areas.find(a => geoContains(a.feature, point));
    const district = districts.find(d => containsPoint(d.box, lon, lat) && geoContains(d.feature, point));
    const mappedRegion = regions.find(r => shown(r) && containsPoint(r.box, lon, lat) && geoContains(r.feature, point));
    const shape = countryShapes.find(s => containsPoint(s.box, lon, lat) && geoContains(s.feature, point));
    const home = district ? tajikistan : mappedRegion ? byCode.get(mappedRegion.cc) : shape?.feature.country;
    const regionKey = mappedRegion ? unitLang(mappedRegion) : null;
    const distinctRegion = mappedRegion && regionKey !== countryLang(home);
    const key = area?.key || (district ? districtLang(district) : distinctRegion ? regionKey : countryLang(home));
    const label = area?.label || (distinctRegion ? mappedRegion.label
      : district ? [district.box.center, (district.box.south + district.box.north) / 2] : [home?.lon, home?.lat]);
    focusCache = { time: now, key, home, label };
    return focusCache;
  }

  function drawRegions(ctx, draw, px, visible) {
    ctx.lineJoin = 'round';
    const visibleRegions = regions.filter(r => shown(r) && visible(r));
    for (const r of visibleRegions) {
      ctx.beginPath(); draw(r.feature);
      if (r === region) { ctx.fillStyle = '#ffd166'; ctx.fill(); }
    }
    if (visibleRegions.length) drawLanguageBoundaries(ctx, draw, regionLanguageBoundaries, px);
  }

  // Быстрое черчение для увеличенной карты: без сферических расчётов d3
  // и без точек, которые ближе пикселя друг к другу (на экране их не видно)
  const special = new WeakMap(); // контуры через 180-й меридиан и у полюса оставляем d3
  function fastPath(ctx, slow, lon0, north, ppd, w) {
    const ring = (points, close) => {
      let prev = ((points[0][0] - lon0 + 540) % 360) - 180, min = prev, max = prev;
      const xs = points.map(p => {
        let x = p[0] - lon0;
        x -= Math.round((x - prev) / 360) * 360;
        if (x < min) min = x; if (x > max) max = x;
        return prev = x;
      });
      for (const shift of [-360, 0, 360]) {
        if (w / 2 + (max + shift) * ppd < 0 || w / 2 + (min + shift) * ppd > w) continue;
        let lx = 0, ly = 0;
        for (let i = 0; i < points.length; i++) {
          const x = w / 2 + (xs[i] + shift) * ppd, y = (north - points[i][1]) * ppd;
          if (!i) ctx.moveTo(x, y);
          else if (Math.abs(x - lx) + Math.abs(y - ly) < 1 && i < points.length - 1) continue;
          else ctx.lineTo(x, y);
          lx = x; ly = y;
        }
        if (close) ctx.closePath();
      }
    };
    return object => {
      const geometry = object.geometry || object, c = geometry.coordinates;
      if (object.geometry) {
        if (!special.has(object)) {
          const [[west, south], [east]] = geoBounds(object);
          special.set(object, west > east || south < -60);
        }
        if (special.get(object)) return slow(object);
      }
      if (geometry.type === 'Polygon') c.forEach(r => ring(r, true));
      else if (geometry.type === 'MultiPolygon') c.forEach(p => p.forEach(r => ring(r, true)));
      else slow(object);
    };
  }

  function drawDetail() {
    const d = camera.position.length();
    const tan = Math.tan(camera.fov * RAD / 2);
    const perDegree = H * renderer.getPixelRatio() / (2 * (d - 1) * tan) * RAD;
    if (perDegree < tex.width / 360 * 1.2) { patch.visible = false; return; }

    // угловой радиус участка Земли, который помещается на экране
    const corner = Math.atan(tan * Math.hypot(1, camera.aspect));
    const sin = d * Math.sin(corner);
    const radius = (sin >= 1 ? Math.acos(1 / d) : Math.asin(sin) - corner) / RAD * 1.08;
    const n = camera.position.clone().normalize();
    const lat0 = Math.asin(n.y) / RAD;
    const lon0 = ((Math.atan2(n.z, -n.x) / RAD + 360) % 360) - 180;
    const south = Math.max(-90, lat0 - radius), north = Math.min(90, lat0 + radius);
    const half = Math.abs(lat0) + radius >= 89 ? 180 : Math.asin(Math.sin(radius * RAD) / Math.cos(lat0 * RAD)) / RAD;

    const max = Math.min(MAX_DETAIL_TEX, renderer.capabilities.maxTextureSize);
    const ppd = Math.min(perDegree, max / (2 * half), max / (north - south));
    const w = Math.round(2 * half * ppd), h = Math.round((north - south) * ppd);
    if (detail.width !== w || detail.height !== h) {
      detail.width = w; detail.height = h;
      patch.material.map?.dispose();
      patch.material.map = null;
    }
    const projection = geoEquirectangular().rotate([-lon0, 0]).scale(ppd / RAD)
      .translate([w / 2, h / 2 + (north + south) / 2 * ppd]).precision(0.3);
    const list = features.filter(inView(lon0, half, south, north));
    const draw = fastPath(dg, geoPath(projection, dg), lon0, north, ppd, w);
    drawMap(dg, draw, list, 1.3 * renderer.getPixelRatio());
    if (showLangs) drawLangs(dg, draw, renderer.getPixelRatio(), list, inView(lon0, half, south, north));
    if (showRegions) drawRegions(dg, draw, renderer.getPixelRatio(), inView(lon0, half, south, north));
    if (showDistricts) {
      if (showLangs) drawLanguageBoundaries(dg, draw, districtLanguageBoundaries, renderer.getPixelRatio());
      else drawDistricts(dg, draw, renderer.getPixelRatio());
    }

    if (!patch.material.map) {
      const t = new THREE.CanvasTexture(detail);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = texture.anisotropy;
      t.generateMipmaps = false;
      t.minFilter = 1006; // THREE.LinearFilter
      patch.material.map = t;
      patch.material.needsUpdate = true;
    }
    patch.material.map.needsUpdate = true;
    patch.geometry.dispose();
    patch.geometry = new THREE.SphereGeometry(1.0006, 64, 64,
      (lon0 - half + 180) * RAD, 2 * half * RAD, (90 - north) * RAD, (north - south) * RAD);
    patch.visible = true;
  }

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minDistance = 1.04;
  controls.maxDistance = 7;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  controls.autoRotate = !reduceMotion;
  controls.autoRotateSpeed = 0.5;
  controls.addEventListener('start', () => {
    controls.autoRotate = false;
    fly = null;
  });
  controls.addEventListener('change', () => { dirty = true; stale = performance.now(); });

  const overlay = $('#globe-flags'), o = overlay.getContext('2d');
  let W = 0, H = 0, fitted = false;
  new ResizeObserver(() => {
    W = root.clientWidth; H = root.clientHeight;
    const dpr = Math.min(devicePixelRatio, MAX_DPR);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    overlay.width = W * dpr; overlay.height = H * dpr; o.setTransform(dpr, 0, 0, dpr, 0, 0);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    // на узком экране отодвигаем камеру, чтобы шар помещался целиком
    if (!fitted && W) { fitted = true; camera.position.setLength(Math.max(4, 3.6 / camera.aspect)); }
    dirty = true;
    stale = performance.now();
  }).observe(root);

  // ---------- флаги ----------
  const flagCtx = (ctx, c, x, y, w, h) => ctx.drawImage(atlas, (c.i % A.cols) * A.w, Math.floor(c.i / A.cols) * A.h, A.w, A.h, x, y, w, h);
  let hits = [];
  function drawFlags() {
    o.clearRect(0, 0, W, H);
    hits = [];
    labels = [];
    const dist = camera.position.length();
    const near = showAdmin && dist < 1.6 && camera.position.clone().normalize().angleTo(vec(38.8, 71)) < 0.2;
    if (near !== showDistricts) { showDistricts = near; stale = 1; $('#tj-note').hidden = !near; }
    if (!near && district) { district = null; showCard(); stale = 1; }
    const close = showAdmin && dist < 2.05;
    if (close !== showRegions) { showRegions = close; stale = 1; }
    if (!close && region) { region = null; showCard(); }
    const w = Math.max(18, Math.min(34, 62 / dist)), h = w * 0.75;
    // в режиме языков при приближении флаги уступают место языковым подписям
    const list = showLangs && dist < 2.6 ? [] : selected ? [selected, ...ordered.filter(c => c !== selected)] : ordered;
    for (const c of list) {
      if (!c.main && c !== selected) continue;
      if (showDistricts && c === tajikistan) continue; // вместо флага подписываем районы
      const p = vec(c.lat, c.lon);
      // точка на обратной стороне шара не видна
      if (p.dot(camera.position) < Math.min(1.03, 1 + (dist - 1) * 0.1)) continue;
      p.project(camera);
      const x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H;
      if (x < -w || x > W + w || y < -h || y > H + h) continue;
      const k = c === selected ? 1.6 : 1;
      const box = { c, x: x - w * k / 2, y: y - h * k - 4, w: w * k, h: h * k, px: x, py: y };
      const overlap = hits.some(b => box.x < b.x + b.w + 2 && box.x + box.w + 2 > b.x && box.y < b.y + b.h + 2 && box.y + box.h + 2 > b.y);
      o.fillStyle = '#fff';
      o.beginPath(); o.arc(x, y, 2, 0, 7); o.fill();
      if (!overlap) hits.push(box);
    }
    // выбранную страну рисуем последней, поверх остальных
    for (const b of [...hits].reverse()) {
      o.strokeStyle = 'rgba(255,255,255,.9)'; o.lineWidth = 1;
      o.beginPath(); o.moveTo(b.px, b.py); o.lineTo(b.px, b.y + b.h); o.stroke();
      o.shadowColor = 'rgba(0,0,0,.6)'; o.shadowBlur = 4;
      o.fillStyle = b.c === selected ? '#ffd166' : '#fff';
      o.fillRect(b.x - 1.5, b.y - 1.5, b.w + 3, b.h + 3);
      o.shadowBlur = 0;
      flagCtx(o, b.c, b.x, b.y, b.w, b.h);
    }
    if (showLangs && dist < 2.6) drawSpots(dist);
    if (showRegions || showLangs && dist < 2.6) drawLabels(dist);
  }

  // Языковые подписи при приближении; административные названия остаются для другого режима.
  const byPriority = [...districts].sort((a, b) => (b.key === 'Dushanbe') - (a.key === 'Dushanbe') || b.area - a.area);
  const regionsBySize = [...regions].sort((a, b) => b.size - a.size);
  let labels = [];
  // Областные центры: отдельных контуров в наборе границ у них нет, отмечаем точками
  const CITIES = [['Худжанд', 40.283, 69.622], ['Бохтар', 37.836, 68.78], ['Хорог', 37.49, 71.553]];
  const place = (lon, lat, point) => {
    const p = point ? point.clone() : vec(lat, lon);
    if (p.dot(camera.position) < 1 + (camera.position.length() - 1) * 0.08) return null;
    p.project(camera);
    const x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H;
    return x < 0 || x > W || y < 0 || y > H ? null : [x, y];
  };
  function wrap(text) {
    if (text.length <= 14 || !text.includes(' ')) return [text];
    const words = text.split(' ');
    let best = [text];
    for (let i = 1; i < words.length; i++) {
      const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
      if (Math.max(...two.map(t => t.length)) < Math.max(...best.map(t => t.length))) best = two;
    }
    return best;
  }
  function drawLabels(dist) {
    const size = dist < 1.12 ? 13 : 11;
    o.font = `600 ${size}px system-ui, sans-serif`;
    o.textAlign = 'center'; o.textBaseline = 'middle'; o.lineJoin = 'round';
    const taken = [...hits, ...labels].map(b => ({ x: b.x, y: b.y, w: b.w, h: b.h }));
    const free = box => !taken.some(b => box.x < b.x + b.w + 2 && box.x + box.w + 2 > b.x && box.y < b.y + b.h && box.y + box.h > b.y);
    const write = (text, x, y, color) => {
      o.strokeStyle = 'rgba(255,255,255,.9)'; o.lineWidth = 3; o.strokeText(text, x, y);
      o.fillStyle = color; o.fillText(text, x, y);
    };
    function label(item, lonlat, name, minSize, point) {
      const at = place(...lonlat, point);
      if (!at) return;
      const rows = wrap(name);
      const w = Math.max(...rows.map(r => o.measureText(r).width)), h = rows.length * (size + 1);
      // слишком маленькие на экране участки подписываем только после приближения
      if (minSize !== undefined && minSize < w * 0.55) return;
      const box = { item, x: at[0] - w / 2, y: at[1] - h / 2, w, h };
      if (!free(box)) return;
      taken.push(box); labels.push(box);
      rows.forEach((r, i) => write(r, at[0], box.y + (size + 1) * (i + 0.5), '#1b1b2a'));
    }

    const pxPerRadian = H / (2 * (dist - 1) * Math.tan(camera.fov * RAD / 2));
    const labeledLanguages = new Set(labels
      .map(b => b.item.languageKey || b.item.spot?.[1])
      .filter(Boolean));
    if (!showLangs && showDistricts && dist < 1.45) {
      for (const [name, lat, lon] of CITIES) {
        const at = place(lon, lat);
        if (!at) continue;
        const [x, y] = at, w = o.measureText(name).width;
        const box = { item: { city: name }, x: x - w / 2, y: y + 5, w, h: size + 4 };
        if (!free(box)) continue;
        taken.push(box);
        o.strokeStyle = 'rgba(255,255,255,.9)'; o.lineWidth = 3;
        o.fillStyle = '#1b1b2a';
        o.beginPath(); o.arc(x, y, 3.5, 0, 7); o.stroke(); o.fill();
        write(name, x, y + 4 + size / 2 + 2, '#1b1b2a');
      }
      for (const [name, lat, lon] of TJ_NAMES) label({ cc: 'tj', ru: name }, [lon, lat], name);
    }
    if (showRegions && region) {
      const key = unitLang(region);
      const name = showLangs ? LANGS[key]?.[0] || region.ru : region.ru;
      const item = showLangs ? { cc: region.cc, languageKey: key, ru: name } : region;
      label(item, region.label, name);
    }
    if (showRegions) {
      for (const r of regionsBySize) {
        if (!shown(r) || r === region) continue;
        const key = unitLang(r);
        if (showLangs && key === countryLang(byCode.get(r.cc))) continue;
        if (!showLangs) {
          label(r, r.label, r.ru, Math.sqrt(r.size) * pxPerRadian);
          continue;
        }
        if (labeledLanguages.has(key)) continue;
        const name = LANGS[key]?.[0] || r.ru;
        const count = labels.length;
        label({ cc: r.cc, languageKey: key, ru: name }, r.label, name, Math.sqrt(r.size) * pxPerRadian);
        if (labels.length > count) labeledLanguages.add(key);
      }
    }
    if (showLangs && dist < 2.6) {
      for (const { country: c, key, point } of countryLanguagePoints) {
        const name = LANGS[key]?.[0];
        if (!key || !name || labeledLanguages.has(key)) continue;
        const count = labels.length;
        label({ cc: c.code, languageKey: key, ru: name }, [c.lon, c.lat], name, undefined, point);
        if (labels.length > count) labeledLanguages.add(key);
      }
      const n = camera.position.clone().normalize();
      const lat = Math.asin(n.y) / RAD;
      const lon = ((Math.atan2(n.z, -n.x) / RAD + 360) % 360) - 180;
      const focus = focusedLanguage(lon, lat);
      const key = focus.key || (selected ? countryLang(selected) : null);
      const home = focus.home || selected;
      const focusAnchor = focus.label?.every(Number.isFinite) ? focus.label : null;
      const anchor = focusAnchor || (selected ? [selected.lon, selected.lat] : null);
      const name = LANGS[key]?.[0];
      if (name && anchor && !labeledLanguages.has(key)) {
        label({ cc: home?.code, languageKey: key, ru: name }, anchor, name);
        if (labels.length && labels[labels.length - 1].item.languageKey === key) labeledLanguages.add(key);
      }
    }
  }

  function drawSpots(dist) {
    const size = dist < 1.3 ? 13 : 11;
    o.font = `600 ${size}px system-ui, sans-serif`;
    o.textAlign = 'center'; o.textBaseline = 'middle'; o.lineJoin = 'round';
    const taken = [];
    // сначала общие названия, затем малые языки (они появляются ближе)
    for (const s of [...SPOTS].sort((a, b) => !!a[4] - !!b[4])) {
      const [name, key, lat, lon, small] = s;
      if (small && dist > 1.5) continue;
      const at = place(lon, lat);
      if (!at) continue;
      const [x, y] = at, w = o.measureText(name).width;
      const box = { item: { spot: s, ru: name }, x: x - w / 2, y: small ? y + 5 : y - size / 2, w, h: size + 3 };
      if (taken.some(b => box.x < b.x + b.w + 2 && box.x + box.w + 2 > b.x && box.y < b.y + b.h && box.y + box.h > b.y)) continue;
      taken.push(box); labels.push(box);
      if (small) {
        o.beginPath(); o.arc(x, y, 4, 0, 7);
        o.fillStyle = langColor(key); o.strokeStyle = '#fff'; o.lineWidth = 2; o.fill(); o.stroke();
      }
      o.strokeStyle = 'rgba(255,255,255,.92)'; o.lineWidth = 3; o.strokeText(name, x, box.y + box.h / 2);
      o.fillStyle = '#1b1b2a'; o.fillText(name, x, box.y + box.h / 2);
    }
  }
  function selectLang(key, title, note, home) {
    select(null);
    spot = { key, title: title || LANGS[key][0], note, home }; dirty = true;
    showCard();
  }

  // ---------- выбор страны ----------
  const card = $('#globe-card');
  let fly = null;
  function showCountryInfo(country, key = countryLang(country)) {
    flagCtx($('#card-flag').getContext('2d'), country, 0, 0, A.w, A.h);
    const name = countryName(country);
    $('#card-flag').setAttribute('aria-label', `${localization.flag_label} ${name}`);
    $('#card-name').textContent = name;
    $('#card-language').textContent = languageName(key);
    const group = languageGroupName(key);
    $('#group-name').textContent = group;
    $('#card-group').hidden = !group;
  }
  function showCard() {
    const hasSelection = !!selected || !!district || !!region || !!spot;
    card.hidden = !hasSelection;
    $('#card-lang').hidden = !spot || !!spot.home;
    $('#card-country').hidden = !!district || (!!spot && !spot.home);
    $('#card-group').hidden = !hasSelection || !!district;
    $('#card-district').hidden = !district;
    $('#card-flag').hidden = !!district || (!!spot && !spot.home);
    if (spot) {
      if (spot.home) {
        showCountryInfo(spot.home, spot.key);
      } else {
        $('#card-name').textContent = languageName(spot.key) || spot.title;
        $('#lang-name').textContent = languageName(spot.key) || spot.title;
        const group = languageGroupName(spot.key);
        $('#group-name').textContent = group;
        $('#card-group').hidden = !group;
      }
      return;
    }
    if (region) {
      const home = byCode.get(region.cc);
      showCountryInfo(home, unitLang(region));
      return;
    }
    if (district) {
      $('#card-name').textContent = district.key === 'Dushanbe' ? 'Душанбе' : `${district.ru} (${district.city ? 'город' : 'район'})`;
      $('#dist-tg').textContent = district.tg;
      $('#dist-region').textContent = district.region;
      $('#dist-old').textContent = district.old;
      $('#dist-old-row').hidden = $('#dist-old').hidden = !district.old;
      return;
    }
    if (!selected) return;
    const c = selected;
    showCountryInfo(c);
  }
  function select(c, move) {
    selected = c; district = null; region = null; spot = null;
    if (!showLangs) redrawEarth();
    stale = 1;
    showCard(); dirty = true;
    if (c && move) {
      controls.autoRotate = false;
      // к странам с областями подлетаем так, чтобы их было видно
      const near = withRegions.has(c.code) ? Math.max(1.15, Math.min(2, 1 + Math.sqrt(c.area) / 2200)) : c.area < 30000 ? 1.8 : 2.6;
      flyTo(c.lat, c.lon, withRegions.has(c.code) ? near : Math.min(camera.position.length(), near));
    }
  }

  function flyTo(lat, lon, distance) {
    controls.autoRotate = false;
    fly = { from: camera.position.clone().normalize(), to: vec(lat, lon).normalize(), d0: camera.position.length(), d1: distance, t: performance.now() };
  }
  const courseFocus = {
    tj: ['tjS', 1.65],
    pes: ['fa', 2.2],
    sgh: ['shg', 1.07],
    wbl: ['wakh', 1.22],
    yai: ['yagh', 1.16]
  };
  function focusLanguage(code) {
    const target = courseFocus[code];
    const spot = target && SPOTS.find(item => item[1] === target[0]);
    if (!spot) return false;
    select(null);
    flyTo(spot[2], spot[3], target[1]);
    return true;
  }
  function selectRegion(r) {
    select(null);
    region = r; stale = 1; dirty = true;
    showCard();
  }
  function selectDistrict(d) {
    select(null);
    district = d; stale = 1; dirty = true;
    showCard();
  }

  let down = null;
  overlayEvents(renderer.domElement);
  function overlayEvents(el) {
    el.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    el.addEventListener('pointerup', e => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
      const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const flag = hits.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
      if (flag) return select(flag.c);
      const label = labels.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
      if (label?.item.spot) { const [name, key, , , , note] = label.item.spot; return selectLang(key, name, note); }
      if (label?.item.languageKey) return selectLang(label.item.languageKey, label.item.ru, null, byCode.get(label.item.cc));
      if (label?.item.cc === 'tj') return select(tajikistan);
      if (label) return (label.item.cc ? selectRegion : selectDistrict)(label.item);
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, -(y / H) * 2 + 1), camera);
      const hit = ray.intersectObject(earth)[0];
      if (!hit) return select(null);
      const ll = [hit.uv.x * 360 - 180, hit.uv.y * 180 - 90];
      if (showDistricts) {
        // Душанбе проверяем первым: он маленький и может лежать внутри соседнего района
        const found = [...districts].reverse().find(d => geoContains(d.feature, ll));
        if (found) return selectDistrict(found);
      }
      if (showRegions) {
        const found = regions.find(r => geoContains(r.feature, ll));
        if (found) return selectRegion(found);
      }
      select(features.find(f => f.country && geoContains(f, ll))?.country || null);
    });
  }

  // ---------- поиск, язык, переключатели ----------
  const input = $('#globe-search'), results = $('#globe-results');
  const norm = s => s.toLowerCase().replaceAll('ё', 'е');
  let found = [];
  function search() {
    const q = norm(input.value.trim());
    const all = q ? countries.filter(c => Object.values(c.name).some(n => norm(n).includes(q))) : [];
    all.sort((a, b) => (norm(b.name.ru).startsWith(q) - norm(a.name.ru).startsWith(q)) || (b.main - a.main) || (b.area - a.area));
    found = all.slice(0, 6);
    results.replaceChildren(...found.map(c => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = c.name.ru;
      b.onclick = () => pick(c);
      return b;
    }));
    if (q && !found.length) results.textContent = 'Ничего не найдено';
  }
  function pick(c) { input.value = c.name.ru; results.replaceChildren(); input.blur(); select(c, true); }
  input.addEventListener('input', search);
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && found[0]) pick(found[0]); });
  $('#card-close').onclick = () => select(null);
  $('#tj-open').onclick = () => {
    select(null);
    flyTo(38.75, 71, Math.min(1.6, 1 + 0.19 / Math.min(1, camera.aspect)));
  };
  // список «цвет — язык»: иранские языки первыми
  const used = new Set([...Object.values(COUNTRY_LANG), ...Object.values(TJ_LANG), 'tjS',
    ...Object.values(UNIT_LANG).flatMap(Object.values), ...SPOTS.map(s => s[1]), ...AREAS.map(a => a[0])]);
  const iranian = key => LANGS[key][2].startsWith('Иранская');
  $('#lang-legend ul').append(...[...used].filter(k => LANGS[k])
    .sort((a, b) => iranian(b) - iranian(a) || LANGS[a][0].localeCompare(LANGS[b][0], 'ru'))
    .map(key => {
      const li = document.createElement('li'), dot = document.createElement('i');
      dot.style.background = langColor(key);
      li.append(dot, LANGS[key][0]);
      return li;
    }));
  $('#globe-count').textContent = `${countries.filter(c => c.main).length} стран`;
  $('#globe-loading').remove();

  renderer.setAnimationLoop(() => {
    if (fly) {
      const k = Math.min(1, (performance.now() - fly.t) / 900), e = k * k * (3 - 2 * k);
      const q = new THREE.Quaternion().setFromUnitVectors(fly.from, fly.to);
      camera.position.copy(fly.from).applyQuaternion(new THREE.Quaternion().slerp(q, e)).setLength(fly.d0 + (fly.d1 - fly.d0) * e);
      if (k === 1) {
        fly = null;
      }
    }
    const altitude = camera.position.length() - 1;
    controls.rotateSpeed = Math.min(1, altitude / 2.5);
    controls.zoomSpeed = Math.max(0.15, Math.min(1, altitude * 1.2));
    let changed = controls.update() || dirty || !!fly;
    if (dirty) { camera.updateMatrixWorld(); drawFlags(); dirty = false; }
    // участок перерисовывается, когда камера остановилась
    if (stale && !fly && performance.now() - stale > DETAIL_IDLE_MS) { camera.updateMatrixWorld(); drawDetail(); stale = 0; changed = true; }
    if (changed) renderer.render(scene, camera);
  });
  window.ariaGlobe = {
    select: code => select(countries.find(c => c.code === code), true),
    focusLanguage,
    flags: () => hits.length,
    labels: () => labels.map(b => b.item.ru)
  };
}).catch(err => {
  console.error(err);
  $('#globe-loading').textContent = 'Не удалось загрузить глобус. Проверьте, что браузер поддерживает WebGL, и обновите страницу.';
});
