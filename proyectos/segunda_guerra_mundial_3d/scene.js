import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makePost } from './post.js';
import { clamp, lerp, seg, eo, eio, env, track } from '/core/lib.js';

// Segunda Guerra Mundial: one deterministic world, one continuous camera, no network assets.
const W = innerWidth, H = innerHeight, S = W / 1080;
const Q = new URLSearchParams(location.search);
const CAPTIONS = Q.get('captions') !== '0';
const SSAA = Number(Q.get('ssaa') || 1);
const J = url => fetch(url).then(r => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); });
const B = url => fetch(url).then(r => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer(); });
const [film, meta, elevationBuffer] = await Promise.all([
  J('timeline.json'), J('assets/map/map_meta.json'), B('assets/map/elevation_f32_le.bin')
]);
const elevation = new Float32Array(elevationBuffer);
const D2R = Math.PI / 180;
const C = {
  amber: 0xE6A23C, red: 0xD95338, deep: 0x0B1F2E, slate: 0x2B3A42, ivory: 0xF5EFE6,
  amberCss: '#E6A23C', redCss: '#D95338', deepCss: '#0B1F2E', slateCss: '#2B3A42', ivoryCss: '#F5EFE6'
};
const LINE = Object.fromEntries(film.lines.map(line => [line.id, line]));
const LS = (id, offset = 0) => LINE[id].start + offset;
const LE = (id, offset = 0) => LINE[id].end + offset;

function merc(lon, lat) {
  return [(lon + 180) / 360, (1 - Math.asinh(Math.tan(lat * D2R)) / Math.PI) / 2];
}
const [MX0, MY1] = merc(meta.bounds.lonMin, meta.bounds.latMin);
const [MX1, MY0] = merc(meta.bounds.lonMax, meta.bounds.latMax);
function grid(lon, lat) {
  const [x, y] = merc(lon, lat);
  return [(x - MX0) / (MX1 - MX0) * (meta.width - 1), (y - MY0) / (MY1 - MY0) * (meta.height - 1)];
}
function xz(lon, lat) {
  const [x, y] = grid(lon, lat);
  return [(x / (meta.width - 1) - 0.5) * meta.meshWidth, (y / (meta.height - 1) - 0.5) * meta.meshHeight];
}
function bilinear(buf, w, h, x, y) {
  const x0 = Math.max(0, Math.min(w - 2, Math.floor(x))), y0 = Math.max(0, Math.min(h - 2, Math.floor(y)));
  const fx = clamp(x - x0), fy = clamp(y - y0);
  const a = buf[y0*w+x0], b = buf[y0*w+x0+1], c = buf[(y0+1)*w+x0], d = buf[(y0+1)*w+x0+1];
  return (a*(1-fx)+b*fx)*(1-fy) + (c*(1-fx)+d*fx)*fy;
}
function heightAt(x, z) {
  const gx = (x / meta.meshWidth + 0.5) * (meta.width - 1);
  const gz = (z / meta.meshHeight + 0.5) * (meta.height - 1);
  return bilinear(elevation, meta.width, meta.height, gx, gz);
}
function yOf(h) { return h / meta.metersPerUnit * meta.verticalExaggeration; }
function geo(lon, lat, lift = 0) {
  const [x, z] = xz(lon, lat);
  return new THREE.Vector3(x, Math.max(0, terrainHeightAt(x, z)) + lift, z);
}
function seaGeo(lon, lat, lift = 0.035) {
  const [x, z] = xz(lon, lat);
  return new THREE.Vector3(x, lift, z);
}

// Renderer and warm, low-sun miniature lighting.
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.domElement.id = 'world';
document.body.insertBefore(renderer.domElement, document.getElementById('overlay'));
const scene = new THREE.Scene();
scene.background = new THREE.Color(C.slate);
scene.fog = new THREE.Fog(C.slate, 40, 180);
const camera = new THREE.PerspectiveCamera(32, W / H, 0.1, 500);
const sun = new THREE.DirectionalLight(0xFFE2B8, 2.25);
sun.position.set(-10, 7, 7);
scene.add(sun, new THREE.HemisphereLight(C.ivory, C.deep, 0.95));
const fill = new THREE.DirectionalLight(C.ivory, 0.42);
fill.position.set(10, 5, -8);
scene.add(fill);

const textureLoader = new THREE.TextureLoader();
const albedo = await textureLoader.loadAsync('assets/map/albedo.jpg');
albedo.colorSpace = THREE.SRGBColorSpace;
albedo.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

