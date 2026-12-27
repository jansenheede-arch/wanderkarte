/* Flott: drehbare 3D-Trainerin. Wird erst geladen, wenn eine Übung sie braucht.
   Figur und Bewegungen liegen in 3d/ (eigenes kompaktes Format, Koordinaten in Metern, z zeigt nach oben, -y nach vorn). */
import * as T from './vendor/three.min.js';

const PI = Math.PI, klemm = (x, a, b) => Math.min(b, Math.max(a, x)), glatt = (a, b, x) => { x = klemm((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const V = (x, y, z) => new T.Vector3(x, y, z);
const holen = async u => { const r = await fetch(u); if (!r.ok) throw Error(u + ' ' + r.status); const b = await r.arrayBuffer(), n = new Uint32Array(b, 0, 1)[0]; return [JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), b, 4 + n]; };
const zufall = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
let eine = null;                       // es gibt genau eine Bühne, sie zieht von Fenster zu Fenster um

/* ---------- Raum ---------- */
function leinwand(b, h, malen) { const c = document.createElement('canvas'); c.width = b; c.height = h; malen(c.getContext('2d'), b, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
function verbinden(liste) {            // viele kleine Körper zu einem Netz, spart Zeichenaufrufe
  const P = [], N = [], I = []; let n = 0;
  for (const [g, m] of liste) { const q = g.clone().applyMatrix4(m); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (const i of q.index.array) I.push(i + n); n += q.attributes.position.count; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); g.setIndex(I); return g;
}
const kiste = (x, y, z, a, b, c) => [new T.BoxGeometry(a, b, c), new T.Matrix4().makeTranslation(x, y, z)];
function rolle(a, b, r, n = 18) { const d = b.clone().sub(a), l = d.length(); return [new T.CylinderGeometry(r, r, l, n), new T.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))]; }
function raum() {
  const g = new T.Group(), R = 6.4, H = 3.3, stoff = (c, r = .7, x = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, ...x });
  const holz = leinwand(1024, 1024, (c, b, h) => { for (let y = 0; y < 8; y++) { let x = -zufall() * 400; while (x < b) { const l = 380 + zufall() * 300, t = zufall(); c.fillStyle = `rgb(${200 + t * 16},${172 + t * 16},${146 + t * 14})`; c.fillRect(x, y * 128, l, 128); for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(110,70,35,${.03 + zufall() * .06})`; c.fillRect(x + zufall() * l * .5, y * 128 + zufall() * 128, l * (.3 + zufall() * .5), 1 + zufall() * 3); } c.fillStyle = 'rgba(85,55,30,.55)'; c.fillRect(x, y * 128, 2, 128); x += l; } c.fillRect(0, y * 128, b, 2); } });
  holz.wrapS = holz.wrapT = T.RepeatWrapping; holz.repeat.set(6, 12);
  const boden = new T.Mesh(new T.PlaneGeometry(2 * R, 2 * R), new T.MeshStandardMaterial({ map: holz, roughness: .42, envMapIntensity: .7 })); boden.receiveShadow = true; g.add(boden);
  const aussen = leinwand(1024, 512, (c, b, h) => { let v = c.createLinearGradient(0, 0, 0, h); [[0, '#a9cbe8'], [.42, '#dcebf5'], [.52, '#eef4f2'], [.56, '#a9c48f'], [.75, '#86ad63'], [1, '#7ba356']].forEach(([p, f]) => v.addColorStop(p, f)); c.fillStyle = v; c.fillRect(0, 0, b, h); c.filter = 'blur(9px)'; for (let i = 0; i < 90; i++) { const x = zufall() * b, r = 14 + zufall() * 34; c.fillStyle = `rgba(${70 + zufall() * 40},${110 + zufall() * 40},${60 + zufall() * 30},.55)`; for (const o of [0, -b, b]) { c.beginPath(); c.ellipse(x + o, h * .57 - r * .3, r, r * .8, 0, 0, 7); c.fill(); } } });
  const him = new T.Mesh(new T.CylinderGeometry(14, 14, 16, 40, 1, true).rotateX(PI / 2), new T.MeshBasicMaterial({ map: aussen, side: T.BackSide, toneMapped: false })); him.position.z = 1.2; g.add(him);
  const weiss = [], dunkel = [], hell = [];
  // Fensterfronten hinten und links, geschlossene Wände vorn und rechts
  for (const [w, fenster] of [[0, 1], [PI / 2, 1], [PI, 0], [-PI / 2, 0]]) {
    const D = new T.Matrix4().makeRotationZ(w), setze = (l, k) => l.push([k[0], D.clone().multiply(k[1])]);
    if (fenster) { setze(weiss, kiste(0, R, .18, 2 * R, .12, .36)); setze(weiss, kiste(0, R, H - .12, 2 * R, .12, .24)); for (let i = -3; i <= 3; i++) setze(dunkel, kiste(i * R / 3, R - .02, H / 2 + .1, .06, .08, H - .5)); for (const z of [.39, 2.25, H - .27]) setze(dunkel, kiste(0, R - .02, z, 2 * R, .08, .06)); }
    else { setze(weiss, kiste(0, R, H / 2, 2 * R, .12, H)); setze(dunkel, kiste(0, R - .07, .05, 2 * R, .02, .1)); for (let i = 0; i < 34; i++) setze(hell, kiste(-R + .9 + i * .25, R - .08, 1.65, .05, .04, 3.1)); }
  }
  g.add(new T.Mesh(verbinden(weiss), stoff('#ece7e1', .9)), new T.Mesh(verbinden(dunkel), stoff('#26282b', .5)), new T.Mesh(verbinden(hell), stoff('#c39a6d', .6)));
  const decke = new T.Mesh(new T.PlaneGeometry(2 * R, 2 * R).rotateX(PI), stoff('#f4f1ec', 1, { emissive: '#f4f1ec', emissiveIntensity: .25 })); decke.position.z = H; g.add(decke);
  const lampen = []; for (const x of [-2.4, 0, 2.4]) lampen.push(kiste(x, 0, H - .02, .18, 7, .03)); g.add(new T.Mesh(verbinden(lampen), new T.MeshBasicMaterial({ color: '#fff' })));
  // Langhantelständer vor allen Wänden
  const eisen = [], stahl = [], schwarz = [], rosa = [];
  for (const [w, x0] of [[0, -2.7], [0, 2.7], [PI / 2, 0], [PI, -2.4], [PI, 2.2], [-PI / 2, .4]]) {
    const D = new T.Matrix4().makeRotationZ(w).multiply(new T.Matrix4().makeTranslation(x0, R - .75, 0)), setze = (l, k) => l.push([k[0], D.clone().multiply(k[1])]);
    for (const s of [-1, 1]) { setze(eisen, kiste(s * .56, .16, .95, .07, .07, 1.9)); setze(eisen, kiste(s * .56, 0, .035, .08, .8, .07)); } setze(eisen, kiste(0, .16, 1.86, 1.12, .07, .07));
    [.62, 1.02, 1.42].forEach((z, i) => { setze(stahl, rolle(V(-.98, 0, z), V(.98, 0, z), .014, 10)); for (const s of [-1, 1]) { setze(eisen, kiste(s * .56, .07, z - .03, .05, .16, .03)); setze(i % 2 ? rosa : schwarz, rolle(V(s * .70, 0, z), V(s * .745, 0, z), i === 1 ? .17 : .2, 26)); setze(i % 2 ? schwarz : rosa, rolle(V(s * .75, 0, z), V(s * .785, 0, z), .13, 26)); } });
  }
  for (const [l, m] of [[eisen, stoff('#1d1f22', .45)], [stahl, stoff('#c3c6ca', .25, { metalness: 1 })], [schwarz, stoff('#1a1a1c', .6)], [rosa, stoff('#c96a86', .55)]]) { const o = new T.Mesh(verbinden(l), m); o.castShadow = false; g.add(o); }
  return g;
}
function umgebung(r) {                 // weiches Licht aus Fenstern und Deckenleuchten
  const s = new T.Scene(), f = (c, w, h, d, p, k = 1) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.copy(p); s.add(m); };
  s.add(new T.Mesh(new T.BoxGeometry(10.4, 10.4, 3.3), new T.MeshBasicMaterial({ color: '#88868a', side: T.BackSide }))); f('#b39c86', 10, 10, .02, V(0, 0, -1.6), .7); f('#eef4ff', 9.6, .02, 2.2, V(0, 5, .3), 3.6); f('#eef4ff', .02, 9.6, 2.2, V(-5, 0, .3), 3); for (const x of [-2.4, 0, 2.4]) f('#fff7ec', .3, 5.6, .02, V(x, 0, 1.6), 9);
  f('#fff4e6', 2.4, .02, 1.6, V(1.6, -5, .6), 2.2);
  const p = new T.PMREMGenerator(r), t = p.fromScene(s, .035).texture; p.dispose(); return t;
}

/* ---------- Figur ---------- */
const NASS_KOPF = 'uniform float uNass,uStirn;uniform sampler2D tNass;varying vec3 vRuhe;\n';
/* Beide Trainerinnen teilen sich Grundnetz und Bewegungen. Form, Haut, Gesicht, Haare und Kleiderfarben liegen je Person in eins.bin und zwei.bin */
function figur([k, buf, ab], tex, zwei) {
  const g = new T.Group(), feld = (A, o, n) => new A(buf.slice(ab + o, ab + o + n * A.BYTES_PER_ELEMENT)), kno = k.knochen.map(n => { const b = new T.Bone(); b.name = n; return b; }), rest = k.rest.map(m => new T.Matrix4().fromArray(m)), basis = [];
  kno.forEach((b, i) => { const e = k.eltern[i], m = e < 0 ? rest[i].clone() : rest[e].clone().invert().multiply(rest[i]), p = V(), q = new T.Quaternion(), s = V(); m.decompose(p, q, s); b.position.copy(p); b.quaternion.copy(q); basis.push(q); (e < 0 ? g : kno[e]).add(b); });
  const skelett = new T.Skeleton(kno, rest.map(m => m.clone().invert())), uni = { uNass: { value: 0 }, uStirn: { value: 0 }, tNass: { value: tex.nass }, uGrund: { value: V(.0185, .050, .064) } }, netze = {};
  for (const t of k.teile) {
    const G = new T.BufferGeometry(), P = feld(Uint16Array, t.P, t.n * 3), p = new Float32Array(t.n * 3); for (let i = 0; i < p.length; i++) p[i] = t.min[i % 3] + P[i] / 65535 * (t.max[i % 3] - t.min[i % 3]);
    { const o = zwei[0].teile[t.name]; if (o != null) { const d = new Int16Array(zwei[1].slice(zwei[2] + o, zwei[2] + o + t.n * 6)); for (let i = 0; i < d.length; i++) p[i] += d[i] / 1e6; } }
    G.setAttribute('position', new T.BufferAttribute(p, 3)); G.setAttribute('normal', new T.BufferAttribute(zwei[0].normal?.[t.name] != null ? new Int8Array(zwei[1].slice(zwei[2] + zwei[0].normal[t.name], zwei[2] + zwei[0].normal[t.name] + t.n * 3)) : feld(Int8Array, t.N, t.n * 3), 3, true)); G.setAttribute('skinIndex', new T.BufferAttribute(feld(Uint8Array, t.J, t.n * 4), 4)); G.setAttribute('skinWeight', new T.BufferAttribute(feld(Uint8Array, t.W, t.n * 4), 4, true)); G.setIndex(new T.BufferAttribute(feld(Uint16Array, t.X, t.m), 1));
    if (t.U != null) G.setAttribute('uv', new T.BufferAttribute(feld(Uint16Array, t.U, t.n * 2), 2, true));
    if (t.C != null) G.setAttribute('color', new T.BufferAttribute(Float32Array.from(feld(Uint8Array, t.C, t.n * 3), v => (v / 255) ** 2.2), 3));
    if (t.S != null) for (const [n, k] of [['saum', 'S'], ['nahtA', 'D1'], ['nahtB', 'D2'], ['nahtK', 'K']]) G.setAttribute(n, new T.BufferAttribute(t[k] != null ? feld(Int8Array, t[k], t.n) : new Int8Array(t.n).fill(127), 1, true));
    let m;
    if (t.name === 'Human') {
      m = new T.MeshPhysicalMaterial({ name: 'Haut', map: tex.haut, normalMap: tex.relief, normalScale: new T.Vector2(1.1, 1.1), roughness: .55, clearcoat: 1, clearcoatRoughness: .22, specularIntensity: .75, color: '#ffffff' });
      m.onBeforeCompile = s => { Object.assign(s.uniforms, uni, { tGes: { value: tex.gesicht }, uTon2: { value: V(...zwei[0].ton) }, uEck: { value: zwei[0].rechteck } }); s.vertexShader = 'varying vec3 vRuhe;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRuhe=position;');
        s.fragmentShader = 'uniform sampler2D tGes;uniform vec3 uTon2;uniform vec4 uEck;' + NASS_KOPF + s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(vRuhe.z>1.62&&vRuhe.y<-.05)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.07,.05),smoothstep(5.,8.,diffuseColor.r/max(diffuseColor.g,.004)));float augW=step(1.63,vRuhe.z)*step(vRuhe.z,1.676)*step(vRuhe.y,-.05)*step(abs(vRuhe.x),.06);' + ('diffuseColor.rgb*=uTon2;{vec2 g=(vMapUv-uEck.xy)/(uEck.zw-uEck.xy);if(vRuhe.z>1.45&&g.x>.004&&g.y>.004&&g.x<.996&&g.y<.996)diffuseColor.rgb=texture2D(tGes,g).rgb;}diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.20,.17),augW*smoothstep(2.9,4.2,diffuseColor.r/max(diffuseColor.g,.004)));') + 'float nassHier=mix(uNass,uStirn,smoothstep(1.52,1.60,vRuhe.z));float nassBild=texture2D(tNass,vMapUv).r;roughnessFactor=mix(.60,clamp(nassBild*.95+.06,.16,.6),nassHier);diffuseColor.rgb=pow(diffuseColor.rgb,vec3(.90,.92,.92))*mix(1.,.94,nassHier);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=nassHier*(1.-smoothstep(.2,.5,nassBild))*.55;')
          .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{float r_=1.-saturate(dot(geometryNormal,geometryViewDir));reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.20,.055,.025)*r_*r_;}'); };
      m.customProgramCacheKey = () => 'haut';
    } else if (t.name === 'Top' || t.name === 'Leggings') {
      m = new T.MeshStandardMaterial({ roughness: .66, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
      // Abstände zu Saum und Nähten in Schritten von 0,05 mm: so bleiben die Kanten auch aus der Nähe scharf
      const kf = zwei[0].farben, grund = { value: V(...(t.name === 'Top' ? kf.top : kf.hose)) }, zier = { value: t.name === 'Top' ? 0 : kf.naht };
      m.onBeforeCompile = s => { s.uniforms.uGrund = grund; s.uniforms.uZier = zier; s.uniforms.tStoff = { value: tex.stoff }; s.uniforms.uNass = uni.uNass; s.vertexShader = 'attribute float saum,nahtA,nahtB,nahtK;varying vec4 vNaht;varying vec3 vRuhe;varying float vVorn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvNaht=vec4(saum,nahtA,nahtB,nahtK)*6.35;vRuhe=position;vVorn=-normal.y;');
        s.fragmentShader = 'varying vec4 vNaht;varying vec3 vRuhe;varying float vVorn;uniform sampler2D tStoff;uniform vec3 uGrund;uniform float uNass,uZier;\nfloat naht(float d,float b){float w=fwidth(d)*.7+.05;return 1.-smoothstep(b-w,b+w,abs(d));}\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif(vNaht.x<0.)discard;vec3 st=uGrund;{float w=smoothstep(1.34,1.44,vRuhe.z)+smoothstep(1.20,1.14,vRuhe.z)*.8+.25*sin(vRuhe.x*41.+3.*sin(vRuhe.z*33.))*sin(vRuhe.z*47.);st*=1.-.20*uNass*smoothstep(.1,.9,w);}st=mix(st,st*.6,naht(vNaht.x-5.,.9)*.7);st=mix(st,st*.4,max(naht(vNaht.y,1.),naht(vNaht.z,.8))*.75);st=mix(st,vec3(.745,.117,.102),naht(vNaht.w,2.6)*uZier*(1.-step(.9,vRuhe.z)*step(vRuhe.y,.02)));{vec2 g=vec2(vRuhe.x/.48+.5,(1.54-vRuhe.z)/.76);float w=max(smoothstep(.02,.42,vVorn),step(1.43,vRuhe.z)*smoothstep(-.45,-.2,vVorn))*step(.0,g.y)*step(g.y,1.);st=mix(st,texture2D(tStoff,g).rgb,w);}diffuseColor.rgb=st;'); };
      m.customProgramCacheKey = () => 'stoff';
    } else if (t.name === 'Schuhe') m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .55 });
    else if (t.name.includes('poly')) m = new T.MeshPhysicalMaterial({ map: tex.auge, color: '#d8d2cd', roughness: .6, specularIntensity: .25, clearcoat: .05, clearcoatRoughness: .06, envMapIntensity: .1 });
    else m = new T.MeshBasicMaterial({ map: tex.wimpern, transparent: true, alphaTest: .12, side: T.DoubleSide, depthWrite: false, color: '#1a100c' });
    const n = new T.SkinnedMesh(G, m); n.bind(skelett, new T.Matrix4()); n.frustumCulled = false; n.castShadow = !t.name.includes('eyelash'); n.receiveShadow = true; netze[t.name] = n; g.add(n);
  }
  return { g, kno, basis, skelett, uni, netze, name: Object.fromEntries(k.knochen.map((n, i) => [n, i])), restKopf: rest[k.knochen.indexOf('head')] };
}
function schmuck(F) {                   // Creolen am Kopfknochen, Lage aus der Ohrfläche gemessen; Armband am rechten Handgelenk
  const P = F.netze.Human.geometry.attributes.position.array, K = F.kno[F.name.head], um = F.restKopf.clone().invert(), m = new T.MeshStandardMaterial({ color: '#bdbcbe', metalness: 1, roughness: .28 }), r = .013, pt = [];
  for (const s of [-1, 1]) { let b = 9, o = null; for (let i = 0; i < P.length; i += 3) { const d = Math.abs(P[i + 2] - 1.592) + Math.abs(P[i + 1] + .02) * .6 - Math.abs(P[i]) * 1.2 + (P[i] * s < .05 || P[i] * s > .095 || P[i + 2] < 1.57 ? 9 : 0); if (d < b) { b = d; o = V(P[i], P[i + 1], P[i + 2]); } }
    const ri = []; for (let i = 0; i < 22; i++) { const w = i / 22 * 2 * PI, q = j => V(o.x + s * .002, o.y + Math.sin(j) * r, o.z - r + Math.cos(j) * r); ri.push(rolle(q(w), q(w + 2 * PI / 22), .0011, 6)); } const g = new T.Mesh(verbinden(ri), m); g.applyMatrix4(um); K.add(g); }
  const h = F.kno[F.name['wrist.R']], e = F.skelett.boneInverses[F.name['wrist.R']], u = V().setFromMatrixPosition(e.clone().invert()), v = V().setFromMatrixPosition(F.skelett.boneInverses[F.name['lowerarm01.R']].clone().invert()), ax = u.clone().sub(v).normalize(), o = u.clone().addScaledVector(ax, -.012), a = V(0, 0, 1).cross(ax).normalize(), c = ax.clone().cross(a), rad = new Array(24).fill(0);
  for (let i = 0; i < P.length; i += 3) { const d = V(P[i], P[i + 1], P[i + 2]).sub(o), l = d.dot(ax); if (Math.abs(l) > .009 || d.length() > .05) continue; const x = d.dot(a), y = d.dot(c); rad[(Math.round(Math.atan2(y, x) / (2 * PI) * 24) + 24) % 24] = Math.max(rad[(Math.round(Math.atan2(y, x) / (2 * PI) * 24) + 24) % 24], Math.hypot(x, y)); }
  const mx = Math.max(...rad) || .026, rr = rad.map((x, i) => Math.max(x, rad[(i + 1) % 24], rad[(i + 23) % 24], mx * .72) + .0012), pk = i => { const w = i / 24 * 2 * PI, q = rr[(i + 24) % 24]; return o.clone().addScaledVector(a, Math.cos(w) * q).addScaledVector(c, Math.sin(w) * q); };
  const band = new T.Mesh(verbinden(rr.map((_, i) => rolle(pk(i), pk(i + 1), .0009, 5))), m); band.applyMatrix4(e); h.add(band);
}
/* Schweißperlen haften an festen Hautstellen; jede erscheint ab ihrer eigenen Schwelle */
function perlen(F, n = 1500) {
  const G = F.netze.Human.geometry, P = G.attributes.position.array, X = G.index.array, J = G.attributes.skinIndex.array, W = G.attributes.skinWeight.array, m = X.length / 3, sum = new Float32Array(m); let s = 0; const a = V(), b = V(), c = V(), N = V();
  const nah = (x, z, px, pz, r) => Math.hypot(x - px, z - pz) < r;
  for (let i = 0; i < m; i++) {
    a.fromArray(P, X[3 * i] * 3); b.fromArray(P, X[3 * i + 1] * 3); c.fromArray(P, X[3 * i + 2] * 3); const x = Math.abs(a.x + b.x + c.x) / 3, y = (a.y + b.y + c.y) / 3, z = (a.z + b.z + c.z) / 3, fl = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
    let g = .12; if (z > 1.40) g = .7; if (z > 1.52 && y < -.05) g = .14; if (z > 1.645 && y < -.07) g = 1.5; if (z > 1.60 && x > .052 && y < -.04) g = 1.6; if (z > 1.05 && z < 1.22 && x < .16) g = 1.6; if (z > .35 && z < .8) g = .4; if (y < -.05 && (nah(x, z, .032, 1.628, .021) || nah(x, z, 0, 1.56, .023))) g = 0; if (z > 1.70 || (z > 1.5 && y > -.06) || z < .12 || x > .47) g = 0;
    s += fl * g; sum[i] = s;
  }
  const RI = 6, o = { p: [], n: [], m: [], j: [], w: [], s: [], i: [] };
  for (let d = 0; d < n; d++) {
    const r = zufall() * s; let lo = 0, hi = m - 1; while (lo < hi) { const q = (lo + hi) >> 1; sum[q] < r ? lo = q + 1 : hi = q; }
    const v = [0, 1, 2].map(q => X[3 * lo + q]); a.fromArray(P, v[0] * 3); b.fromArray(P, v[1] * 3); c.fromArray(P, v[2] * 3); N.copy(b).sub(a).cross(c.clone().sub(a)).normalize(); let u = zufall(), w = zufall(); if (u + w > 1) { u = 1 - u; w = 1 - w; }
    const p = a.clone().add(b.clone().sub(a).multiplyScalar(u)).add(c.clone().sub(a).multiplyScalar(w)), kopf = p.z > 1.5, auf = V(0, 0, 1).addScaledVector(N, -N.z); if (auf.length() < .05) auf.set(1, 0, 0); auf.normalize(); const quer = N.clone().cross(auf), ra = (kopf ? .00095 : .0014) * Math.exp((zufall() + zufall() - 1) * .8), lang = zufall() < .14 ? 2 + zufall() * 3 : 1.1, k = 1 - u - w > .34 ? 0 : u > w ? 1 : 2, z0 = o.p.length / 3, sch = .22 + .78 * zufall();
    for (let i = 0; i <= RI; i++) { const t = i / RI * 2 * PI, q = i === RI ? p.clone().addScaledVector(N, ra * .62) : p.clone().addScaledVector(quer, ra * Math.cos(t)).addScaledVector(auf, ra * lang * Math.sin(t)), nn = i === RI ? N : N.clone().multiplyScalar(.35).addScaledVector(quer, Math.cos(t)).addScaledVector(auf, Math.sin(t)).normalize(); o.p.push(q.x, q.y, q.z); o.n.push(nn.x, nn.y, nn.z); o.m.push(p.x, p.y, p.z); o.s.push(sch, kopf ? 1 : 0); for (let e = 0; e < 4; e++) { o.j.push(J[v[k] * 4 + e]); o.w.push(W[v[k] * 4 + e] / 255); } }
    for (let i = 0; i < RI; i++) o.i.push(z0 + i, z0 + (i + 1) % RI, z0 + RI);
  }
  const g = new T.BufferGeometry(), f = (n, l, k) => g.setAttribute(n, new T.BufferAttribute(new Float32Array(l), k)); f('position', o.p, 3); f('normal', o.n, 3); f('mitte', o.m, 3); f('schwelle', o.s, 2); f('skinWeight', o.w, 4); g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(o.j), 4)); g.setIndex(o.i);
  const ma = new T.MeshStandardMaterial({ color: '#cfc4bb', roughness: .06, transparent: true, depthWrite: false, side: T.DoubleSide, envMapIntensity: 1.6 });
  ma.onBeforeCompile = q => { Object.assign(q.uniforms, F.uni); q.vertexShader = 'uniform float uNass,uStirn;attribute vec3 mitte;attribute vec2 schwelle;\n' + q.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=mix(mitte,position,smoothstep(schwelle.x-.04,schwelle.x+.1,mix(uNass,uStirn,schwelle.y)));'); q.fragmentShader = q.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\nvec3 glanz=reflectedLight.directSpecular+reflectedLight.indirectSpecular;gl_FragColor=vec4(glanz+vec3(.10,.07,.05),clamp(.10+dot(glanz,vec3(.55)),0.,.92));'); };
  const M = new T.SkinnedMesh(g, ma); M.bind(F.skelett, new T.Matrix4()); M.frustumCulled = false; M.renderOrder = 2; F.g.add(M); return M;
}
/* Haare: oben folgen sie dem Kopf (A), weiter unten hängen sie senkrecht (B); am Boden breiten sie sich aus */
const HAAR_V = `
attribute vec3 aA,aB,tA,tB;attribute vec4 dat;attribute vec2 zuf;uniform mat3 uR,uY;uniform vec3 uT,uMitte;uniform float uA0,uBreit,uVoll;
varying vec3 vT,vP,vN;varying float vH,vS,vL,vO,vZ;
void main(){
  float fu=mix(1.,uVoll,smoothstep(.06,.45,dat.y));vec3 sc=vec3(fu,fu,1.),Q=uR*(aA*sc)+uY*(aB*sc)+uT,t=uR*tA+uY*tB;float bo=.012+.022*zuf.x*zuf.x,un=max(0.,bo-Q.z);
  if(un>0.){float aw=atan(Q.y-uMitte.y,Q.x-uMitte.x),w=aw+(zuf.y-.5)*.9;if(uA0>-9.){float d=aw-uA0;d=atan(sin(d),cos(d));w=uA0+d*.55+(zuf.y-.5)*.9;}w+=.5*sin(un*38.+zuf.y*6.3);Q.xy+=un*.8*vec2(cos(w),sin(w));Q.z=bo;t=vec3(cos(w),sin(w),0.);}
  vec4 mv=modelViewMatrix*vec4(Q,1.);vec3 tv=normalize((modelViewMatrix*vec4(t,0.)).xyz),sv=normalize(cross(tv,-normalize(mv.xyz)));
  float b=uBreit*dat.w*(dat.y<.14?.45+dat.y*3.9:1.)*(1.-.75*smoothstep(.72,1.,dat.y));mv.xyz+=sv*b*(dat.x*2.-1.);
  vT=tv;vP=mv.xyz;vN=normalize((modelViewMatrix*vec4(Q-uMitte,0.)).xyz);vH=dat.z;vS=dat.x;vL=dat.y;vO=zuf.x;vZ=zuf.y;gl_Position=projectionMatrix*mv;}`;
const HAAR_F = `
uniform vec3 uL1,uL2,uF1,uF2,uHim,uTon;uniform float uNass;varying vec3 vT,vP,vN;varying float vH,vS,vL,vO,vZ;
float h1(float x){return fract(sin(x*127.1)*43758.5453);}
float r1(float x){float i=floor(x),f=fract(x);return mix(h1(i),h1(i+1.),f*f*(3.-2.*f));}
vec3 gold(float h){vec3 a=vec3(.045,.017,.006),b=vec3(.25,.112,.035),c=vec3(.66,.38,.13),d=vec3(.96,.72,.36);return h<.36?mix(a,b,clamp((h-.02)/.34,0.,1.)):h<.68?mix(b,c,(h-.36)/.32):mix(c,d,clamp((h-.68)/.29,0.,1.));}
vec2 kk(vec3 t,vec3 l,vec3 v,float s,float e){vec3 h=normalize(l+v);float d=dot(normalize(t+s*vN),h);float si=sqrt(max(0.,1.-d*d));return vec2(sqrt(max(0.,1.-pow(dot(t,l),2.))),pow(si,e));}
void main(){
  float x=vS*7.+vZ*91.,f=r1(x+vL*1.5),k=r1(x*2.3+7.);float rand=smoothstep(0.,.16,vS)*smoothstep(0.,.16,1.-vS);
  float al=rand*smoothstep(.12+.5*smoothstep(.55,1.,vL),.32+.5*smoothstep(.55,1.,vL),k+.12)*smoothstep(-.01,.022,vL+(k-.5)*.02);if(al<.08)discard;
  vec3 v=normalize(-vP),t=normalize(vT);float h=clamp(.10+vH*.92+(f-.5)*.22,0.,1.);vec3 c=gold(h)*uTon;float tief=mix(.6,1.,vO);
  vec2 a=kk(t,uL1,v,.06+(f-.5)*.12,70.),b=kk(t,uL1,v,-.10,18.),e=kk(t,uL2,v,.05,30.);
  float w1=.25+.75*smoothstep(-.35,.6,dot(vN,uL1)),w2=.3+.7*smoothstep(-.5,.6,dot(vN,uL2));
  vec3 o=c*(uF1*a.x*w1*.66+uF2*e.x*w2*.6+uHim*(.75+.25*vN.y))*tief;
  o+=(uF1*(a.y*.09*w1*vec3(1.,.9,.7)+b.y*.15*w1*(c*.7+.12))+uF2*e.y*.10*w2)*tief*tief*(.6+.8*f);
  gl_FragColor=vec4(o,al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
function haare(h, buf, ab, uL) {
  const n = h.n, m = h.m, P = new Uint16Array(buf.slice(ab + h.P, ab + h.P + n * m * 6)), G = new Uint8Array(buf, ab + h.G, n * m), q = (i, k) => h.min[k] + P[i * 3 + k] / 65535 * (h.max[k] - h.min[k]);
  const N = n * m * 2, A = new Float32Array(N * 3), B = new Float32Array(N * 3), tA = new Int8Array(N * 3), tB = new Int8Array(N * 3), D = new Float32Array(N * 4), Z = new Float32Array(N * 2), I = new Uint32Array(n * (m - 1) * 6), zelle = new Float32Array(32 * 24), ze = (x, y, z) => klemm(Math.floor((Math.atan2(y + .02, x) / PI + 1) * 16), 0, 31) * 24 + klemm(Math.floor((z - 1.15) / .7 * 24), 0, 23), rad = (x, y, z) => z > 1.68 ? Math.hypot(x, y + .02, (z - 1.6) * .8) : Math.hypot(x, y + .02);
  for (let i = 0; i < n * m; i++) { const x = q(i, 0), y = q(i, 1), z = q(i, 2), c = ze(x, y, z); zelle[c] = Math.max(zelle[c], rad(x, y, z)); }
  for (let s = 0; s < n; s++) {
    const a = [q(s * m, 0), q(s * m, 1), q(s * m, 2)], b = [0, 0, 0], z1 = zufall(), z2 = zufall(), br = .7 + zufall() * .7;
    for (let j = 0; j < m; j++) {
      const i = s * m + j, nx = Math.min(j + 1, m - 1), vo = nx - 1; let g = 0; const d = [0, 1, 2].map(k => q(s * m + nx, k) - q(s * m + vo, k)), x = klemm((1.60 - q(s * m + nx, 2)) / .16, 0, 1); g = x * x * (3 - 2 * x);
      if (j) for (let k = 0; k < 3; k++) { const dd = q(i, k) - q(i - 1, k); a[k] += dd * (1 - g); b[k] += dd * g; }
      const l = Math.hypot(...d) || 1, tief = glatt(-.045, -.002, rad(q(i, 0), q(i, 1), q(i, 2)) - zelle[ze(q(i, 0), q(i, 1), q(i, 2))]);
      for (let e = 0; e < 2; e++) { const v = i * 2 + e; for (let k = 0; k < 3; k++) { A[v * 3 + k] = a[k]; B[v * 3 + k] = b[k]; tA[v * 3 + k] = d[k] / l * (1 - g) * 127; tB[v * 3 + k] = d[k] / l * g * 127; } D[v * 4] = e; D[v * 4 + 1] = j / (m - 1); D[v * 4 + 2] = G[i] / 255; D[v * 4 + 3] = br; Z[v * 2] = tief; Z[v * 2 + 1] = z2; }
      if (j < m - 1) { const o = (s * (m - 1) + j) * 6, v = i * 2; I.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], o); }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(A, 3)); g.setAttribute('aA', new T.BufferAttribute(A, 3)); g.setAttribute('aB', new T.BufferAttribute(B, 3)); g.setAttribute('tA', new T.BufferAttribute(tA, 3, true)); g.setAttribute('tB', new T.BufferAttribute(tB, 3, true)); g.setAttribute('dat', new T.BufferAttribute(D, 4)); g.setAttribute('zuf', new T.BufferAttribute(Z, 2)); g.setIndex(new T.BufferAttribute(I, 1));
  const u = { uR: { value: new T.Matrix3() }, uY: { value: new T.Matrix3() }, uT: { value: V() }, uMitte: { value: V() }, uA0: { value: -10 }, uBreit: { value: .0021 }, uVoll: { value: 1 }, uTon: { value: V(1, 1, 1) }, uNass: { value: 0 }, ...uL };
  const M = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, vertexShader: HAAR_V, fragmentShader: HAAR_F, side: T.DoubleSide, alphaToCoverage: true })); M.frustumCulled = false; M.userData = { u, voll: I.length, M0i: new T.Matrix4().fromArray(h.M0inv) }; return M;
}

/* ---------- Bühne ---------- */
const STOFF = { Holz: ['#ad8b6c', .5], Polster: ['#313134', .55], Rahmen: ['#404043', .4], Weiss: ['#e0dfdd', .6], HantelRosa: ['#cd7093', .45], Stahl: ['#cecfd1', .25, 1] };
async function bauen() {
  const c = document.createElement('canvas'), r = new T.WebGLRenderer({ canvas: c, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = T.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  c.tabIndex = 0; c.setAttribute('role', 'img');
  const lade = (u, s = true, dreh = false) => new T.TextureLoader().loadAsync('3d/' + u).then(t => { if (s) t.colorSpace = T.SRGBColorSpace; t.flipY = dreh; t.anisotropy = 4; return t; });
  const [f, f1, f2, gesicht1, gesicht2, haut1, haut2, stoff1, stoff2, relief, nass, auge, wimpern] = await Promise.all([holen('3d/figur.bin'), holen('3d/eins.bin'), holen('3d/zwei.bin'), lade('gesicht1.jpg'), lade('gesicht2.jpg'), lade('haut1.jpg'), lade('haut2.jpg'), lade('stoff1.jpg'), lade('stoff2.jpg'), lade('relief.jpg', false), lade('nass.jpg', false), lade('auge.jpg', true, true), lade('wimpern.png', true, true)]);
  const S = new T.Scene(), welt = new T.Group(); welt.rotation.x = -PI / 2; S.add(welt); S.environment = umgebung(r); S.environmentIntensity = .8; S.environmentRotation.x = 0; const zimmer = raum(); welt.add(zimmer);
  const F = figur(f, { haut: haut1, stoff: stoff1, relief, nass, auge, wimpern, gesicht: gesicht1 }, f1), dreh = new T.Group(); dreh.add(F.g); welt.add(dreh); perlen(F); schmuck(F);
  const L1 = new T.DirectionalLight('#fff6ea', 2.7), L2 = new T.DirectionalLight('#dfeaff', 1.1); L1.position.set(-2.2, 4.2, 3.2); L2.position.set(2.5, 3, -3.2); L1.castShadow = true; L1.shadow.mapSize.set(2048, 2048); Object.assign(L1.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.2, near: .5, far: 10 }); L1.shadow.bias = -.0004; L1.shadow.normalBias = .012; L1.shadow.radius = 5; S.add(L1, L1.target, L2); S.add(new T.HemisphereLight('#ffffff', '#cbb9a8', .75));
  const uL = { uL1: { value: V() }, uL2: { value: V() }, uF1: { value: new T.Color('#fff3e2').multiplyScalar(1.15) }, uF2: { value: new T.Color('#dfeaff').multiplyScalar(.7) }, uHim: { value: new T.Color(.42, .42, .45) } }, H = haare(f1[0].haar, f1[1], f1[2], uL); dreh.add(H);
  const F2 = figur(f, { haut: haut2, stoff: stoff2, relief, nass, auge, wimpern, gesicht: gesicht2 }, f2), zwei = new T.Group(); zwei.rotation.z = PI; zwei.add(F2.g); dreh.add(zwei); perlen(F2, 1100); schmuck(F2);
  const H2 = haare(f2[0].haar, f2[1], f2[2], uL); for (const [h, k] of [[H, f1], [H2, f2]]) { h.userData.u.uTon.value.set(...k[0].haar.ton); h.userData.u.uBreit.value = k[0].haar.breit; } zwei.add(H2);
  const matte = new T.Mesh(new T.BoxGeometry(.68, 1.95, .008), new T.MeshStandardMaterial({ color: '#2a2a2d', roughness: .85 })); matte.position.z = .004; matte.receiveShadow = true; dreh.add(matte);
  const st = Object.fromEntries(Object.entries(STOFF).map(([n, [f, r, m = 0]]) => [n, new T.MeshStandardMaterial({ color: f, roughness: r, metalness: m })])), geraet = new T.Group(), geraet2 = new T.Group(), matte2 = matte.clone(); dreh.add(geraet); zwei.add(geraet2, matte2);
  const cam = new T.PerspectiveCamera(34.5, 1, .08, 40);
  const L3 = new T.DirectionalLight('#ffffff', .85); S.add(L3, L3.target);
  return { zimmer, L3, c, r, S, F, H, F2, H2, zwei, geraet2, matte2, dreh, matte, st, geraet, cam, L1, L2, uL };
}
const bewegungen = new Map();
const lade = id => { if (!bewegungen.has(id)) bewegungen.set(id, holen(`3d/b/${id}.bin`).then(([k, b, o]) => ({ ...k, q: new Int16Array(b.slice(o)) })).catch(e => { bewegungen.delete(id); throw e; })); return bewegungen.get(id); };

class Buehne {
  constructor(t) {
    Object.assign(this, t); this.az = .8; this.hoch = .15; this.ab = 3.7; this.ziel = V(0, 0, .9); this.w = { az: .8, hoch: .15, ab: 3.7, ziel: V(0, 0, .9) }; this.t = 0; this.tempo = 1; this.laeuft = true; this.sicht = true; this.spiegel = 1; this.misch = 1; this.alt = this.F.kno.map(() => new T.Quaternion()); this.altO = new Float32Array(7); this.jetzt = this.F.kno.map(() => new T.Quaternion()); this.o = new Float32Array(7); this.nass = 0; this.minuten = () => 0; this.schweiss = true; this.trocken = 0; this.paar = true; this.dt = []; this.bild = this.bild.bind(this);
    this.gesten(); this.ro = new ResizeObserver(() => this.groesse()); this.io = new IntersectionObserver(e => { this.sichtbar = e.at(-1).isIntersecting; this.weiter(); }); this.io.observe(this.c); document.addEventListener('visibilitychange', () => this.weiter());
  }
  /* ---- Bewegung ---- */
  async uebung(id, spiegel = false, sofort = false) {
    const b = await lade(id); this.wunsch = b; const s = spiegel ? -1 : 1, neu = (this.wischt?.b || this.b)?.id !== b.id || s !== this.spiegel; if (!neu) return; this.wischt = null; const erst = !this.b;
    if (!erst && !sofort) this.halten(); this.spiegel = s; this.dreh.scale.x = s; this.setze(b); if (erst || sofort) this.misch = 1; this.ansicht('start', erst);
  }
  halten() { this.jetzt.forEach((q, i) => this.alt[i].copy(q)); this.altO.set(this.o); this.misch = 0; }
  setze(b) {
    this.b = b; this.t = 0; const n = b.n, f = [], [v, h] = b.halt; if (b.art === 'zy') this.dauer = n; else { this.v = v; this.h = h; this.dauer = v + n - 1 + h + n - 1; } this.matte.visible = !!b.matte; if (b.matte) { this.matte.position.set(b.matte[0], b.matte[1], .004); this.matte.rotation.z = b.matte[2] ? PI / 2 : 0; }
    this.matte2.visible = this.matte.visible; this.matte2.position.copy(this.matte.position); this.matte2.rotation.copy(this.matte.rotation);
    for (const o of [...this.geraet.children]) { this.geraet.remove(o); o.geometry.dispose(); } this.geraet2.clear(); if (!this.wischt || b === this.wischt.b) this.aufstellen(b);
    this.teile = []; for (const t of b.fest) this.teil(t); if (b.geh) for (let i = 0; i < b.geh[0].length; i++) this.teile.push([this.teil(b.geh[0][i]), i]);
  }
  /* Die zweite steht um 180 Grad gedreht daneben: von einer sieht man links, von der anderen rechts, von einer hinten, von der anderen vorn */
  aufstellen(b) {
    const breit = Math.max(0, ...[...b.fest, ...(b.geh?.[0] || [])].map(t => t[0] === 'k' ? t[2][0] : 0)), boden = !!b.matte && b.ziel[2] < .62, a = b.cam[0] * PI / 180, r = boden ? (b.matte?.[2] ? [0, 1] : [1, 0]) : breit > .8 ? [1, 0] : [Math.cos(a), -Math.sin(a)];
    if (!b.platz) {                       // Platzbedarf über den ganzen Ablauf messen, damit sich beide nie berühren
      const { t, misch, paar } = this, p = V(); let lo = 9, hi = -9; this.teile = []; this.misch = 1; this.paar = false; const w = (x, y) => { const d = x * r[0] + y * r[1]; lo = Math.min(lo, d); hi = Math.max(hi, d); };
      for (let i = 0; i < 9; i++) { this.t = (b.art === 'zy' ? i / 9 * b.n : this.v + i / 8 * (b.n - 1)) / b.fps; this.pose(0); for (const k of this.F.kno) { this.dreh.worldToLocal(k.getWorldPosition(p)); w(p.x, p.y); } }
      for (const g of [...b.fest, ...(b.geh?.flat() || [])]) if (g[0] === 'k') for (const q of [-.5, .5]) for (const u of [-.5, .5]) w(g[1][0] + q * g[2][0], g[1][1] + u * g[2][1]); else { w(...g[1]); w(...g[2]); }
      Object.assign(this, { t, misch, paar }); b.platz = [lo, hi];
    }
    const m = b.ziel[0] * r[0] + b.ziel[1] * r[1], halb = Math.max(boden ? .62 : .5, b.platz[1] - m + .14); this.versatz = [r[0] * halb, r[1] * halb]; this.boden = boden; this.breit = breit > .8;
    this.weit = Math.min(5.7, Math.max(boden || this.breit ? b.ab * 1.12 + (halb - .5) * 1.1 : b.ab * 1.06, (halb + m - b.platz[0] + .16) * Math.abs(r[0] * Math.cos(a) - r[1] * Math.sin(a)) / .31)); const cx = b.ziel[0] + this.versatz[0], cy = b.ziel[1] + this.versatz[1]; this.zwei.position.set(2 * cx, 2 * cy, 0); this.zwei.visible = this.paar;
  }
  zuZweit(an) { this.paar = an; this.zwei.visible = an; if (this.b) this.ansicht('start'); }
  teil(t) { const k = t[0] === 'k', g = k ? new T.BoxGeometry(1, 1, 1) : new T.CylinderGeometry(t[3], t[3], 1, t[4]), m = new T.Mesh(t[4] === 6 && !k ? g.toNonIndexed() : g, this.st[t.at(-1)] || this.st.Weiss); if (t[4] === 6 && !k) m.geometry.computeVertexNormals(); m.castShadow = m.receiveShadow = true; this.geraet.add(m); this.legen(m, t); m.userData.z = m.clone(); this.geraet2.add(m.userData.z); return m; }
  legen(m, t, u = t, f = 0) { const x = i => t[i].map((v, k) => v + (u[i][k] - v) * f); if (t[0] === 'k') { m.position.fromArray(x(1)); m.scale.fromArray(x(2)); if (t.length > 4) m.rotation.x = t[3] + (u[3] - t[3]) * f; } else { const a = V(...x(1)), b = V(...x(2)), d = b.clone().sub(a); m.position.copy(a).add(b).multiplyScalar(.5); m.scale.set(1, d.length(), 1); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); } }
  stelle() {                            // Stelle im Ablauf als Bildnummer mit Nachkommastellen
    const b = this.b, n = b.n; let x = this.t * b.fps % this.dauer; if (b.art === 'zy') return x; if (x < this.v) return 0; x -= this.v; if (x < n - 1) return x; x -= n - 1; if (x < this.h) return n - 1; x -= this.h; return n - 1 - x;
  }
  pose(dt) {
    const b = this.b, F = this.F, x = this.stelle(), i = Math.min(b.n - 1, Math.floor(x)), j = b.art === 'zy' ? (i + 1) % b.n : Math.min(b.n - 1, i + 1), f = x - i, nv = b.va.length, a = new T.Quaternion(), c = new T.Quaternion(); if (this.misch < 1) this.misch = Math.min(1, this.misch + dt / .55); const g = glatt(0, 1, this.misch);
    F.kno.forEach((k, n) => { const r = b.ruhe[n]; this.jetzt[n].set(r[1], r[2], r[3], r[0]); });
    b.va.forEach((n, k) => { const p = (i * nv + k) * 4, q = (j * nv + k) * 4, z = b.q; a.set(z[p + 1], z[p + 2], z[p + 3], z[p]).normalize(); c.set(z[q + 1], z[q + 2], z[q + 3], z[q]).normalize(); this.jetzt[n].copy(a).slerp(c, f); });
    const A = b.ort[i], B = b.ort[j], s = A[3] * B[3] + A[4] * B[4] + A[5] * B[5] + A[6] * B[6] < 0 ? -1 : 1; for (let k = 0; k < 7; k++) this.o[k] = A[k] + (B[k] * (k > 2 ? s : 1) - A[k]) * f;
    if (g < 1) { this.jetzt.forEach((q, n) => { a.copy(this.alt[n]).slerp(q, g); q.copy(a); }); a.set(this.altO[4], this.altO[5], this.altO[6], this.altO[3]).normalize().slerp(c.set(this.o[4], this.o[5], this.o[6], this.o[3]).normalize(), g); for (let k = 0; k < 3; k++) this.o[k] = this.altO[k] + (this.o[k] - this.altO[k]) * g; this.o[3] = a.w; this.o[4] = a.x; this.o[5] = a.y; this.o[6] = a.z; }
    F.kno.forEach((k, n) => k.quaternion.multiplyQuaternions(F.basis[n], this.jetzt[n])); F.g.position.fromArray(this.o); F.g.quaternion.set(this.o[4], this.o[5], this.o[6], this.o[3]).normalize();
    for (const [m, k] of this.teile) { this.legen(m, b.geh[i][k], b.geh[j][k], f); const z = m.userData.z; z.position.copy(m.position); z.scale.copy(m.scale); z.quaternion.copy(m.quaternion); } this.geraet.visible = this.geraet2.visible = g > .5;
    this.dreh.updateMatrixWorld(true); this.haar(F, this.H, this.dreh);
    if (this.paar) { const G = this.F2; G.kno.forEach((k, n) => k.quaternion.copy(F.kno[n].quaternion)); G.g.position.copy(F.g.position); G.g.quaternion.copy(F.g.quaternion); this.zwei.updateMatrixWorld(true); this.haar(G, this.H2, this.zwei); }
  }
  haar(F, H, gr) {
    const u = H.userData.u, kopf = F.kno[F.name.head], M = gr.matrixWorld.clone().invert().multiply(kopf.matrixWorld).multiply(F.restKopf.clone().invert()), D = M.multiply(H.userData.M0i), R = u.uR.value.setFromMatrix4(D); u.uT.value.setFromMatrixPosition(D);
    const v = V(0, -1, 0).applyMatrix3(R), g = Math.hypot(v.x, v.y) > .3 ? Math.atan2(v.x, -v.y) : 0, c = Math.cos(g), s = Math.sin(g); u.uY.value.set(c, -s, 0, s, c, 0, 0, 0, 1); u.uMitte.value.set(0, -.02, 1.62).applyMatrix4(D); const o = V(0, 0, 1).applyMatrix3(R); u.uA0.value = Math.hypot(o.x, o.y) > .3 ? Math.atan2(o.y, o.x) : -10;
  }
  /* ---- Schweiß: steigt mit den Minuten; nach dem Abwischen ist das Gesicht kurz trockener ---- */
  feucht(dt) { const m = this.minuten(), z = this.schweiss ? .06 + .94 * (1 - Math.exp(-Math.max(0, m) / 7)) : 0; this.nass += (z - this.nass) * Math.min(1, dt * 1.5); this.trocken = Math.max(0, this.trocken - dt / 50); this.F.uni.uNass.value = this.nass; this.F.uni.uStirn.value = this.nass * (1 - .8 * this.trocken); this.F2.uni.uNass.value = this.nass; this.F2.uni.uStirn.value = this.F.uni.uStirn.value; }
  async wischen(danach) { if (this.wischt || !this.schweiss || this.nass < .12) return; try { const w = await lade('wischen'), b = this.b; if (!b || this.wischt) return; this.uhr = 0; this.wischt = { b, t: this.t }; this.halten(); this.setze(w); } catch (e) { console.warn(e); } }
  /* ---- Kamera ---- */
  ansicht(n, sofort) {
    const b = this.b, w = this.w; if (!b) return; const p = this.paar, v = p ? this.versatz : [0, 0], z = V((b.ziel[0] + v[0]) * this.spiegel, b.ziel[1] + v[1], b.ziel[2]), a0 = b.cam[0] * PI / 180 * this.spiegel, ab = p ? this.weit : b.ab; this.start = { ziel: z, ab }; this.zimmer.position.set(z.x, z.y, 0);
    if (n === 'start') { w.az = a0; w.hoch = Math.asin(klemm((Math.max(.45, b.cam[1]) - z.z) / b.ab, -.1, .9)); if (p) w.hoch = Math.max(this.boden ? .42 : this.breit ? .32 : -1, w.hoch); w.ab = ab; w.ziel.copy(z); }
    else { const nah = 2 * PI, zu = { vorn: 0, seite: PI / 2 * (Math.sin(a0) < 0 ? -1 : 1), hinten: PI, oben: w.az }[n]; w.az = zu + Math.round((w.az - zu) / nah) * nah; w.hoch = n === 'oben' ? 1.45 : p ? .3 : .12; w.ab = Math.min(5.7, Math.max(ab, w.ab)); w.ziel.copy(z); }
    if (sofort) { this.az = w.az; this.hoch = w.hoch; this.ab = w.ab; this.ziel.copy(w.ziel); } this.weiter();
  }
  zoom(f) { this.w.ab = klemm(this.w.ab * f, .7, 5.7); this.weiter(); }
  naeher(x, y) {                         // Doppeltipp: den angetippten Körperteil heranholen, noch einmal: zurück
    if (this.w.ab < this.start.ab * .7) { this.w.ab = this.start.ab; this.w.ziel.copy(this.start.ziel); return this.weiter(); }
    const r = this.c.getBoundingClientRect(), px = (x - r.left) / r.width * 2 - 1, py = 1 - (y - r.top) / r.height * 2, p = V(), wp = V(); let best = 9; for (const k of this.paar ? [...this.F.kno, ...this.F2.kno] : this.F.kno) { k.getWorldPosition(p); const q = p.clone().project(this.cam), d = Math.hypot(q.x - px, q.y - py) + Math.max(0, q.z - .9) * .1; if (d < best) { best = d; wp.copy(p); } } if (best > .25) return;
    this.w.ziel.set(wp.x, -wp.z, wp.y); this.w.ab = Math.max(1.1, this.start.ab * .42); this.weiter();
  }
  gesten() {
    const c = this.c, F = new Map(); let weite = 0, mitte = 0, tipp = 0, bewegt = 0; c.style.touchAction = 'none';
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); F.set(e.pointerId, [e.clientX, e.clientY]); weite = 0; bewegt = 0; this.schwung = 0; });
    c.addEventListener('pointermove', e => { const a = F.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; F.set(e.pointerId, [e.clientX, e.clientY]); bewegt += Math.abs(dx) + Math.abs(dy); const br = c.clientWidth || 300, w = this.w;
      if (F.size === 1) { w.az -= dx / br * 4.4; w.hoch = klemm(w.hoch + dy / br * 2.4, -.12, 1.5); this.schwung = -dx / br * 4.4; }
      else { const [p, q] = [...F.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]), m = (p[1] + q[1]) / 2; if (weite) { w.ab = klemm(w.ab * weite / d, .7, 5.7); w.ziel.z = klemm(w.ziel.z + (m - mitte) / br * w.ab * .6, .1, 1.8); } weite = d; mitte = m; } this.weiter(); });
    const los = e => { if (!F.delete(e.pointerId)) return; weite = 0; if (e.type === 'pointerup' && bewegt < 8 && !F.size) { const j = performance.now(); if (j - tipp < 330) { this.naeher(e.clientX, e.clientY); tipp = 0; } else tipp = j; } };
    c.addEventListener('pointerup', los); c.addEventListener('pointercancel', los); c.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * .0012)); }, { passive: false });
    c.addEventListener('keydown', e => { const w = this.w, k = { ArrowLeft: () => w.az += .2, ArrowRight: () => w.az -= .2, ArrowUp: () => w.hoch = Math.min(1.5, w.hoch + .12), ArrowDown: () => w.hoch = Math.max(-.12, w.hoch - .12), '+': () => this.zoom(.85), '-': () => this.zoom(1.18) }[e.key]; if (k) { e.preventDefault(); k(); this.weiter(); } });
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); this.verloren?.(); });
  }
  kamera(dt) {
    const w = this.w, f = 1 - Math.exp(-dt * 11); this.az += (w.az - this.az) * f; this.hoch += (w.hoch - this.hoch) * f; this.ab += (w.ab - this.ab) * f; this.ziel.lerp(w.ziel, f);
    const enge = klemm(this.c.clientWidth / (this.c.clientHeight || 1), .3, 1), ab = Math.min(6, this.ab / Math.max(.62, enge)), ch = Math.cos(this.hoch), z = this.ziel, x = z.x - Math.sin(this.az) * ch * ab, y = z.y - Math.cos(this.az) * ch * ab, h = Math.min(3.1, Math.max(.07, z.z + Math.sin(this.hoch) * ab));
    this.cam.position.set(x, h, -y); this.cam.lookAt(z.x, z.z, -z.y); this.L3.position.copy(this.cam.position); this.L3.target.position.set(z.x, z.z, -z.y); this.L3.target.updateMatrixWorld(); this.cam.updateMatrixWorld(); const V3 = this.cam.matrixWorldInverse; this.uL.uL1.value.copy(this.L1.position).normalize().transformDirection(V3); this.uL.uL2.value.copy(this.L2.position).normalize().transformDirection(V3); this.L1.target.position.set(z.x, .6, -z.y); this.L1.position.set(z.x - 2.2, 4.2, -z.y + 3.2);
    return Math.abs(w.az - this.az) + Math.abs(w.hoch - this.hoch) + Math.abs(w.ab - this.ab) + this.ziel.distanceTo(w.ziel) > .002;
  }
  /* ---- Bildtakt ---- */
  groesse() { const e = this.c.parentElement; if (!e) return; const b = e.clientWidth, h = e.clientHeight; if (!b || !h) return; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.spar ? 1.25 : 2)); this.r.setSize(b, h, false); this.cam.aspect = b / h; this.cam.updateProjectionMatrix(); this.weiter(); }
  weiter() { if (!this.raf && this.sichtbar !== false && !document.hidden && this.c.isConnected && this.b) { if (performance.now() - (this.letzt || 0) > 200) this.letzt = 0; this.raf = requestAnimationFrame(this.bild); } }
  bild(j) {
    this.raf = 0; if (!this.c.isConnected || document.hidden || this.sichtbar === false) return; const roh = this.letzt ? (j - this.letzt) / 1000 : 1 / 60, dt = Math.min(.1, roh); this.letzt = j;
    if (this.laeuft) this.t += dt * (this.wischt ? 1 : this.tempo); if (this.wischt && this.t * this.b.fps > this.dauer * .97) { const { b, t } = this.wischt; this.wischt = null; this.trocken = 1; this.halten(); this.setze(b); this.t = t; }
    this.pose(dt); this.feucht(dt); if (this.laeuft && !this.wischt) { this.uhr = (this.uhr || 0) + dt; if (this.uhr > 45 && this.nass > .3 && this.H.userData.u.uMitte.value.z > 1.45) { this.uhr = 0; this.wischen(); } } const still = !this.kamera(dt); this.r.render(this.S, this.cam); this.nach?.();
    if (!this.spar && this.laeuft && roh < .5) { this.dt.push(roh); if (this.dt.length > 45) { const m = this.dt.sort((a, b) => a - b)[22]; this.dt = []; if (m > .034) { this.spar = true; this.H.geometry.setDrawRange(0, Math.floor(this.H.userData.voll * .55 / 6) * 6); this.H.userData.u.uBreit.value = .0031; this.H2.geometry.setDrawRange(0, Math.floor(this.H2.userData.voll * .35 / 6) * 6); this.H2.userData.u.uBreit.value = .0034; this.L1.shadow.mapSize.set(768, 768); this.L1.shadow.map?.dispose(); this.L1.shadow.map = null; this.groesse(); } } }
    if (this.laeuft || !still || this.misch < 1) { this.raf ||= requestAnimationFrame(this.bild); }
  }
  rein(el) { if (this.c.parentElement !== el) { this.ro.disconnect(); el.prepend(this.c); this.ro.observe(el); } this.sichtbar = true; this.groesse(); }
}
export const kann = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
let baut = null;
export async function trainerin(el, id, { spiegel = false } = {}) {
  if (eine && !eine.c.isConnected && eine.b) eine.rein(el);
  baut ||= bauen().then(t => eine = new Buehne(t)).catch(e => { baut = null; throw e; }); const b = await baut; const kalt = performance.now() - (b.letzt || 0) > 1500; await b.uebung(id, spiegel, kalt); if (el.isConnected) b.rein(el); return b;
}