// Real elevation mesh, sampled to a efficient regional grid; texture remains 1024 px wide.
const GW = 384, GH = Math.round(GW * meta.height / meta.width);
function nodeHeight(col, row) {
  const x = (col/(GW-1)-0.5)*meta.meshWidth, z = (row/(GH-1)-0.5)*meta.meshHeight;
  return yOf(heightAt(x,z));
}
function terrainHeightAt(x, z) {
  const gx = clamp((x/meta.meshWidth+0.5)*(GW-1),0,GW-1.000001);
  const gz = clamp((z/meta.meshHeight+0.5)*(GH-1),0,GH-1.000001);
  const col = Math.floor(gx), row = Math.floor(gz), u = gx-col, v = gz-row;
  const a = nodeHeight(col,row), b = nodeHeight(col+1,row), c = nodeHeight(col,row+1), d = nodeHeight(col+1,row+1);
  return u+v <= 1 ? a+(b-a)*u+(c-a)*v : d+(c-d)*(1-u)+(b-d)*(1-v);
}
const positions = [], uvs = [], indices = [];
for (let row = 0; row < GH; row++) {
  const v = row / (GH - 1);
  for (let col = 0; col < GW; col++) {
    const u = col / (GW - 1);
    const x = (u - 0.5) * meta.meshWidth, z = (v - 0.5) * meta.meshHeight;
    positions.push(x, yOf(heightAt(x, z)), z);
    uvs.push(u, 1 - v);
  }
}
for (let row = 0; row < GH - 1; row++) for (let col = 0; col < GW - 1; col++) {
  const a = row * GW + col, b = a + 1, c = a + GW, d = c + 1;
  indices.push(a, c, b, b, c, d);
}
const terrainGeometry = new THREE.BufferGeometry();
terrainGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
terrainGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
terrainGeometry.setIndex(indices);
terrainGeometry.computeVertexNormals();
const terrain = new THREE.Mesh(terrainGeometry, new THREE.MeshStandardMaterial({ map: albedo, color: 0xD8C7A8, roughness: 0.94, metalness: 0 }));
scene.add(terrain);

// Depth-shaded sea is already in the albedo; this soft sheen remains below all land.
const sea = new THREE.Mesh(
  new THREE.PlaneGeometry(meta.meshWidth, meta.meshHeight, 48, 48).rotateX(-Math.PI / 2),
  new THREE.MeshPhysicalMaterial({ color: C.deep, roughness: 0.32, metalness: 0.05, transparent: true, opacity: 0.24, depthWrite: false })
);
sea.position.y = 0.018;
sea.renderOrder = 1;
scene.add(sea);

// Maquette plinth and a soft, baked contact shadow.
const base = new THREE.Mesh(
  new RoundedBoxGeometry(meta.meshWidth + 0.48, 0.8, meta.meshHeight + 0.48, 4, 0.08),
  new THREE.MeshStandardMaterial({ color: 0x3B4A52, emissive: C.slate, emissiveIntensity: 0.22, roughness: 0.72, metalness: 0.04 })
);
base.position.y = -0.86;
scene.add(base);
const baseFoot = new THREE.Mesh(
  new THREE.BoxGeometry(meta.meshWidth + 0.62, 0.12, meta.meshHeight + 0.62),
  new THREE.MeshStandardMaterial({ color: C.deep, roughness: 0.82 })
);
baseFoot.position.y = -1.31;
scene.add(baseFoot);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: C.slate, roughness: 1 }));
ground.position.y = -1.39;
scene.add(ground);

function radialTexture(inner = 'rgba(11,31,46,.48)', outer = 'rgba(11,31,46,0)') {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  gradient.addColorStop(0, inner); gradient.addColorStop(1, outer);
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
const contact = new THREE.Mesh(new THREE.PlaneGeometry(meta.meshWidth + 5, meta.meshHeight + 5).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: radialTexture(), transparent: true, depthWrite: false, opacity: 0.65 }));
contact.position.y = -1.375;
scene.add(contact);

// Screen-space-width ribbons: dark casing plus restrained amber/red data layer.
const PIXK = 2 * Math.tan(camera.fov * D2R / 2) / H;
const ribbonVertex = `
  attribute float aSide; attribute vec3 aNorm; attribute float aAlong;
  uniform float pxW; uniform float pixK; varying float vSide; varying float vAlong;
  void main(){
    vec4 wp = modelMatrix * vec4(position,1.0);
    float worldPerPixel = length(cameraPosition - wp.xyz) * pixK;
    wp.xyz += aNorm * aSide * pxW * 0.5 * worldPerPixel;
    vSide = aSide; vAlong = aAlong;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const ribbonFragment = `
  varying float vSide; varying float vAlong;
  uniform vec3 col; uniform float reveal; uniform float opacity; uniform float time; uniform float casing; uniform float length;
  void main(){
    float visible = 1.0 - smoothstep(reveal - 0.06, reveal + 0.06, vAlong);
    if(visible <= 0.001 || opacity <= 0.001) discard;
    float edge = exp(-vSide*vSide*2.8);
    float pulse = pow(0.5 + 0.5*sin(vAlong*5.0 - time*2.2), 8.0);
    float head = exp(-pow((vAlong-reveal)/0.10,2.0)) * step(reveal,length-0.02);
    float alpha = edge * visible * opacity * (casing > 0.5 ? 0.78 : 0.68 + 0.16*pulse + 0.25*head);
    gl_FragColor = vec4(col * (casing > 0.5 ? 1.0 : 0.85 + 0.35*pulse + 0.45*head), alpha);
  }`;
function ribbon(points, { color, pxW, casing = false, order = 3 }) {
  const pos = [], sides = [], norms = [], along = [], idx = [];
  let length = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[Math.max(0, i-1)], b = points[Math.min(points.length-1, i+1)];
    const tangent = new THREE.Vector3().subVectors(b, a).normalize();
    const normal = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0,1,0)).normalize();
    if (i) length += points[i].distanceTo(points[i-1]);
    for (const side of [1,-1]) {
      pos.push(points[i].x, points[i].y, points[i].z);
      sides.push(side); norms.push(normal.x,normal.y,normal.z); along.push(length);
    }
    if (i) { const q = i*2; idx.push(q-2,q-1,q,q-1,q+1,q); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('aSide', new THREE.Float32BufferAttribute(sides,1));
  geometry.setAttribute('aNorm', new THREE.Float32BufferAttribute(norms,3));
  geometry.setAttribute('aAlong', new THREE.Float32BufferAttribute(along,1));
  geometry.setIndex(idx);
  const uniforms = {
    col: { value: new THREE.Color(color) }, pxW: { value: pxW * S }, pixK: { value: PIXK },
    reveal: { value: 0 }, opacity: { value: 0 }, time: { value: 0 }, casing: { value: casing ? 1 : 0 }, length: { value: length }
  };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, vertexShader: ribbonVertex, fragmentShader: ribbonFragment,
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    blending: THREE.NormalBlending, toneMapped: false
  }));
  mesh.renderOrder = order; mesh.frustumCulled = false; mesh.length = length; mesh.u = uniforms;
  scene.add(mesh);
  return mesh;
}
function drapedRoute(waypoints, overSea = false) {
  const points = waypoints.map(([lon,lat]) => overSea ? seaGeo(lon,lat) : geo(lon,lat,0.06));
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  return curve.getSpacedPoints(Math.max(40, waypoints.length * 24)).map(p => {
    p.y = Math.max(0.05, terrainHeightAt(p.x,p.z) + 0.06);
    return p;
  });
}
const routes = [];
function addRoute(id, waypoints, color, start, duration, overSea = false) {
  const points = drapedRoute(waypoints, overSea);
  const casing = ribbon(points, { color: C.deep, pxW: 14, casing: true, order: 3 });
  const core = ribbon(points, { color, pxW: 6.0, order: 4 });
  routes.push({ id, start, duration, casing, core, length: core.length, points,
    color, arrowFraction: id === 'urss' ? 0.56 : id === 'normandia' ? 0.55 : 0.68 });
}
addRoute('polonia', [[13.4,52.5],[16.5,52.1],[19.0,52.3],[21.0,52.2]], C.red, LS('01_polonia',0.05), 2.1);
addRoute('francia', [[13.4,52.5],[9.0,50.8],[5.0,49.8],[2.35,48.86]], C.red, LS('02_expansion',0.082), 2.5);
addRoute('bretana', [[1.85,50.95],[1.0,51.0],[0.2,51.25],[-0.12,51.5]], C.red, LS('03_francia',0.065), 1.9, true);
addRoute('urss', [[13.4,52.5],[20.0,52.7],[27.56,53.9],[33.0,51.5],[40.0,49.5],[44.5,48.7]], C.red, LS('04_urss',0.047), 2.2);
addRoute('normandia', [[-0.12,51.5],[-0.8,50.7],[-1.4,50.0],[-0.8,49.4]], C.amber, LS('07_normandia',0.033), 2.2, true);

// Event markers with baked radial shadows and a single restrained pulse.
const markerShadowTexture = radialTexture('rgba(11,31,46,.42)','rgba(11,31,46,0)');
const markers = [];
function addMarker(id, lon, lat, color, start, label, labelEnd, offset = [34,-42], overSea = false) {
  const anchor = overSea ? seaGeo(lon,lat,0.04) : geo(lon,lat,0.06);
  const group = new THREE.Group(); group.position.copy(anchor); scene.add(group);
  const material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, roughness: 0.48, transparent: true });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.026,0.038,0.42,12), material);
  stem.position.y = 0.21; group.add(stem);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09,16,12), material);
  head.position.y = 0.44; group.add(head);
  const ringMaterial = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17,0.014,8,48).rotateX(Math.PI/2), ringMaterial);
  ring.position.y = 0.025; group.add(ring);
  const pulseMaterial = ringMaterial.clone();
  const pulse = new THREE.Mesh(new THREE.TorusGeometry(0.15,0.009,8,48).rotateX(Math.PI/2), pulseMaterial);
  pulse.position.y = 0.028; group.add(pulse);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.65,0.65).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({ map: markerShadowTexture, transparent: true, depthWrite: false, opacity: 0.55 }));
  shadow.position.y = 0.012; group.add(shadow);
  markers.push({ id, lon, lat, color, start, label, labelEnd, offset, overSea, anchor, group, material, ring, ringMaterial, pulse, pulseMaterial, shadow });
}
addMarker('polonia',21.0,52.2,C.amber,LS('01_polonia'),'POLONIA · 1939',LS('02_expansion',-0.118),[38,-48]);
addMarker('francia',2.35,48.86,C.red,LS('03_francia',-0.035),'FRANCIA · 1940',LS('04_urss',-0.153),[-170,42]);
addMarker('bretana',-0.12,51.5,C.red,LS('03_francia',0.115),'GRAN BRETAÑA · 1940',LS('04_urss',-0.153),[-210,-52],true);
addMarker('urss',44.5,48.7,C.red,LS('04_urss',-0.003),'FRENTE ORIENTAL · 1941',LS('05_estados_unidos',-0.112),[-220,-70]);
addMarker('stalingrado',44.5,48.7,C.amber,LS('06_stalingrado',-0.049),'STALINGRADO · 1942–1943',LE('06_stalingrado',-0.05),[-80,-120]);
addMarker('normandia',-0.8,49.4,C.amber,LS('07_normandia',-0.35),'NORMANDIA · 6 JUN 1944',LS('08_europa',-0.35),[0,150],true);
addMarker('europa',13.4,52.5,C.ivory,LS('08_europa',-0.35),'RENDICIÓN ALEMANA · MAY 1945',LS('09_pacifico',-0.50),[-80,-110]);

// Continuous camera: log distance, pitch, yaw, target longitude and latitude.
const cameraTrack = track([
  [0.0,[Math.log(19),46,0,19.0,52.0]],
  [LE('01_polonia'),[Math.log(21),44,0,18.0,51.0]],
  [LS('02_expansion',0.30),[Math.log(30),50,-4,14.0,50.0]],
  [LE('02_expansion'),[Math.log(34),50,0,12.0,50.0]],
  [LS('03_francia'),[Math.log(25),42,-10,4.0,49.5]],
  [LE('03_francia'),[Math.log(27),46,-4,8.0,50.0]],
  [LS('04_urss'),[Math.log(34),46,8,34.0,52.0]],
  [LE('04_urss',-1.8),[Math.log(34),48,10,36.0,52.0]],
  [LE('04_urss'),[Math.log(34),52,4,32.0,51.5]],
  [LS('05_estados_unidos'),[Math.log(34),52,0,8.0,51.0]],
  [LS('05_estados_unidos',1.8),[Math.log(34),52,-4,4.0,51.0]],
  [LE('05_estados_unidos',-0.6),[Math.log(28),50,6,14.0,50.5]],
  [LE('05_estados_unidos'),[Math.log(23),46,12,28.0,50.0]],
  [LS('06_stalingrado',0.45),[Math.log(12.5),40,16,43.0,49.0]],
  [LS('06_stalingrado',3.05),[Math.log(12.5),39,14,43.5,49.0]],
  [LS('06_stalingrado',4.2),[Math.log(20),44,8,40.0,49.5]],
  [LS('06_stalingrado',5.6),[Math.log(28),50,-2,20.0,50.0]],
  [LS('07_normandia',-0.35),[Math.log(14),38,-12,0.0,50.0]],
  [LE('07_normandia',-0.6),[Math.log(22),46,-4,4.0,50.0]],
  [LS('08_europa',-0.35),[Math.log(30),50,0,10.0,50.5]],
  [LS('08_europa',2.32),[Math.log(34),52,2,12.0,50.5]],
  [LE('08_europa'),[Math.log(35),54,4,14.0,50.5]],
  [LE('09_pacifico'),[Math.log(32),60,7,18.0,50.0]],
  [LS('10_memoria',2.04),[Math.log(32),62,4,18.0,50.0]],
  [film.duration,[Math.log(31),62,2,18.5,50.0]]
]);
function setCamera(t) {
  const [ld,pitch,yaw,lon,lat] = cameraTrack(clamp(t,0,film.duration));
  const d = Math.exp(ld), p = pitch*D2R, y = yaw*D2R;
  const [x,z] = xz(lon,lat);
  const target = new THREE.Vector3(x,0,z);
  camera.position.set(x + Math.sin(y)*Math.cos(p)*d, Math.sin(p)*d, z + Math.cos(y)*Math.cos(p)*d);
  camera.near = Math.max(0.05,d*0.025); camera.far = d*8+100;
  camera.setViewOffset(W,H,0,(100+20*seg(t,LS('08_europa'),LS('10_memoria')))*S,W,H);
  camera.lookAt(target); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  scene.fog.near = d*1.3; scene.fog.far = d*4.5+60;
  return d;
}

const post = makePost(renderer, scene, camera, W, H, { ssaa: SSAA, ao: false });
post.dof.maxCoc = 4.0 * SSAA;
post.dof.aper = 1.25;
post.bloom.strength = 0.20;
post.bloom.radius = 0.45;
post.bloom.threshold = 1.0;
post.vig.uniforms.amt.value = 0.26;
post.vig.uniforms.warm.value = 0.18;
post.vig.uniforms.sat.value = 0.90;
post.vig.uniforms.contrast.value = 0.08;

// Crisp cartographic overlay, projected from the same world as the WebGL layer.
const overlay = document.getElementById('overlay');
overlay.width = W; overlay.height = H;
const g = overlay.getContext('2d');
await Promise.all([
  document.fonts.load('400 20px Barlow','SEGUNDA GUERRA MUNDIAL áéíóúñ'),
  document.fonts.load('600 20px Barlow','SEGUNDA GUERRA MUNDIAL áéíóúñ')
]);
let TX = [];
function screen(v) {
  const p = v.clone().project(camera);
  return [(p.x+1)/2*W, (1-p.y)/2*H, p.z];
}
function roundedRect(x,y,w,h,r) {
  g.beginPath(); g.roundRect(x,y,w,h,r);
}
function textWidth(text, font, spacing = 0) {
  g.save(); g.font = font; g.letterSpacing = `${spacing}px`;
  const width = g.measureText(text).width; g.restore(); return width;
}
function drawText(id, text, x, y, { size=28, weight=600, color=C.ivoryCss, align='left', alpha=1, spacing=0, pass=false }={}) {
  if (alpha <= 0.001) return;
  const font = `${weight} ${size*S}px Barlow`;
  g.save(); g.font = font; g.letterSpacing = `${spacing*S}px`; g.textAlign = align; g.textBaseline = 'middle';
  g.globalAlpha = clamp(alpha); g.fillStyle = color; g.fillText(text,x,y);
  const width = g.measureText(text).width;
  const x0 = align === 'left' ? x : align === 'right' ? x-width : x-width/2;
  if (alpha > 0.35) TX.push({ id, text, x0, y0:y-size*S*0.65, x1:x0+width, y1:y+size*S*0.65, pass });
  g.restore();
}
function drawTopAndYear(t) {
  const finalStart = LS('10_memoria',0.103);
  const final = seg(t,finalStart,finalStart+0.5);
  const gradient = g.createLinearGradient(0,0,0,520*S);
  gradient.addColorStop(0,'rgba(11,31,46,.88)');
  gradient.addColorStop(0.55,'rgba(11,31,46,.48)');
  gradient.addColorStop(1,'rgba(11,31,46,0)');
  g.fillStyle = gradient; g.fillRect(0,0,W,520*S);
  g.fillStyle = C.amberCss; g.fillRect(64*S,240*S,5*S,54*S);
  const opening = 1 - seg(t,LE('01_polonia',-0.10),LS('02_expansion',-0.25));
  if (opening > 0.001) {
    drawText('opening-title','SEGUNDA',64*S,280*S,{size:66,alpha:opening,spacing:2});
    drawText('opening-title-2','GUERRA MUNDIAL',64*S,344*S,{size:66,alpha:opening,spacing:2});
    drawText('opening-years','1939–1945',66*S,400*S,{size:30,color:C.amberCss,alpha:opening,spacing:5});
  }
  const persistent = seg(t,LS('02_expansion',-0.20),LS('02_expansion',0.15)) * (1-seg(t,finalStart-0.20,finalStart));
  drawText('persistent-title','SEGUNDA GUERRA MUNDIAL',84*S,260*S,{size:27,alpha:persistent,spacing:3});
  const usContext = env(t,LS('05_estados_unidos',-0.06),LE('05_estados_unidos',0.15),0.30,0.30);
  drawText('us-event','EE. UU. · 1941',84*S,320*S,{size:32,color:C.amberCss,alpha:usContext,spacing:2});
  drawText('us-context','EL CONFLICTO SE HACE GLOBAL',84*S,360*S,{size:23,color:C.ivoryCss,alpha:usContext,spacing:2});
  const pacificContext = t >= LS('09_pacifico',-0.05) && t < finalStart ? 1 : 0;
  drawText('pacific-event','PACÍFICO',84*S,320*S,{size:32,color:C.amberCss,alpha:pacificContext,spacing:2});
  drawText('pacific-context','JAPÓN · 2 SEP',84*S,360*S,{size:23,color:C.ivoryCss,alpha:pacificContext,spacing:2});
  if (final > 0.001) {
    drawText('final-years','1939–1945',64*S,290*S,{size:76,alpha:final,spacing:3});
    drawText('final-memory','EN MEMORIA DE LAS VÍCTIMAS',66*S,354*S,{size:30,color:C.ivoryCss,alpha:final,spacing:3});
    drawText('final-stat-number','55 MILLONES',880*S,300*S,{size:56,color:C.amberCss,align:'right',alpha:final,spacing:2});
    drawText('final-stat-label','DE MUERTOS',880*S,352*S,{size:32,color:C.ivoryCss,align:'right',alpha:final,spacing:2});
    drawText('final-stat-source','ESTIMACIÓN MUNDIAL · USHMM',880*S,400*S,{size:24,color:C.ivoryCss,align:'right',alpha:final,spacing:1});
  }
  const index = film.lines.findIndex((line,i) => t >= line.start-0.05 && (i === film.lines.length-1 || t < film.lines[i+1].start-0.05));
  if (index >= 0 && final <= 0.001) {
    const line = film.lines[index];
    const year = line.id.slice(0,2) === '01' ? '1939' : line.id.slice(0,2) === '02' ? '1939–40' :
      line.id.slice(0,2) === '03' ? '1940' : ['04','05'].includes(line.id.slice(0,2)) ? '1941' :
      line.id.slice(0,2) === '06' ? '1942–43' : line.id.slice(0,2) === '07' ? '1944' :
      line.id.slice(0,2) === '08' ? 'MAYO 1945' : line.id.slice(0,2) === '09' ? 'SEP 1945' : '';
    if (year) drawText(`year-${line.id}`,year,880*S,270*S,{size:58,color:C.amberCss,align:'right',alpha:1,spacing:2});
  }
}
function drawMarkersAndLabels(t) {
  const final = seg(t,LS('10_memoria',-0.25),LS('10_memoria',0.85));
  for (const m of markers) {
    const appear = eo(seg(t,m.start,m.start+0.35));
    const routeFade = 1 - 0.82*seg(t,LS('08_europa',-0.18),LS('08_europa',2.32));
    const history = seg(t,m.labelEnd,m.labelEnd+0.35);
    const historyFade = 1 - 0.92*history;
    const [px,py,pz] = screen(m.anchor);
    const edge = clamp(Math.min(
      seg(px,70*S,110*S), 1-seg(px,W-224*S,W-184*S),
      seg(py,430*S,470*S), 1-seg(py,1240*S,1280*S)
    ));
    const opacity = appear * routeFade * historyFade * edge;
    m.group.visible = opacity > 0.001 && history < 1 && pz > -1 && pz < 1;
    if (!m.group.visible) continue;
    const scale = appear * (1 - 0.32*final) * (1 - 0.15*history);
    m.group.scale.setScalar(scale);
    m.material.opacity = opacity * (1-0.25*final);
    m.material.color.setHex(m.color).lerp(new THREE.Color(C.ivory),final);
    m.material.emissive.setHex(m.color).lerp(new THREE.Color(C.ivory),final);
    m.material.emissiveIntensity = 0.55*(1-final);
    m.ringMaterial.opacity = 0.72*opacity*(1-final);
    m.shadow.material.opacity = 0.48*opacity;
    const p = seg(t,m.start+0.20,m.start+1.8);
    m.pulse.visible = p > 0 && p < 1 && final < 0.5;
    m.pulse.scale.setScalar(1+p*2.2);
    m.pulseMaterial.opacity = (1-p)*0.55*appear;

    const a = t >= m.start+0.15 && t <= m.labelEnd ? 1-final : 0;
    if (a <= 0.001) continue;
    const anchor = m.anchor.clone();
    anchor.y += m.id === 'normandia' ? 0.02 : 0.46;
    let [x,y,z] = screen(anchor);
    if (m.id === 'normandia') y += 30*S;
    if (z < -1 || z > 1) continue;
    const [dx,dy] = m.offset;
    const lx = clamp(x+dx*S,70*S,W-184*S), ly = clamp(y+dy*S,540*S,1280*S);
    const size = 30, spacing = 1.5;
    const width = textWidth(m.label,`600 ${size*S}px Barlow`,spacing*S);
    const boxW = width+38*S, boxH = 52*S;
    const left = clamp(lx-boxW/2,64*S,W-boxW-184*S), top = ly-boxH/2;
    const alpha = a*edge;
    g.save(); g.globalAlpha = alpha;
    g.strokeStyle = m.color === C.red ? C.redCss : C.amberCss; g.lineWidth = 1.5*S;
    g.beginPath(); g.moveTo(x,y); g.lineTo(lx,ly); g.stroke();
    g.fillStyle = m.overSea ? 'rgba(11,31,46,.84)' : 'rgba(245,239,230,.88)';
    roundedRect(left,top,boxW,boxH,7*S); g.fill();
    g.fillStyle = m.color === C.red ? C.redCss : C.amberCss; g.fillRect(left,top,4*S,boxH);
    g.restore();
    drawText(`label-${m.id}`,m.label,left+17*S,ly,{size,weight:600,color:m.overSea?C.ivoryCss:C.slateCss,alpha,spacing});
  }
}
function routeState(r, i, t) {
  const lateFade = 1 - 0.88*seg(t,LS('08_europa'),LS('08_europa',3.5));
  const endFade = 1 - seg(t,LS('10_memoria',-0.663),LS('10_memoria',0.437));
  const reveal = eo(seg(t,r.start,r.start+r.duration)) * (r.length+0.12);
  const nextStart = i + 1 < routes.length ? routes[i+1].start-0.35 : LS('08_europa',-0.35);
  const historyFade = 1 - 0.85*seg(t,nextStart,nextStart+0.35);
  const opacity = seg(t,r.start,r.start+0.25) * lateFade * endFade * historyFade;
  return { reveal, opacity };
}
function drawRoutes(t) {
  for (let i = 0; i < routes.length; i++) {
    const r = routes[i], state = routeState(r,i,t);
    for (const mesh of [r.casing,r.core]) {
      mesh.u.reveal.value = state.reveal;
      mesh.u.opacity.value = state.opacity * (mesh === r.casing ? 0.86 : 1.0);
      mesh.u.time.value = t;
    }
  }
}
function drawRouteArrows(t) {
  for (let i = 0; i < routes.length; i++) {
    const r = routes[i], state = routeState(r,i,t);
    if (state.opacity < 0.12 || state.reveal < r.arrowFraction*r.length) continue;
    const index = Math.max(1,Math.min(r.points.length-2,Math.floor(r.arrowFraction*(r.points.length-1))));
    const point = r.points[index];
    const tangent = r.points[index+1].clone().sub(r.points[index-1]).normalize();
    const [x,y,z] = screen(point);
    const [x2,y2] = screen(point.clone().add(tangent.multiplyScalar(0.25)));
    if (z < -1 || z > 1 || x < 20*S || x > W-20*S || y < 250*S || y > 1450*S) continue;
    const angle = Math.atan2(y2-y,x2-x), size = 16*S;
    g.save(); g.translate(x,y); g.rotate(angle); g.globalAlpha = Math.min(1,state.opacity*1.25);
    g.beginPath(); g.moveTo(size,0); g.lineTo(-size*0.78,size*0.64); g.lineTo(-size*0.78,-size*0.64); g.closePath();
    g.fillStyle = state.opacity > 0.45 ? C.amberCss : `#${r.color.toString(16).padStart(6,'0')}`;
    g.fill(); g.strokeStyle = C.deepCss; g.lineWidth = 4*S; g.stroke(); g.restore();
  }
}
function drawNorthArrow(t) {
  const alpha = seg(t,LS('02_expansion',-0.20),LS('02_expansion',0.30)) * (1-seg(t,LS('10_memoria')-0.10,LS('10_memoria',0.103)));
  if (alpha <= 0.001) return;
  const a = geo(18,50,0.2), b = geo(18,51,0.2);
  const [x1,y1] = screen(a), [x2,y2] = screen(b);
  const angle = Math.atan2(y2-y1,x2-x1), size = 15*S;
  g.save(); g.translate(880*S,450*S); g.rotate(angle); g.globalAlpha = alpha*0.85;
  g.beginPath(); g.moveTo(size,0); g.lineTo(-size*0.72,size*0.58); g.lineTo(-size*0.72,-size*0.58); g.closePath();
  g.fillStyle = C.ivoryCss; g.fill(); g.strokeStyle = C.deepCss; g.lineWidth = 3*S; g.stroke(); g.restore();
  drawText('north-arrow','N',880*S,486*S,{size:20,align:'center',alpha:alpha*0.85,pass:true});
}
function drawMemorialLights(t) {
  const finalStart = LS('10_memoria',0.103), pacificStart = LS('09_pacifico',-0.05);
  const appear = seg(t,pacificStart,pacificStart+0.25);
  const alpha = appear * (0.50 + 0.50*seg(t,finalStart+0.2,finalStart+1.0));
  if (alpha <= 0.001) return;
  const y = 1640*S, x0 = 184*S, x1 = 896*S;
  g.save();
  g.globalAlpha = alpha*0.38; g.strokeStyle = C.amberCss; g.lineWidth = 1.4*S;
  g.beginPath(); g.moveTo(x0,y); g.lineTo(x1,y); g.stroke();
  for (let i = 0; i < 11; i++) {
    const a = appear*alpha;
    const x = lerp(x0,x1,i/10);
    g.globalAlpha = a*0.88; g.fillStyle = C.ivoryCss;
    g.beginPath(); g.arc(x,y,3.4*S,0,Math.PI*2); g.fill();
    g.globalAlpha = a*0.42; g.fillRect(x-0.7*S,y-13*S,1.4*S,9*S);
  }
  g.restore();
}
function drawCaptions(t) {
  if (!CAPTIONS) return;
  const cue = film.cues.find(c => t >= c.t0 && t <= c.t1);
  const floor = g.createLinearGradient(0,H-700*S,0,H);
  floor.addColorStop(0,'rgba(11,31,46,0)'); floor.addColorStop(1,'rgba(11,31,46,.46)');
  g.fillStyle = floor; g.fillRect(0,H-700*S,W,700*S);
  if (!cue) return;
  const alpha = env(t,cue.t0,cue.t1,0.12,0.15);
  const lines = cue.text.split('\n');
  const fontSize = 46, lineHeight = 54;
  const boxH = (lines.length*lineHeight+34)*S;
  const boxY = H-440*S-boxH;
  const widths = lines.map(line => textWidth(line,`600 ${fontSize*S}px Barlow`,0));
  const boxW = Math.min(712*S,Math.max(...widths)+76*S);
  const boxX = 184*S;
  g.save(); g.globalAlpha = alpha*0.90; g.fillStyle = C.deepCss;
  roundedRect(boxX,boxY,boxW,boxH,10*S); g.fill();
  g.fillStyle = C.amberCss; g.fillRect(boxX,boxY,5*S,boxH); g.restore();
  lines.forEach((line,i) => drawText(`caption-${cue.id}-${i}`,line,boxX+boxW/2,boxY+(25+i*lineHeight)*S,
    {size:fontSize,weight:600,align:'center',alpha,spacing:0}));
}
function drawCredits() {
  drawText('credits','Natural Earth · AWS/Mapzen · USGS · NOAA · Copernicus · rutas esquemáticas · relieve ×12',64*S,1850*S,
    {size:18,weight:400,color:C.ivoryCss,alpha:0.72,spacing:0.4,pass:true});
}
function frame(t) {
  t = clamp(Number(t) || 0,0,film.duration);
  TX = [];
  const d = setCamera(t);
  drawRoutes(t);
  drawMarkersAndLabels(t); // Pose every 3D marker at t before the WebGL render.
  post.dof.focus = d;
  post.composer.render();
  TX = [];
  g.clearRect(0,0,W,H);
  drawTopAndYear(t);
  drawNorthArrow(t);
  drawRouteArrows(t);
  drawMarkersAndLabels(t); // Project the same posed anchors into the crisp overlay.
  drawCaptions(t);
  drawMemorialLights(t);
  drawCredits();
}

window.DUR = film.duration;
window.render = frame;
window.TEXTS = t => { frame(t); return TX.map(o => ({...o})); };
window.ANCHORS = t => {
  frame(t);
  return markers.map(m => ({ id:m.id, screen:screen(m.anchor), visible:m.group.visible,
    opacity:m.material.opacity, label:m.label }));
};
window.ROUTE_CHECK = {
  routes: routes.map(r => {
    const index = Math.max(1,Math.min(r.points.length-2,Math.floor(r.arrowFraction*(r.points.length-1))));
    return { id:r.id, start:r.points[0].toArray(), end:r.points[r.points.length-1].toArray(),
      startTime:r.start, duration:r.duration,
      arrowTangent:r.points[index+1].clone().sub(r.points[index-1]).toArray() };
  }),
  markers: Object.fromEntries(markers.map(m => [m.id,{ anchor:m.anchor.toArray(), start:m.start, fullyVisible:m.start+0.35 }]))
};
window.EV = [
  {t:0,type:'air'},
  ...routes.map(r => ({t:r.start,type:'route',id:r.id})),
  ...markers.map(m => ({t:m.start,type:'marker',id:m.id})),
  ...film.lines.map(l => ({t:l.start,type:'voice',id:l.id,end:l.end})),
  {t:LS('05_estados_unidos',-0.06),type:'context',id:'us'},
  {t:LS('09_pacifico',-0.05),type:'context',id:'pacific'},
  {t:LS('10_memoria',0.103),type:'context',id:'memorial'},
  {t:LS('10_memoria',-0.2),type:'memory'}
];
await renderer.compileAsync(scene,camera);
frame(0);
window.READY = true;
