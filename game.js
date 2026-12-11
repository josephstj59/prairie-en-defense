/* ============================================================
   PRAIRIE EN DÉFENSE — partie 1/3
   Tower defense 3D low-poly, médiéval et cosy.
   Le joueur dessine son labyrinthe avec des barrières et des tours.
   ============================================================ */

import * as THREE from 'three';

/* ============================================================
   1. CHRONO DU DÉFI
   Il démarre à la première ouverture. On stocke une date de fin
   absolue : fermer le jeu n'arrête donc pas le compte à rebours.
   ============================================================ */
const CLE_CHRONO = 'prairie_defense_echeance';
const DUREE_DEFI = 2 * 60 * 60 * 1000;

function chargerEcheance() {
  let valeur = 0;
  try { valeur = Number(localStorage.getItem(CLE_CHRONO)) || 0; } catch (e) { /* stockage bloqué */ }
  if (!valeur) {
    valeur = Date.now() + DUREE_DEFI;
    try { localStorage.setItem(CLE_CHRONO, String(valeur)); } catch (e) { /* stockage bloqué */ }
  }
  return valeur;
}

function reinitialiserChrono() {
  try { localStorage.setItem(CLE_CHRONO, String(Date.now() + DUREE_DEFI)); } catch (e) { /* rien */ }
}

let echeance = chargerEcheance();

/* ============================================================
   2. DONNÉES DU JEU
   ============================================================ */
const CELLULE = 2;
const COLONNES = 17;
const LIGNES = 13;
const ENTREE = { x: 0, z: 6 };
const SORTIE = { x: 16, z: 6 };
const OR_DEPART = 240;
const VIES_DEPART = 20;
const PRIX_BARRIERE = 10;
const PAUSE_VAGUE = 9;
const BONUS_NIVEAU = 80;

const TOURS = {
  ruche: {
    nom: 'Ruche', icone: '🐝', prix: 80,
    desc: 'Envoie trois abeilles piquer les ennemis proches.',
    portee: 5.5, cadence: 0.9, degats: 6, hauteur: 1.7,
    construire: construireRuche,
  },
  marche: {
    nom: 'Étal de marché', icone: '🪙', prix: 60,
    desc: "Ne tire pas. Rapporte 10 pièces d'or toutes les 5 secondes.",
    revenu: 10, cadence: 5,
    construire: construireMarche,
  },
  guet: {
    nom: 'Tour de guet', icone: '🏹', prix: 110,
    desc: 'Touche tous les ennemis alignés sur une ligne.',
    portee: 8, cadence: 2.2, degats: 9, hauteur: 3.1,
    construire: construireGuet,
  },
  moulin: {
    nom: 'Moulin à vent', icone: '🌬️', prix: 100,
    desc: 'Cadence +33 % et portée +20 % pour les tours voisines.',
    portee: 5, cadence: 0,
    construire: construireMoulin,
  },
  four: {
    nom: 'Four à pain', icone: '🥖', prix: 140,
    desc: 'Lance un pain lourd : dégâts de zone et cratère.',
    portee: 6, cadence: 2.4, degats: 28, hauteur: 1.4,
    construire: construireFour,
  },
  givre: {
    nom: 'Baril de givre', icone: '❄️', prix: 90,
    desc: 'Répand une brume qui ralentit les ennemis qui la traversent.',
    portee: 3.8, cadence: 0,
    construire: construireGivre,
  },
  pilotis: {
    nom: 'Poste sur pilotis', icone: '🎯', prix: 180,
    desc: 'Le plus gros dégât du jeu, sur une seule cible. Cadence lente.',
    portee: 9, cadence: 2.8, degats: 55, hauteur: 3,
    construire: construirePilotis,
  },
  camp: {
    nom: 'Feu de camp', icone: '🔥', prix: 120,
    desc: 'Des braises en cloche brûlent plusieurs ennemis.',
    portee: 5.5, cadence: 1.5, degats: 14, hauteur: 1.1,
    brulure: { dps: 5, duree: 3 },
    construire: construireCamp,
  },
};

const ORDRE_TOURS = ['ruche', 'marche', 'guet', 'moulin', 'four', 'givre', 'pilotis', 'camp'];

const ENNEMIS = {
  poule:   { nom: 'Poule',   hp: 22,  vitesse: 4,   recompense: 5,  fuite: 1, echelle: 0.9,  hauteurBarre: 1.15, construire: construirePoule },
  renard:  { nom: 'Renard',  hp: 38,  vitesse: 3.3, recompense: 7,  fuite: 1, echelle: 1,    hauteurBarre: 1.5,  construire: construireRenard },
  ours:    { nom: 'Ours',    hp: 120, vitesse: 2.2, recompense: 16, fuite: 2, echelle: 1.15, hauteurBarre: 1.9,  construire: construireOurs },
  sapeur:  { nom: 'Sapeur',  hp: 60,  vitesse: 2.7, recompense: 12, fuite: 2, echelle: 1,    hauteurBarre: 1.55, construire: construireSapeur },
  corbeau: { nom: 'Corbeau', hp: 52,  vitesse: 3,   recompense: 9,  fuite: 1, echelle: 1,    hauteurBarre: 1.05, volant: true, construire: construireCorbeau },
};

/* Quatre niveaux enchaînés. Une vague = groupes [type, nombre, intervalle, délai]. */
const NIVEAUX = [
  {
    nom: 'Prairie des Coquelicots',
    vagues: [
      [['poule', 6, 0.9]],
      [['renard', 6, 0.9]],
      [['poule', 8, 0.7], ['renard', 3, 1.6, 3]],
      [['renard', 8, 0.8], ['poule', 6, 0.6, 2]],
      [['ours', 2, 4], ['renard', 8, 0.7]],
      [['ours', 3, 3], ['renard', 10, 0.55], ['poule', 8, 0.5, 4]],
    ],
  },
  {
    nom: 'Bois des Murmures',
    vagues: [
      [['renard', 8, 0.7], ['poule', 8, 0.5]],
      [['ours', 3, 3], ['renard', 8, 0.6]],
      [['sapeur', 4, 1.6], ['poule', 10, 0.5]],
      [['renard', 12, 0.5], ['ours', 2, 4, 2]],
      [['sapeur', 6, 1.2], ['renard', 10, 0.6]],
      [['ours', 5, 2.2], ['poule', 14, 0.4]],
      [['sapeur', 8, 1], ['ours', 4, 2.5], ['renard', 10, 0.5]],
    ],
  },
  {
    nom: 'Verger du Moulin',
    vagues: [
      [['corbeau', 4, 1.5]],
      [['renard', 12, 0.5], ['corbeau', 3, 2, 4]],
      [['ours', 4, 2], ['sapeur', 4, 1.5]],
      [['corbeau', 6, 1.2], ['poule', 14, 0.4]],
      [['renard', 16, 0.4], ['sapeur', 6, 1.2]],
      [['ours', 6, 1.8], ['corbeau', 6, 1]],
      [['sapeur', 10, 0.9], ['renard', 14, 0.45]],
      [['ours', 6, 1.6], ['corbeau', 8, 1], ['sapeur', 6, 1.4]],
    ],
  },
  {
    nom: 'Grande Foire du Château',
    vagues: [
      [['renard', 12, 0.5], ['corbeau', 4, 1.4, 3]],
      [['sapeur', 6, 1.2], ['ours', 4, 2]],
      [['corbeau', 8, 1], ['poule', 16, 0.35]],
      [['sapeur', 8, 1], ['ours', 5, 1.8], ['renard', 12, 0.45]],
      [['corbeau', 10, 0.9], ['sapeur', 6, 1.2], ['renard', 10, 0.5]],
      [['ours', 7, 1.6], ['corbeau', 8, 0.9, 3]],
      [['sapeur', 12, 0.8], ['poule', 20, 0.3], ['renard', 12, 0.5]],
      [['ours', 8, 1.4], ['corbeau', 10, 0.8], ['sapeur', 8, 1]],
      [['ours', 10, 1.2], ['corbeau', 12, 0.7], ['sapeur', 10, 0.9], ['renard', 16, 0.4]],
    ],
  },
];

/* ============================================================
   3. UTILITAIRES ET MATÉRIAUX
   ============================================================ */
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

const cacheMateriaux = new Map();
function mat(couleur) {
  if (!cacheMateriaux.has(couleur)) {
    cacheMateriaux.set(couleur, new THREE.MeshStandardMaterial({
      color: couleur, flatShading: true, roughness: 0.94, metalness: 0,
    }));
  }
  return cacheMateriaux.get(couleur);
}

function matLumineuse(couleur, emissive, intensite = 1) {
  return new THREE.MeshStandardMaterial({
    color: couleur, emissive, emissiveIntensity: intensite,
    flatShading: true, roughness: 0.6, metalness: 0,
  });
}

/* Fabriques de formes. Elles ajoutent la forme au groupe et renvoient le mesh. */
function box(g, w, h, d, couleur, x = 0, y = 0, z = 0, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(couleur));
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

/* Cylindre posé sur sa base (baseY = bas du cylindre). */
function cyl(g, rayonHaut, rayonBas, h, couleur, x = 0, baseY = 0, z = 0, seg = 8) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rayonHaut, rayonBas, h, seg), mat(couleur));
  m.position.set(x, baseY + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

function cone(g, rayon, h, couleur, x = 0, baseY = 0, z = 0, seg = 7) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(rayon, h, seg), mat(couleur));
  m.position.set(x, baseY + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

function ball(g, rayon, couleur, x = 0, y = 0, z = 0, seg = 8) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(rayon, seg, Math.max(4, seg - 2)), mat(couleur));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

/* ============================================================
   4. SCÈNE THREE.JS ET CAMÉRA
   ============================================================ */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#a8dcef');
scene.fog = new THREE.Fog('#a8dcef', 70, 130);

const ciel = new THREE.HemisphereLight('#eaf7ff', '#6f8f4d', 1.15);
scene.add(ciel);

const soleil = new THREE.DirectionalLight('#fff2cf', 2.1);
soleil.position.set(-18, 28, 14);
soleil.castShadow = true;
soleil.shadow.mapSize.set(2048, 2048);
soleil.shadow.camera.left = -27;
soleil.shadow.camera.right = 27;
soleil.shadow.camera.top = 27;
soleil.shadow.camera.bottom = -27;
soleil.shadow.camera.near = 1;
soleil.shadow.camera.far = 90;
soleil.shadow.bias = -0.0007;
scene.add(soleil);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
const cibleCamera = V3(0, 0, 0.5);

/* Cadre toute la prairie, en paysage comme en portrait. */
function ajusterCamera() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  const portrait = aspect < 1.02;
  const dir = portrait ? V3(0.92, 1.15, 0.0001) : V3(0, 1.15, 0.92);
  dir.normalize();
  const demiAngle = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const demiLargeur = portrait ? 14.6 : 18.6;
  const demiHauteur = portrait ? 18.6 : 14.6;
  const distance = Math.max(demiHauteur / demiAngle, demiLargeur / (demiAngle * aspect));
  camera.position.copy(cibleCamera).addScaledVector(dir, distance);
  camera.lookAt(cibleCamera);
  camera.updateProjectionMatrix();
}

function redimensionner() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  ajusterCamera();
}

window.addEventListener('resize', redimensionner);

const planSol = new THREE.Plane(V3(0, 1, 0), 0);
const raycaster = new THREE.Raycaster();
const pointeur = new THREE.Vector2();

function celluleDepuisEvenement(ev) {
  const r = canvas.getBoundingClientRect();
  pointeur.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
  pointeur.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
  raycaster.setFromCamera(pointeur, camera);
  const point = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(planSol, point)) return null;
  const gx = Math.round(point.x / CELLULE + (COLONNES - 1) / 2);
  const gz = Math.round(point.z / CELLULE + (LIGNES - 1) / 2);
  if (gx < 0 || gz < 0 || gx >= COLONNES || gz >= LIGNES) return null;
  return { x: gx, z: gz };
}

/* ============================================================
   5. MODÈLES LOW-POLY
   ============================================================ */

function construireBarriere() {
  const g = new THREE.Group();
  box(g, 0.16, 1.05, 0.16, '#7a4b2a', -0.55, 0.52, 0);
  box(g, 0.16, 1.05, 0.16, '#7a4b2a', 0.55, 0.52, 0);
  box(g, 1.4, 0.16, 0.09, '#a9713f', 0, 0.35, 0);
  box(g, 1.4, 0.16, 0.09, '#b57c45', 0, 0.62, 0.03);
  box(g, 1.4, 0.16, 0.09, '#a9713f', 0, 0.88, 0);
  box(g, 0.22, 0.22, 0.2, '#c9b48f', -0.35, 0.1, 0.28);
  return g;
}

function construireRuche() {
  const g = new THREE.Group();
  cyl(g, 0.12, 0.16, 0.8, '#8a5a33', 0, 0, 0, 6);
  box(g, 0.5, 0.1, 0.5, '#a9713f', 0, 0.85, 0);
  const corps = ball(g, 0.58, '#f0b83f', 0, 1.28, 0, 7);
  corps.scale.set(1, 1.2, 1);
  cyl(g, 0.6, 0.6, 0.07, '#c58f2a', 0, 1.02, 0, 10);
  cyl(g, 0.52, 0.52, 0.07, '#c58f2a', 0, 1.52, 0, 10);
  ball(g, 0.1, '#5a3a1a', 0, 1.05, 0.56, 6);
  cone(g, 0.55, 0.35, '#d9a43a', 0, 1.92, 0, 8);
  const abeilles = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const abeille = ball(abeilles, 0.07, '#ffd23f', Math.cos(a) * 0.85, 1.65 + i * 0.1, Math.sin(a) * 0.85, 5);
    abeille.material = matLumineuse('#ffd23f', '#ffb703', 0.55);
  }
  g.add(abeilles);
  g.userData.abeilles = abeilles;
  return g;
}

function construireMarche() {
  const g = new THREE.Group();
  box(g, 1.5, 0.28, 1.1, '#a9713f', 0, 0.9, 0);
  box(g, 1.35, 0.7, 0.95, '#8a5a33', 0, 0.45, 0);
  for (const [x, z] of [[-0.7, -0.45], [0.7, -0.45], [-0.7, 0.45], [0.7, 0.45]]) {
    cyl(g, 0.06, 0.06, 2, '#7a4b2a', x, 0, z, 5);
  }
  const auvent = new THREE.Group();
  auvent.position.set(0, 1.98, 0);
  auvent.rotation.x = -0.2;
  for (let i = 0; i < 5; i++) {
    box(auvent, 1.78, 0.06, 0.26, i % 2 ? '#f4e3c1' : '#d1543f', 0, 0, -0.52 + i * 0.26);
  }
  g.add(auvent);
  ball(g, 0.11, '#d94a3a', -0.4, 1.12, 0.1, 6);
  ball(g, 0.1, '#e8a03a', -0.15, 1.11, 0.15, 6);
  ball(g, 0.16, '#e08b3a', 0.38, 1.16, 0.05, 6);
  box(g, 0.35, 0.14, 0.2, '#d9a45b', 0.05, 1.1, -0.3, 0.3);
  box(g, 0.4, 0.35, 0.4, '#b98a5a', -0.15, 0.35, 0.52);
  return g;
}

function construireGuet() {
  const g = new THREE.Group();
  cyl(g, 0.6, 0.84, 2.05, '#d8cdb8', 0, 0, 0, 8);
  cyl(g, 0.62, 0.62, 0.12, '#c9bda6', 0, 0.35, 0, 8);
  box(g, 1.75, 0.16, 1.75, '#a9713f', 0, 2.14, 0);
  for (const [x, z] of [[-0.78, -0.78], [0.78, -0.78], [-0.78, 0.78], [0.78, 0.78]]) {
    box(g, 0.2, 0.32, 0.2, '#c9bda6', x, 2.38, z);
  }
  cone(g, 1.12, 0.95, '#cf5b43', 0, 2.52, 0, 8);
  cyl(g, 0.03, 0.03, 0.85, '#6b4a2a', 0, 3.42, 0, 4);
  box(g, 0.55, 0.32, 0.04, '#f2c14e', 0.3, 3.86, 0);
  box(g, 0.14, 0.42, 0.42, '#5a4630', 0, 1.5, 0.62);
  return g;
}

function construireMoulin() {
  const g = new THREE.Group();
  cyl(g, 0.55, 0.76, 2.05, '#e8dcc4', 0, 0, 0, 8);
  cyl(g, 0.62, 0.62, 0.18, '#a9713f', 0, 2.05, 0, 8);
  cone(g, 0.72, 0.6, '#b5573f', 0, 2.23, 0, 8);
  box(g, 0.34, 0.6, 0.12, '#7a4b2a', 0, 0.05, 0.72);
  const pales = new THREE.Group();
  pales.position.set(0, 2.35, 0.68);
  for (let i = 0; i < 4; i++) {
    const bras = new THREE.Group();
    bras.rotation.z = i * Math.PI / 2;
    box(bras, 0.1, 1.55, 0.07, '#a9713f', 0, 0.78, 0);
    box(bras, 0.32, 1.1, 0.04, '#f4e3c1', 0.21, 0.92, 0.02);
    pales.add(bras);
  }
  ball(pales, 0.16, '#6b4a2a', 0, 0, 0, 6);
  g.add(pales);
  g.userData.pales = pales;
  return g;
}

function construireFour() {
  const g = new THREE.Group();
  box(g, 1.5, 0.4, 1.3, '#b98a6a', 0, 0.2, 0);
  const dome = ball(g, 0.72, '#e6d5b8', 0, 0.62, 0, 9);
  dome.scale.set(1.1, 0.9, 1);
  box(g, 0.42, 0.32, 0.1, '#4a2c1c', 0, 0.55, 0.68);
  ball(g, 0.08, '#ff9a3c', 0, 0.52, 0.72, 5).material = matLumineuse('#ff9a3c', '#ff5e00', 1);
  cyl(g, 0.17, 0.22, 0.65, '#c9b19a', 0.45, 1.1, -0.2, 7);
  box(g, 0.55, 0.12, 0.22, '#d9a45b', -0.52, 0.42, 0.62, 0.4);
  return g;
}

function construireGivre() {
  const g = new THREE.Group();
  cyl(g, 0.5, 0.55, 1.2, '#9c6b3f', 0, 0, 0, 10);
  cyl(g, 0.54, 0.54, 0.1, '#5c4630', 0, 0.14, 0, 10);
  cyl(g, 0.54, 0.54, 0.1, '#5c4630', 0, 0.92, 0, 10);
  cyl(g, 0.5, 0.5, 0.08, '#bfe9ff', 0, 1.18, 0, 10);
  for (const [x, y, z] of [[-0.28, 1.2, 0.2], [0.3, 1.25, -0.1], [0.03, 1.3, 0.28]]) {
    const c = cone(g, 0.13, 0.45, '#a8e6ff', x, y, z, 5);
    c.rotation.z = x * 0.4;
    c.material = matLumineuse('#a8e6ff', '#5ec8f0', 0.35);
  }
  const brume = new THREE.Mesh(
    new THREE.CircleGeometry(3.8, 24),
    new THREE.MeshBasicMaterial({ color: '#c9f0ff', transparent: true, opacity: 0.12, depthWrite: false })
  );
  brume.rotation.x = -Math.PI / 2;
  brume.position.y = 0.05;
  g.add(brume);
  g.userData.brume = brume;
  return g;
}

function construirePilotis() {
  const g = new THREE.Group();
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
    cyl(g, 0.07, 0.09, 1.65, '#7a4b2a', x, 0, z, 5);
  }
  box(g, 1.65, 0.18, 1.65, '#a9713f', 0, 1.7, 0);
  for (const [x, z] of [[-0.72, -0.72], [0.72, -0.72], [-0.72, 0.72], [0.72, 0.72]]) {
    box(g, 0.1, 0.55, 0.1, '#8a5a33', x, 2.05, z);
  }
  box(g, 1.5, 0.08, 0.1, '#8a5a33', 0, 2.28, -0.72);
  box(g, 1.5, 0.08, 0.1, '#8a5a33', 0, 2.28, 0.72);
  cone(g, 1.08, 0.7, '#4f7a5a', 0, 2.3, 0, 4);
  cyl(g, 0.03, 0.03, 0.9, '#6b4a2a', 0, 2.95, 0, 4);
  box(g, 0.6, 0.34, 0.04, '#f2c14e', 0.32, 3.4, 0);
  cyl(g, 0.3, 0.36, 0.18, '#7a4b2a', 0, 1.78, 0.1, 7);
  box(g, 1.15, 0.12, 0.14, '#6b4a2a', 0, 2.02, 0.1);
  box(g, 0.1, 0.3, 0.5, '#4a3324', 0, 2.06, 0.12);
  return g;
}

function construireCamp() {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pierre = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), mat('#9a9284'));
    pierre.position.set(Math.cos(a) * 0.72, 0.12, Math.sin(a) * 0.72);
    pierre.rotation.set(a, a * 2, 0);
    pierre.castShadow = true;
    g.add(pierre);
  }
  const b1 = cyl(g, 0.1, 0.12, 0.9, '#7a4b2a', 0, 0.1, 0, 5);
  b1.rotation.z = 1.25;
  const b2 = cyl(g, 0.1, 0.12, 0.9, '#8a5a33', 0, 0.1, 0, 5);
  b2.rotation.z = -1.25;
  b2.rotation.y = 0.7;
  const flammes = new THREE.Group();
  const f1 = cone(flammes, 0.36, 1.05, '#ff8a3c', 0, 0.2, 0, 6);
  f1.material = matLumineuse('#ff8a3c', '#ff5e00', 1.1);
  const f2 = cone(flammes, 0.2, 0.62, '#ffd166', 0.02, 0.24, 0.02, 5);
  f2.material = matLumineuse('#ffd166', '#ffb703', 1.3);
  g.add(flammes);
  g.userData.flammes = flammes;
  ball(g, 0.08, '#ffb703', 0.2, 0.06, 0.15, 5).material = matLumineuse('#ffb703', '#ff5e00', 1);
  return g;
}

function construireRenard() {
  const g = new THREE.Group();
  const orange = '#e8802f';
  const clair = '#f7e6cf';
  const sombre = '#4a2f24';
  box(g, 0.5, 0.44, 0.9, orange, 0, 0.55, 0);
  box(g, 0.42, 0.4, 0.44, orange, 0, 0.8, 0.48);
  box(g, 0.24, 0.2, 0.28, clair, 0, 0.74, 0.72);
  ball(g, 0.06, sombre, 0, 0.78, 0.87, 5);
  cone(g, 0.11, 0.26, '#8a4a22', -0.13, 0.96, 0.44, 4);
  cone(g, 0.11, 0.26, '#8a4a22', 0.13, 0.96, 0.44, 4);
  const queue = cone(g, 0.16, 0.72, orange, 0, 0.6, -0.6, 5);
  queue.rotation.x = -1.15;
  ball(g, 0.1, clair, 0, 0.92, -1.02, 5);
  for (const [x, z] of [[-0.17, 0.3], [0.17, 0.3], [-0.17, -0.3], [0.17, -0.3]]) {
    box(g, 0.12, 0.35, 0.12, sombre, x, 0.18, z);
  }
  return g;
}

function construirePoule() {
  const g = new THREE.Group();
  const blanc = '#f5f0e2';
  const rouge = '#d94a3a';
  const jaune = '#f0a93a';
  const corps = ball(g, 0.34, blanc, 0, 0.46, 0, 7);
  corps.scale.set(1, 0.95, 1.15);
  ball(g, 0.2, blanc, 0, 0.78, 0.2, 7);
  box(g, 0.12, 0.09, 0.18, jaune, 0, 0.75, 0.42);
  cone(g, 0.09, 0.22, rouge, 0, 0.9, 0.2, 4);
  box(g, 0.06, 0.08, 0.12, rouge, 0, 0.68, 0.34);
  const queue = cone(g, 0.14, 0.34, blanc, 0, 0.55, -0.3, 4);
  queue.rotation.x = -1.2;
  box(g, 0.05, 0.3, 0.05, jaune, -0.1, 0.15, 0);
  box(g, 0.05, 0.3, 0.05, jaune, 0.1, 0.15, 0);
  ball(g, 0.035, '#3a2a1c', -0.08, 0.82, 0.33, 4);
  ball(g, 0.035, '#3a2a1c', 0.08, 0.82, 0.33, 4);
  return g;
}

function construireOurs() {
  const g = new THREE.Group();
  const brun = '#8a5a3c';
  const fonce = '#6b4229';
  box(g, 0.8, 0.7, 1.15, brun, 0, 0.7, 0);
  box(g, 0.56, 0.5, 0.56, brun, 0, 1.15, 0.5);
  ball(g, 0.26, '#c9a27a', 0, 1.05, 0.82, 6);
  ball(g, 0.09, fonce, 0, 1.05, 1, 5);
  ball(g, 0.12, fonce, -0.2, 1.44, 0.44, 5);
  ball(g, 0.12, fonce, 0.2, 1.44, 0.44, 5);
  for (const [x, z] of [[-0.27, 0.4], [0.27, 0.4], [-0.27, -0.4], [0.27, -0.4]]) {
    box(g, 0.2, 0.42, 0.2, fonce, x, 0.21, z);
  }
  return g;
}

function construireSapeur() {
  const g = construireRenard();
  cyl(g, 0.22, 0.22, 0.52, '#6b4229', 0, 0.66, -0.12, 7);
  cyl(g, 0.24, 0.24, 0.06, '#3d2a1c', 0, 0.72, -0.12, 7);
  cyl(g, 0.24, 0.24, 0.06, '#3d2a1c', 0, 1.1, -0.12, 7);
  ball(g, 0.07, '#ffb703', 0.1, 1.28, -0.12, 5).material = matLumineuse('#ffb703', '#ff5e00', 1.2);
  return g;
}

function construireCorbeau() {
  const g = new THREE.Group();
  const noir = '#2f2b3a';
  const corps = ball(g, 0.3, noir, 0, 0, 0, 6);
  corps.scale.set(1, 0.8, 1.5);
  ball(g, 0.16, noir, 0, 0.16, 0.4, 6);
  const bec = cone(g, 0.06, 0.22, '#f0a93a', 0, 0.1, 0.5, 4);
  bec.rotation.x = Math.PI / 2;
  const aileG = box(g, 0.5, 0.05, 0.3, '#3b3648', -0.4, 0.06, -0.02);
  const aileD = box(g, 0.5, 0.05, 0.3, '#3b3648', 0.4, 0.06, -0.02);
  box(g, 0.16, 0.05, 0.34, noir, 0, 0.02, -0.5).rotation.x = 0.2;
  g.userData.aileG = aileG;
  g.userData.aileD = aileD;
  return g;
}

function construirePorte(couleurBanniere) {
  const g = new THREE.Group();
  const pierre = '#cfc2ab';
  box(g, 0.6, 2.6, 0.6, pierre, 0, 1.3, -1.25);
  box(g, 0.6, 2.6, 0.6, pierre, 0, 1.3, 1.25);
  box(g, 0.74, 0.42, 3.2, '#b3a68f', 0, 2.75, 0);
  box(g, 0.74, 0.26, 0.5, pierre, 0, 3.03, -1.1);
  box(g, 0.74, 0.26, 0.5, pierre, 0, 3.03, 1.1);
  box(g, 0.08, 0.95, 0.72, couleurBanniere, 0.42, 2.05, 0);
  box(g, 0.06, 0.14, 0.7, '#f2c14e', 0.44, 2.5, 0);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 2.6), mat('#b98a5c'));
  pad.position.y = 0.03;
  pad.receiveShadow = true;
  g.add(pad);
  return g;
}

function construireArbre(echelle = 1) {
  const g = new THREE.Group();
  cyl(g, 0.14, 0.2, 1.1, '#7a5232', 0, 0, 0, 6);
  cone(g, 0.85, 1.5, '#4f8f4a', 0, 1.05, 0, 7);
  cone(g, 0.68, 1.2, '#5aa055', 0, 1.75, 0, 7);
  cone(g, 0.5, 0.9, '#66ad5c', 0, 2.4, 0, 7);
  g.scale.setScalar(echelle);
  return g;
}

function construireBuisson() {
  const g = new THREE.Group();
  ball(g, 0.38, '#5c9c52', -0.22, 0.3, 0.05, 6);
  ball(g, 0.3, '#66ad5c', 0.22, 0.26, -0.05, 6);
  ball(g, 0.26, '#4f8f4a', 0.05, 0.36, 0.22, 6);
  return g;
}

function construireRocher() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), mat('#a8a294'));
  m.position.y = 0.28;
  m.rotation.set(0.4, 0.8, 0.2);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return g;
}

function construireFleur(couleur) {
  const g = new THREE.Group();
  cyl(g, 0.02, 0.02, 0.3, '#5f9447', 0, 0, 0, 4);
  ball(g, 0.06, couleur, 0, 0.34, 0, 5);
  ball(g, 0.025, '#ffd166', 0, 0.37, 0, 4);
  return g;
}

function construireNuage() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: 1, transparent: true, opacity: 0.93 });
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 5), m);
    s.position.set(i * 1.15 - 1.7, Math.sin(i * 1.7) * 0.3, Math.cos(i) * 0.4);
    s.scale.set(1.35, 0.72, 1);
    g.add(s);
  }
  return g;
}

/* ============================================================
   PRAIRIE EN DÉFENSE — partie 2/3
   Grille, chemin, décor, effets, construction, tours.
   ============================================================ */

/* ============================================================
   6. GRILLE ET CHEMIN LE PLUS COURT
   ============================================================ */
const occupation = Array.from({ length: LIGNES }, () => Array(COLONNES).fill(null));
const monde = new THREE.Group();
scene.add(monde);

function celluleVersMonde(x, z) {
  return V3((x - (COLONNES - 1) / 2) * CELLULE, 0, (z - (LIGNES - 1) / 2) * CELLULE);
}

function mondeVersCellule(p) {
  return {
    x: Math.round(p.x / CELLULE + (COLONNES - 1) / 2),
    z: Math.round(p.z / CELLULE + (LIGNES - 1) / 2),
  };
}

/* Parcours en largeur : plus court chemin d'une case à une autre.
   Les tours et les barrières bloquent le passage. */
function chercherChemin(depart, arrivee) {
  const total = COLONNES * LIGNES;
  const precedent = new Int16Array(total).fill(-1);
  const vu = new Uint8Array(total);
  const file = new Int32Array(total);
  let debut = 0;
  let fin = 0;
  const indexDepart = depart.z * COLONNES + depart.x;
  const indexArrivee = arrivee.z * COLONNES + arrivee.x;
  vu[indexDepart] = 1;
  file[fin++] = indexDepart;
  const voisins = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  while (debut < fin) {
    const courant = file[debut++];
    if (courant === indexArrivee) break;
    const cx = courant % COLONNES;
    const cz = (courant - cx) / COLONNES;
    for (let i = 0; i < 4; i++) {
      const nx = cx + voisins[i][0];
      const nz = cz + voisins[i][1];
      if (nx < 0 || nz < 0 || nx >= COLONNES || nz >= LIGNES) continue;
      const ni = nz * COLONNES + nx;
      if (vu[ni] || occupation[nz][nx]) continue;
      vu[ni] = 1;
      precedent[ni] = courant;
      file[fin++] = ni;
    }
  }

  if (!vu[indexArrivee]) return null;

  const chemin = [];
  let courant = indexArrivee;
  while (courant !== -1 && courant !== indexDepart) {
    const cx = courant % COLONNES;
    const cz = (courant - cx) / COLONNES;
    chemin.push({ x: cx, z: cz });
    courant = precedent[courant];
  }
  chemin.push({ x: depart.x, z: depart.z });
  chemin.reverse();
  return chemin;
}

/* Teste si poser une construction fermerait le passage. */
function bloqueraitPassage(gx, gz) {
  occupation[gz][gx] = { type: 'test' };
  const chemin = chercherChemin(ENTREE, SORTIE);
  occupation[gz][gx] = null;
  return !chemin;
}

function caseLibreProche(caseOccupee) {
  for (let rayon = 1; rayon <= 3; rayon++) {
    for (let dz = -rayon; dz <= rayon; dz++) {
      for (let dx = -rayon; dx <= rayon; dx++) {
        const x = caseOccupee.x + dx;
        const z = caseOccupee.z + dz;
        if (x < 0 || z < 0 || x >= COLONNES || z >= LIGNES) continue;
        if (!occupation[z][x]) return { x, z };
      }
    }
  }
  return null;
}

/* Petits points pâles sur le chemin : le joueur voit sa route s'allonger. */
const groupeChemin = new THREE.Group();
scene.add(groupeChemin);
const geoPoint = new THREE.CircleGeometry(0.09, 8);
const matPoint = new THREE.MeshBasicMaterial({ color: '#fff3c9', transparent: true, opacity: 0.55, depthWrite: false });

function rafraichirChemin() {
  while (groupeChemin.children.length) groupeChemin.remove(groupeChemin.children[0]);
  const chemin = chercherChemin(ENTREE, SORTIE);
  const label = document.getElementById('route-label');
  if (!chemin) {
    if (label) label.textContent = 'Route : bloquée';
    return;
  }
  if (label) label.textContent = 'Route : ' + chemin.length + ' cases';
  for (const c of chemin) {
    const p = celluleVersMonde(c.x, c.z);
    const point = new THREE.Mesh(geoPoint, matPoint);
    point.rotation.x = -Math.PI / 2;
    point.position.set(p.x, 0.04, p.z);
    groupeChemin.add(point);
  }
}

/* ============================================================
   7. ÉTAT DU JEU
   ============================================================ */
const state = {
  phase: 'menu',        // menu | playing | paused | niveauTermine | defaite | tempsEcoule | gagne
  phaseVague: 'idle',   // idle | prep | spawning
  or: OR_DEPART,
  vies: VIES_DEPART,
  niveau: 0,
  vague: 0,
  prep: 0,
  spawners: [],
  outil: null,
  vitesse: 1,
  survol: null,
  totalKills: 0,
  vagueTotal: 0,
};

let ennemis = [];
const tours = [];
const projectiles = [];
const abeilles = [];
const effets = [];
const craters = [];
const nuages = [];

function compterEnnemis() {
  let n = 0;
  for (const e of ennemis) if (!e.mort) n++;
  return n;
}

function ennemiSurCellule(gx, gz) {
  for (const e of ennemis) {
    if (e.mort || e.volant) continue;
    const c = mondeVersCellule(e.pos);
    if (c.x === gx && c.z === gz) return true;
  }
  return false;
}

/* ============================================================
   8. MONDE, DÉCOR ET PORTES
   ============================================================ */
function construireMonde() {
  const herbe = new THREE.Mesh(new THREE.BoxGeometry(COLONNES * CELLULE + 10, 1, LIGNES * CELLULE + 10), mat('#7fb85a'));
  herbe.position.y = -0.5;
  herbe.receiveShadow = true;
  monde.add(herbe);

  const terre = new THREE.Mesh(new THREE.BoxGeometry(COLONNES * CELLULE + 11, 2.4, LIGNES * CELLULE + 11), mat('#8a5a3a'));
  terre.position.y = -2.2;
  terre.receiveShadow = true;
  monde.add(terre);

  /* Damier de cases. */
  const geoCase = new THREE.PlaneGeometry(CELLULE * 0.96, CELLULE * 0.96);
  const cases = new THREE.InstancedMesh(
    geoCase,
    new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }),
    COLONNES * LIGNES
  );
  cases.receiveShadow = true;
  cases.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const couleurCase = new THREE.Color();
  let i = 0;
  for (let z = 0; z < LIGNES; z++) {
    for (let x = 0; x < COLONNES; x++) {
      const p = celluleVersMonde(x, z);
      dummy.position.set(p.x, 0.012, p.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      cases.setMatrixAt(i, dummy.matrix);
      couleurCase.set((x + z) % 2 === 0 ? '#8ec965' : '#83bf5b');
      cases.setColorAt(i, couleurCase);
      i++;
    }
  }
  cases.instanceMatrix.needsUpdate = true;
  if (cases.instanceColor) cases.instanceColor.needsUpdate = true;
  monde.add(cases);

  const porteEntree = construirePorte('#6f9e4f');
  const pEntree = celluleVersMonde(ENTREE.x, ENTREE.z);
  porteEntree.position.set(pEntree.x - 1.7, 0, pEntree.z);
  monde.add(porteEntree);

  const porteSortie = construirePorte('#c8503f');
  const pSortie = celluleVersMonde(SORTIE.x, SORTIE.z);
  porteSortie.position.set(pSortie.x + 1.7, 0, pSortie.z);
  monde.add(porteSortie);

  /* Décor autour de la prairie, reproductible. */
  let graine = 7;
  const alea = () => {
    graine = (graine * 16807) % 2147483647;
    return (graine - 1) / 2147483646;
  };
  const dansPrairie = (x, z) => Math.abs(x) < 20 && Math.abs(z) < 15.5;

  let arbres = 0;
  let essais = 0;
  while (arbres < 26 && essais < 500) {
    essais++;
    const x = (alea() * 2 - 1) * 24;
    const z = (alea() * 2 - 1) * 18;
    if (dansPrairie(x, z)) continue;
    const arbre = construireArbre(0.8 + alea() * 0.7);
    arbre.position.set(x, 0, z);
    arbre.rotation.y = alea() * Math.PI * 2;
    monde.add(arbre);
    arbres++;
  }
  for (let k = 0; k < 18; k++) {
    const x = (alea() * 2 - 1) * 24;
    const z = (alea() * 2 - 1) * 18;
    if (dansPrairie(x, z)) continue;
    const rocher = construireRocher();
    rocher.position.set(x, 0, z);
    rocher.rotation.y = alea() * 6;
    monde.add(rocher);
  }
  for (let k = 0; k < 14; k++) {
    const x = (alea() * 2 - 1) * 23;
    const z = (alea() * 2 - 1) * 17;
    if (dansPrairie(x, z)) continue;
    const buisson = construireBuisson();
    buisson.position.set(x, 0, z);
    buisson.scale.setScalar(0.8 + alea() * 0.6);
    monde.add(buisson);
  }
  const couleursFleurs = ['#f06a6a', '#f2c14e', '#e88ad0', '#f7f3e8'];
  for (let k = 0; k < 26; k++) {
    const cote = Math.floor(alea() * 2);
    const x = cote === 0 ? (alea() < 0.5 ? -17.5 - alea() * 3 : 17.5 + alea() * 3) : (alea() * 2 - 1) * 20;
    const z = cote === 1 ? (alea() < 0.5 ? -13.6 - alea() * 2 : 13.6 + alea() * 2) : (alea() * 2 - 1) * 14;
    if (dansPrairie(x, z)) continue;
    const fleur = construireFleur(couleursFleurs[k % couleursFleurs.length]);
    fleur.position.set(x, 0, z);
    monde.add(fleur);
  }

  for (let k = 0; k < 7; k++) {
    const nuage = construireNuage();
    nuage.position.set((alea() * 2 - 1) * 34, 15 + alea() * 7, (alea() * 2 - 1) * 26);
    nuage.scale.setScalar(1.4 + alea() * 1.6);
    scene.add(nuage);
    nuages.push({ obj: nuage, vitesse: 0.18 + alea() * 0.22 });
  }
}

function majAmbiance(dt) {
  for (const n of nuages) {
    n.obj.position.x += n.vitesse * dt;
    if (n.obj.position.x > 42) n.obj.position.x = -42;
  }
}

/* ============================================================
   9. EFFETS VISUELS
   ============================================================ */
const geoFxSphere = new THREE.SphereGeometry(0.5, 7, 5);
const geoFxAnneau = new THREE.RingGeometry(0.55, 0.9, 18);
const geoFxEclat = new THREE.BoxGeometry(0.16, 0.16, 0.16);
const geoFxFaisceau = new THREE.CylinderGeometry(1, 1, 1, 5);
const geoFxPiece = new THREE.CylinderGeometry(0.13, 0.13, 0.05, 8);
const geoFxCercle = new THREE.CircleGeometry(1, 16);

function ajouterEffet(obj, duree, maj) {
  scene.add(obj);
  effets.push({ obj, vie: duree, duree, maj });
}

function majEffets(dt) {
  for (let i = effets.length - 1; i >= 0; i--) {
    const f = effets[i];
    f.vie -= dt;
    const k = Math.max(0, f.vie / f.duree);
    if (f.maj) f.maj(f.obj, k, dt);
    if (f.vie <= 0) {
      scene.remove(f.obj);
      effets.splice(i, 1);
    }
  }
}

/* Explosion : sphère qui gonfle, anneau au sol et éclats. */
function explosion(pos, rayon, couleur = '#ffb347', duree = 0.62) {
  const groupe = new THREE.Group();
  groupe.position.copy(pos);
  const sphere = new THREE.Mesh(geoFxSphere, new THREE.MeshBasicMaterial({
    color: couleur, transparent: true, opacity: 0.85, depthWrite: false,
  }));
  groupe.add(sphere);
  const anneau = new THREE.Mesh(geoFxAnneau, new THREE.MeshBasicMaterial({
    color: '#fff1c1', transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false,
  }));
  anneau.rotation.x = -Math.PI / 2;
  anneau.position.y = 0.05;
  groupe.add(anneau);
  const eclats = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(geoFxEclat, new THREE.MeshBasicMaterial({
      color: i % 2 ? '#ffcf70' : couleur, transparent: true, opacity: 0.95,
    }));
    groupe.add(m);
    const angle = Math.random() * Math.PI * 2;
    const vitesse = 2 + Math.random() * 2.5;
    eclats.push({ m, vx: Math.cos(angle) * vitesse, vy: 2.5 + Math.random() * 3.5, vz: Math.sin(angle) * vitesse });
  }
  ajouterEffet(groupe, duree, (obj, k, dt) => {
    sphere.scale.setScalar(1 + (1 - k) * rayon * 0.85);
    sphere.material.opacity = k * 0.7;
    anneau.scale.setScalar(1 + (1 - k) * rayon);
    anneau.material.opacity = k * 0.6;
    for (const e of eclats) {
      e.vy -= 11 * dt;
      e.m.position.x += e.vx * dt;
      e.m.position.y += e.vy * dt;
      e.m.position.z += e.vz * dt;
      e.m.scale.setScalar(Math.max(0.01, k));
      e.m.material.opacity = k;
    }
  });
}

function faisceau(a, b, couleur = '#ffe6a1', epaisseur = 0.06, duree = 0.2) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const longueur = Math.max(0.1, dir.length());
  const mesh = new THREE.Mesh(geoFxFaisceau, new THREE.MeshBasicMaterial({
    color: couleur, transparent: true, opacity: 0.9, depthWrite: false,
  }));
  mesh.scale.set(epaisseur, longueur, epaisseur);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(V3(0, 1, 0), dir.clone().normalize());
  ajouterEffet(mesh, duree, (obj, k) => { obj.material.opacity = 0.9 * k; });
}

function poussiere(pos) {
  const groupe = new THREE.Group();
  groupe.position.copy(pos);
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(geoFxSphere, new THREE.MeshBasicMaterial({
      color: '#e8dcc0', transparent: true, opacity: 0.8, depthWrite: false,
    }));
    m.scale.setScalar(0.16 + Math.random() * 0.1);
    const angle = Math.random() * Math.PI * 2;
    m.userData.v = V3(Math.cos(angle) * 1.3, 0.8 + Math.random(), Math.sin(angle) * 1.3);
    groupe.add(m);
  }
  ajouterEffet(groupe, 0.5, (obj, k, dt) => {
    for (const m of obj.children) {
      m.position.addScaledVector(m.userData.v, dt);
      m.material.opacity = k * 0.8;
    }
  });
}

function effetPiece(pos) {
  const m = new THREE.Mesh(geoFxPiece, new THREE.MeshStandardMaterial({
    color: '#f2c14e', emissive: '#7a5a10', emissiveIntensity: 0.5,
    roughness: 0.5, metalness: 0.3, transparent: true,
  }));
  m.position.set(pos.x, 1.25, pos.z);
  m.rotation.x = Math.PI / 2;
  ajouterEffet(m, 1, (obj, k, dt) => {
    obj.position.y += 1.4 * dt;
    obj.rotation.z += 8 * dt;
    obj.material.opacity = k;
  });
}

function ajouterCratere(pos) {
  const m = new THREE.Mesh(geoFxCercle, new THREE.MeshBasicMaterial({
    color: '#4a3324', transparent: true, opacity: 0.5, depthWrite: false,
  }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(pos.x, 0.028, pos.z);
  m.scale.setScalar(0.9);
  scene.add(m);
  craters.push({ mesh: m, vie: 7 });
  if (craters.length > 18) {
    const vieux = craters.shift();
    scene.remove(vieux.mesh);
  }
}

function majCraters(dt) {
  for (let i = craters.length - 1; i >= 0; i--) {
    const c = craters[i];
    c.vie -= dt;
    if (c.vie < 2) c.mesh.material.opacity = Math.max(0, c.vie / 2) * 0.5;
    if (c.vie <= 0) {
      scene.remove(c.mesh);
      craters.splice(i, 1);
    }
  }
}

/* ============================================================
   10. CONSTRUCTION ET SUPPRESSION
   ============================================================ */
const messagesRefus = {
  porte: 'Impossible de construire sur une porte.',
  occupe: 'Cette case est déjà occupée.',
  ennemi: 'Un ennemi occupe cette case, attends un peu.',
  or: "Pas assez d'or pour cette construction.",
  blocage: 'Le passage serait bloqué ! Laisse toujours un chemin aux ennemis.',
};

function coutOutil(outil) {
  if (outil === 'barriere') return PRIX_BARRIERE;
  return TOURS[outil] ? TOURS[outil].prix : 0;
}

function raisonRefus(gx, gz, outil) {
  if ((gx === ENTREE.x && gz === ENTREE.z) || (gx === SORTIE.x && gz === SORTIE.z)) return 'porte';
  if (occupation[gz][gx]) return 'occupe';
  if (ennemiSurCellule(gx, gz)) return 'ennemi';
  if (state.or < coutOutil(outil)) return 'or';
  if (bloqueraitPassage(gx, gz)) return 'blocage';
  return null;
}

function placer(gx, gz, outil) {
  if (state.phase !== 'playing') return false;
  const refus = raisonRefus(gx, gz, outil);
  if (refus) {
    toast(messagesRefus[refus]);
    return false;
  }
  const pos = celluleVersMonde(gx, gz);

  if (outil === 'barriere') {
    const groupe = construireBarriere();
    groupe.position.copy(pos);
    monde.add(groupe);
    occupation[gz][gx] = { type: 'barriere', groupe };
    state.or -= PRIX_BARRIERE;
    poussiere(pos);
  } else {
    const def = TOURS[outil];
    if (!def) return false;
    const groupe = def.construire();
    groupe.position.copy(pos);
    monde.add(groupe);
    const tour = {
      type: outil,
      def,
      gx,
      gz,
      pos: pos.clone(),
      groupe,
      timer: def.revenu ? 1.2 : 0,
      rateMul: 1,
      rangeMul: 1,
    };
    tours.push(tour);
    occupation[gz][gx] = { type: 'tour', tour };
    state.or -= def.prix;
    recalculerBonus();
    poussiere(pos);
  }

  rafraichirChemin();
  recalculerCheminsEnnemis();
  syncHUD();
  return true;
}

function supprimerConstruction(gx, gz) {
  const occ = occupation[gz][gx];
  if (!occ) return false;
  if (occ.type === 'tour') {
    monde.remove(occ.tour.groupe);
    const i = tours.indexOf(occ.tour);
    if (i >= 0) tours.splice(i, 1);
  } else if (occ.type === 'barriere') {
    monde.remove(occ.groupe);
  } else {
    return false;
  }
  occupation[gz][gx] = null;
  recalculerBonus();
  return true;
}

/* Un sapeur détruit tout ce qui est proche de son explosion. */
function detruireAutour(pos, rayon) {
  let detruits = 0;
  for (let z = 0; z < LIGNES; z++) {
    for (let x = 0; x < COLONNES; x++) {
      if (!occupation[z][x]) continue;
      if (dist2D(celluleVersMonde(x, z), pos) <= rayon) {
        if (supprimerConstruction(x, z)) detruits++;
      }
    }
  }
  if (detruits > 0) {
    toast('Un sapeur a détruit ' + detruits + ' construction' + (detruits > 1 ? 's' : '') + ' !');
    rafraichirChemin();
    recalculerCheminsEnnemis();
  }
}

/* Les moulins accélèrent et allongent la portée des tours voisines. */
function recalculerBonus() {
  for (const t of tours) {
    t.rateMul = 1;
    t.rangeMul = 1;
  }
  for (const moulin of tours) {
    if (moulin.type !== 'moulin') continue;
    for (const t of tours) {
      if (t === moulin) continue;
      if (dist2D(t.pos, moulin.pos) <= moulin.def.portee) {
        t.rateMul *= 0.75;
        t.rangeMul *= 1.2;
      }
    }
  }
}

/* ============================================================
   11. TOURS : TIRS ET SOUTIEN
   ============================================================ */
function choisirCible(pos, portee) {
  let meilleure = null;
  let meilleureAvancee = -1;
  for (const e of ennemis) {
    if (e.mort) continue;
    if (dist2D(pos, e.pos) > portee) continue;
    if (e.avance > meilleureAvancee) {
      meilleureAvancee = e.avance;
      meilleure = e;
    }
  }
  return meilleure;
}

function infligerDegats(e, montant, options = {}) {
  if (e.mort) return;
  e.hp -= montant;
  if (options.brulure) {
    e.burn = Math.max(e.burn, options.brulure.duree);
    e.burnDps = Math.max(e.burnDps, options.brulure.dps);
  }
  if (e.hp <= 0) tuerEnnemi(e);
}

function degatsDeZone(pos, rayon, montant, options = {}) {
  for (const e of ennemis) {
    if (e.mort) continue;
    if (dist2D(pos, e.pos) <= rayon) infligerDegats(e, montant, options);
  }
}

function tirer(tour, cible) {
  const def = tour.def;
  switch (tour.type) {
    case 'ruche':
      lancerAbeilles(tour, cible);
      break;
    case 'guet': {
      const origine = V3(tour.pos.x, def.hauteur, tour.pos.z);
      const portee = def.portee * tour.rangeMul;
      const dir = V3(cible.pos.x - tour.pos.x, 0, cible.pos.z - tour.pos.z).normalize();
      const bout = V3(tour.pos.x + dir.x * portee, 1, tour.pos.z + dir.z * portee);
      for (const e of ennemis) {
        if (e.mort) continue;
        const dx = e.pos.x - tour.pos.x;
        const dz = e.pos.z - tour.pos.z;
        const projection = dx * dir.x + dz * dir.z;
        if (projection < 0.4 || projection > portee) continue;
        if (Math.abs(dx * dir.z - dz * dir.x) > 1.25) continue;
        infligerDegats(e, def.degats);
      }
      faisceau(origine, bout, '#ffe6a1', 0.06, 0.2);
      break;
    }
    case 'four':
      tirerProjectile(V3(tour.pos.x, 1.4, tour.pos.z), V3(cible.pos.x, 0.3, cible.pos.z), {
        duree: 0.85, hauteur: 2.8, degats: def.degats, couleur: '#d9a45b', taille: 0.3, type: 'four',
      });
      break;
    case 'pilotis':
      tirerProjectile(V3(tour.pos.x, 2.9, tour.pos.z), cible.pos.clone(), {
        duree: 0.2, hauteur: 0.1, degats: def.degats, couleur: '#4a3324', taille: 0.15, type: 'pilotis', cible,
      });
      break;
    case 'camp':
      tirerProjectile(V3(tour.pos.x, 1.05, tour.pos.z), V3(cible.pos.x, 0.3, cible.pos.z), {
        duree: 0.7, hauteur: 2.2, degats: def.degats, couleur: '#ff8a3c', taille: 0.2, type: 'camp', brulure: def.brulure,
      });
      break;
    default:
      break;
  }
}

function tirerProjectile(depart, arrivee, options) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(options.taille, 6, 5),
    new THREE.MeshStandardMaterial({
      color: options.couleur, emissive: options.couleur, emissiveIntensity: 0.35,
      flatShading: true, roughness: 0.7,
    })
  );
  mesh.castShadow = true;
  mesh.position.copy(depart);
  scene.add(mesh);
  projectiles.push({
    mesh,
    depart: depart.clone(),
    arrivee: arrivee.clone(),
    t: 0,
    duree: options.duree,
    hauteur: options.hauteur,
    type: options.type,
    degats: options.degats,
    brulure: options.brulure || null,
    cible: options.cible || null,
  });
}

function majProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.t += dt / p.duree;
    let cible = p.arrivee;
    if (p.cible && !p.cible.mort) cible = V3(p.cible.pos.x, (p.cible.altitude || 0) + 0.6, p.cible.pos.z);
    const k = Math.min(1, p.t);
    const x = THREE.MathUtils.lerp(p.depart.x, cible.x, k);
    const z = THREE.MathUtils.lerp(p.depart.z, cible.z, k);
    const y = THREE.MathUtils.lerp(p.depart.y, cible.y, k) + Math.sin(Math.PI * k) * p.hauteur;
    p.mesh.position.set(x, y, z);
    p.mesh.rotation.x += dt * 8;
    p.mesh.rotation.z += dt * 5;
    if (p.t >= 1) {
      const posImpact = p.mesh.position.clone();
      scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
      projectiles.splice(i, 1);
      impactProjectile(p, posImpact);
    }
  }
}

function impactProjectile(p, pos) {
  switch (p.type) {
    case 'four':
      explosion(pos, 2.2, '#ffb347', 0.7);
      degatsDeZone(pos, 2.3, p.degats);
      ajouterCratere(pos);
      break;
    case 'camp':
      explosion(pos, 1.8, '#ff8a3c', 0.55);
      degatsDeZone(pos, 1.9, p.degats, p.brulure ? { brulure: p.brulure } : {});
      break;
    case 'pilotis':
      explosion(pos, 0.9, '#e8dcc0', 0.4);
      if (p.cible && !p.cible.mort) infligerDegats(p.cible, p.degats);
      break;
    default:
      break;
  }
}

function lancerAbeilles(tour, cible) {
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    const corps = new THREE.Mesh(new THREE.SphereGeometry(0.12, 5, 4), matLumineuse('#ffd23f', '#ffb703', 0.6));
    corps.castShadow = true;
    g.add(corps);
    const aileMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
    const aileGeo = new THREE.PlaneGeometry(0.16, 0.12);
    const aileG = new THREE.Mesh(aileGeo, aileMat);
    aileG.position.set(-0.1, 0.08, 0);
    aileG.rotation.x = -Math.PI / 2;
    const aileD = new THREE.Mesh(aileGeo, aileMat);
    aileD.position.set(0.1, 0.08, 0);
    aileD.rotation.x = -Math.PI / 2;
    g.add(aileG, aileD);
    g.position.set(tour.pos.x + (Math.random() - 0.5) * 0.5, 1.6, tour.pos.z + (Math.random() - 0.5) * 0.5);
    scene.add(g);
    abeilles.push({
      mesh: g, cible, degats: tour.def.degats, vitesse: 9, vie: 4.5,
      phase: Math.random() * 6, ailes: [aileG, aileD],
    });
  }
}

function retirerAbeille(abeille, index) {
  scene.remove(abeille.mesh);
  abeille.mesh.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
    else o.material.dispose();
  });
  abeilles.splice(index, 1);
}

function majAbeilles(dt) {
  for (let i = abeilles.length - 1; i >= 0; i--) {
    const abeille = abeilles[i];
    abeille.vie -= dt;
    abeille.phase += dt * 24;
    const battement = Math.sin(abeille.phase) * 0.5 + 0.5;
    for (const aile of abeille.ailes) aile.rotation.z = battement * 0.6;

    if (abeille.vie <= 0 || !abeille.cible || abeille.cible.mort) {
      retirerAbeille(abeille, i);
      continue;
    }
    const c = abeille.cible;
    const dir = V3(c.pos.x, (c.altitude || 0) + 0.7, c.pos.z).sub(abeille.mesh.position);
    const distance = dir.length();
    if (distance < 0.4) {
      infligerDegats(c, abeille.degats);
      explosion(abeille.mesh.position, 0.5, '#ffd23f', 0.28);
      retirerAbeille(abeille, i);
      continue;
    }
    abeille.mesh.position.addScaledVector(dir.normalize(), abeille.vitesse * dt);
    abeille.mesh.position.y += Math.sin(abeille.phase * 0.5) * dt * 0.35;
  }
}

function majTours(dt) {
  const temps = performance.now() * 0.001;
  for (const tour of tours) {
    const def = tour.def;
    const ud = tour.groupe.userData;

    if (ud.pales) ud.pales.rotation.z += dt * 1.9;
    if (ud.abeilles) ud.abeilles.rotation.y += dt * 1.1;
    if (ud.flammes) {
      const f = 1 + Math.sin(temps * 9 + tour.gx) * 0.1;
      ud.flammes.scale.set(f, 1 + Math.sin(temps * 13 + tour.gz) * 0.16, f);
    }
    if (ud.brume) ud.brume.material.opacity = 0.1 + Math.sin(temps * 1.7 + tour.gx) * 0.035;

    if (def.revenu) {
      tour.timer -= dt;
      if (tour.timer <= 0) {
        tour.timer = def.cadence / tour.rateMul;
        state.or += def.revenu;
        effetPiece(tour.pos);
        syncHUD();
      }
      continue;
    }

    if (tour.type === 'givre' || tour.type === 'moulin') continue;

    tour.timer -= dt;
    if (tour.timer > 0) continue;

    const portee = (def.portee || 0) * tour.rangeMul;
    const cible = choisirCible(tour.pos, portee);
    if (!cible) {
      tour.timer = 0;
      continue;
    }
    tour.timer = def.cadence / tour.rateMul;
    tirer(tour, cible);
  }
}

/* ============================================================
   PRAIRIE EN DÉFENSE — partie 3/3
   Ennemis, vagues, interface, interactions et boucle.
   ============================================================ */

/* ============================================================
   12. ENNEMIS
   ============================================================ */
const geoBarreFond = new THREE.PlaneGeometry(0.86, 0.12);
const geoBarreRemplissage = new THREE.PlaneGeometry(0.8, 0.075);

function creerBarreVie() {
  const groupe = new THREE.Group();
  const fond = new THREE.Mesh(geoBarreFond, new THREE.MeshBasicMaterial({
    color: '#3a2a1c', transparent: true, opacity: 0.75, depthWrite: false,
  }));
  const remplissage = new THREE.Mesh(geoBarreRemplissage, new THREE.MeshBasicMaterial({
    color: '#7fd15b', depthWrite: false,
  }));
  remplissage.position.z = 0.002;
  groupe.add(fond, remplissage);
  groupe.userData.remplissage = remplissage;
  return groupe;
}

/* Chemin complet : de la porte d'entrée jusqu'au-delà de la porte à défendre. */
function construireCheminEnnemi(volant) {
  const entree = celluleVersMonde(ENTREE.x, ENTREE.z);
  const sortie = celluleVersMonde(SORTIE.x, SORTIE.z);
  const depart = V3(entree.x - 2.9, 0, entree.z);
  const dehors = V3(sortie.x + 3.3, 0, sortie.z);
  if (volant) return [depart, dehors];
  const cases = chercherChemin(ENTREE, SORTIE) || [ENTREE, SORTIE];
  const points = [depart];
  for (const c of cases) points.push(celluleVersMonde(c.x, c.z));
  points.push(dehors);
  return points;
}

function spawnEnnemi(type) {
  const base = ENNEMIS[type];
  if (!base) return;

  const multiplicateurVie = 1 + state.niveau * 0.5 + state.vague * 0.14;
  const vie = base.hp * multiplicateurVie;

  const mesh = base.construire();
  mesh.scale.setScalar(base.echelle);
  scene.add(mesh);

  const chemin = construireCheminEnnemi(!!base.volant);
  const barre = creerBarreVie();
  scene.add(barre);

  const e = {
    type,
    mesh,
    barre,
    barreRemplissage: barre.userData.remplissage,
    hp: vie,
    hpMax: vie,
    vitesse: base.vitesse * (1 + state.niveau * 0.04),
    recompense: base.recompense,
    fuite: base.fuite,
    volant: !!base.volant,
    altitude: base.volant ? 2.6 : 0,
    hauteurBarre: base.hauteurBarre,
    pos: chemin[0].clone(),
    chemin,
    pathIndex: 1,
    avance: 0,
    angle: 0,
    anim: Math.random() * 10,
    burn: 0,
    burnDps: 0,
    mort: false,
  };
  ennemis.push(e);

  if (type === 'corbeau') {
    e.ailes = [mesh.userData.aileG, mesh.userData.aileD];
  }
}

function majEnnemis(dt) {
  for (const e of ennemis) {
    if (e.mort) continue;

    /* Brûlure du feu de camp. */
    if (e.burn > 0) {
      e.burn -= dt;
      e.hp -= e.burnDps * dt;
      if (e.hp <= 0) {
        tuerEnnemi(e);
        continue;
      }
    }

    /* Brume de givre : ralentit l'ennemi. */
    let lenteur = 1;
    for (const t of tours) {
      if (t.type === 'givre' && dist2D(t.pos, e.pos) <= t.def.portee) {
        lenteur = 0.55;
        break;
      }
    }

    /* Déplacement le long du chemin. */
    const cible = e.chemin[e.pathIndex];
    if (!cible) {
      fuite(e);
      continue;
    }
    const dx = cible.x - e.pos.x;
    const dz = cible.z - e.pos.z;
    const distance = Math.hypot(dx, dz);
    const pas = e.vitesse * lenteur * dt;

    if (distance <= pas) {
      e.pos.x = cible.x;
      e.pos.z = cible.z;
      e.pathIndex++;
      if (e.pathIndex >= e.chemin.length) {
        fuite(e);
        continue;
      }
    } else if (distance > 0.0001) {
      e.pos.x += (dx / distance) * pas;
      e.pos.z += (dz / distance) * pas;
      e.angle = Math.atan2(dx, dz);
    }
    e.avance += pas;
    e.anim += dt * e.vitesse;

    const flottement = Math.sin(e.anim * 2.4) * 0.05;
    e.mesh.position.set(e.pos.x, e.altitude + flottement, e.pos.z);
    e.mesh.rotation.y = e.angle;

    if (e.ailes) {
      const battement = Math.sin(performance.now() * 0.014 + e.anim) * 0.55;
      e.ailes[0].rotation.z = battement;
      e.ailes[1].rotation.z = -battement;
    }

    /* Barre de vie face à la caméra. */
    e.barre.position.set(e.pos.x, e.altitude + e.hauteurBarre, e.pos.z);
    e.barre.quaternion.copy(camera.quaternion);
    const ratio = clamp(e.hp / e.hpMax, 0, 1);
    e.barreRemplissage.scale.x = ratio;
    e.barreRemplissage.position.x = -0.4 * (1 - ratio);
    e.barreRemplissage.material.color.setHSL(ratio * 0.33, 0.72, 0.47);
  }

  ennemis = ennemis.filter((e) => !e.mort);
}

function tuerEnnemi(e) {
  if (e.mort) return;
  e.mort = true;
  scene.remove(e.mesh);
  scene.remove(e.barre);
  state.or += e.recompense;
  state.totalKills++;
  explosion(e.pos.clone(), 0.9, '#e9dcc0', 0.36);
  if (e.type === 'sapeur') {
    explosion(e.pos.clone(), 2.6, '#ff8a3c', 0.8);
    detruireAutour(e.pos, 2.7);
  }
  syncHUD();
}

function fuite(e) {
  e.mort = true;
  scene.remove(e.mesh);
  scene.remove(e.barre);
  state.vies = Math.max(0, state.vies - e.fuite);
  if (e.type === 'sapeur') {
    explosion(e.pos.clone(), 2.6, '#ff8a3c', 0.8);
    detruireAutour(e.pos, 2.7);
  }
  syncHUD();
  if (state.vies <= 0 && state.phase === 'playing') afficherDefaite();
}

/* Quand une tour ou une barrière apparaît ou disparaît, les ennemis
   recalculent leur route depuis leur case actuelle. */
function recalculerCheminsEnnemis() {
  rafraichirChemin();
  for (const e of ennemis) {
    if (e.mort || e.volant) continue;
    const c = mondeVersCellule(e.pos);
    let depart = { x: clamp(c.x, 0, COLONNES - 1), z: clamp(c.z, 0, LIGNES - 1) };
    if (occupation[depart.z][depart.x]) depart = caseLibreProche(depart) || { ...ENTREE };
    const cases = chercherChemin(depart, SORTIE);
    if (!cases) continue;
    const points = [e.pos.clone()];
    for (const cellule of cases) points.push(celluleVersMonde(cellule.x, cellule.z));
    const sortie = celluleVersMonde(SORTIE.x, SORTIE.z);
    points.push(V3(sortie.x + 3.3, 0, sortie.z));
    if (points.length > 1 && dist2D(points[0], points[1]) < 0.2) points.splice(0, 1);
    e.chemin = points;
    e.pathIndex = Math.min(1, points.length - 1);
  }
}

/* ============================================================
   13. VAGUES ET NIVEAUX
   ============================================================ */
function vagueActuelle() {
  return NIVEAUX[state.niveau].vagues[state.vague] || null;
}

function demarrerVague() {
  const vague = vagueActuelle();
  if (!vague) return;
  state.phaseVague = 'spawning';
  state.spawners = vague.map(([type, nombre, intervalle, delai]) => ({
    type, restant: nombre, intervalle, t: delai || 0,
  }));
  state.vagueTotal = state.spawners.reduce((total, s) => total + s.restant, 0);
  syncHUD();
}

function majVagues(dt) {
  if (state.phaseVague === 'prep') {
    state.prep -= dt;
    if (state.prep <= 0) demarrerVague();
    return;
  }
  if (state.phaseVague === 'spawning') {
    for (const s of state.spawners) {
      if (s.restant <= 0) continue;
      s.t -= dt;
      let securite = 0;
      while (s.t <= 0 && s.restant > 0 && securite < 8) {
        spawnEnnemi(s.type);
        s.restant--;
        s.t += s.intervalle;
        securite++;
      }
    }
  }
}

function verifierFinVague() {
  if (state.phase !== 'playing' || state.phaseVague !== 'spawning') return;
  if (state.spawners.some((s) => s.restant > 0)) return;
  if (compterEnnemis() > 0) return;
  terminerVague();
}

function terminerVague() {
  const bonus = 25 + state.vague * 3;
  state.or += bonus;
  state.vague++;

  if (state.vague >= NIVEAUX[state.niveau].vagues.length) {
    niveauTermine();
    return;
  }
  state.phaseVague = 'prep';
  state.prep = PAUSE_VAGUE;
  state.spawners = [];
  state.vagueTotal = 0;
  toast('Vague repoussée ! +' + bonus + ' or');
  syncHUD();
}

function commencerNiveau(index) {
  state.niveau = index;
  state.vague = 0;
  state.phase = 'playing';
  state.phaseVague = 'prep';
  state.prep = PAUSE_VAGUE;
  state.spawners = [];
  /* Le bonus de niveau est versé une seule fois, à la fin du niveau précédent. */
  syncHUD();
  toast('Niveau ' + (index + 1) + ' : ' + NIVEAUX[index].nom);
}

function demarrerPartie() {
  state.or = OR_DEPART;
  state.vies = VIES_DEPART;
  state.totalKills = 0;
  state.vitesse = 1;
  state.outil = null;
  commencerNiveau(0);
  majCartes();
  majHint();
}

function niveauTermine() {
  if (state.niveau >= NIVEAUX.length - 1) {
    afficherVictoire();
    return;
  }
  state.phase = 'niveauTermine';
  /* Bonus versé une seule fois, ici, et annoncé dans l'écran de fin de niveau. */
  state.or += BONUS_NIVEAU;
  syncHUD();
  const suivant = state.niveau + 1;
  afficherOverlay(
    '<div class="ov-hero">🏰</div>' +
    '<h1>Niveau ' + (state.niveau + 1) + ' terminé !</h1>' +
    '<p class="ov-sub">' + NIVEAUX[state.niveau].nom + ' est sauvée. Les ennemis reviennent plus nombreux…</p>' +
    '<div class="reward-list">' +
    '<span class="chip">🪙 +' + BONUS_NIVEAU + ' or</span>' +
    '<span class="chip">❤️ ' + state.vies + ' vies</span>' +
    '<span class="chip">💀 ' + state.totalKills + ' ennemis</span>' +
    '</div>' +
    '<button class="btn" id="btn-continuer">Niveau ' + (suivant + 1) + ' : ' + NIVEAUX[suivant].nom + '</button>',
    (carte) => {
      carte.querySelector('#btn-continuer').addEventListener('click', () => {
        cacherOverlay();
        commencerNiveau(suivant);
      });
    }
  );
}

/* ============================================================
   14. INTERFACE
   ============================================================ */
const $ = (id) => document.getElementById(id);
const elOr = $('gold');
const elVies = $('lives');
const elChrono = $('timer');
const elNiveauNum = $('level-num');
const elNiveauNom = $('level-name');
const elVagueLabel = $('wave-label');
const elVagueRemplissage = $('wave-fill');
const elVagueEta = $('wave-eta');
const elHint = $('hint');
const elToolInfo = $('tool-info');
const elCartes = $('cards');
const overlay = $('overlay');
const elToast = $('toast');
const btnPause = $('btn-pause');
const btnVitesse = $('btn-speed');
const carteVague = document.querySelector('.wave');
const cartes = [];

let minuterieToast = null;
function toast(message) {
  if (!elToast) return;
  elToast.textContent = message;
  elToast.classList.add('show');
  if (minuterieToast) clearTimeout(minuterieToast);
  minuterieToast = setTimeout(() => elToast.classList.remove('show'), 2600);
}

function formatTemps(ms) {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function construireCartes() {
  for (const cle of ORDRE_TOURS) {
    const def = TOURS[cle];
    const bouton = document.createElement('button');
    bouton.className = 'card-tower';
    bouton.dataset.outil = cle;
    bouton.title = def.desc + ' Prix : ' + def.prix + ' or.';
    bouton.innerHTML =
      '<span class="ico">' + def.icone + '</span>' +
      '<span class="name">' + def.nom + '</span>' +
      '<span class="cost">🪙 ' + def.prix + '</span>';
    bouton.addEventListener('click', () => choisirOutil(cle));
    elCartes.appendChild(bouton);
    cartes.push({ el: bouton, cle, prix: def.prix });
  }
  const barriere = document.createElement('button');
  barriere.className = 'card-tower barrier';
  barriere.dataset.outil = 'barriere';
  barriere.title = 'Allonge la route des ennemis et donne du temps aux tours.';
  barriere.innerHTML =
    '<span class="ico">🪵</span>' +
    '<span class="name">Barrière</span>' +
    '<span class="cost">🪙 ' + PRIX_BARRIERE + '</span>';
  barriere.addEventListener('click', () => choisirOutil('barriere'));
  elCartes.appendChild(barriere);
  cartes.push({ el: barriere, cle: 'barriere', prix: PRIX_BARRIERE });
}

function majCartes() {
  for (const c of cartes) {
    c.el.classList.toggle('selected', state.outil === c.cle);
    c.el.classList.toggle('disabled', state.or < c.prix);
  }
}

function majHint() {
  if (!state.outil) {
    elHint.textContent = 'Choisis une construction, puis clique sur une case de la prairie.';
    elToolInfo.textContent = '';
    return;
  }
  if (state.outil === 'barriere') {
    elHint.textContent = 'Barrière : clique une case libre pour allonger la route des ennemis. 10 or.';
    elToolInfo.textContent = 'Barrière · 10 or · allonge le chemin';
    return;
  }
  const def = TOURS[state.outil];
  elHint.textContent = def.nom + ' : ' + def.desc;
  const stats = [];
  if (def.portee) stats.push('portée ' + def.portee);
  if (def.cadence) stats.push((def.revenu ? 'gain toutes les ' : 'cadence ') + def.cadence + ' s');
  if (def.degats) stats.push('dégâts ' + def.degats);
  elToolInfo.textContent = def.nom + ' · ' + stats.join(' · ');
}

function choisirOutil(cle) {
  if (state.phase !== 'playing') return;
  state.outil = state.outil === cle ? null : cle;
  majCartes();
  majHint();
  majFantome();
}

function syncHUD() {
  if (!elOr) return;
  elOr.textContent = Math.floor(state.or);
  elVies.textContent = state.vies;
  elChrono.textContent = formatTemps(echeance - Date.now());
  elNiveauNum.textContent = state.niveau + 1;
  elNiveauNom.textContent = NIVEAUX[state.niveau].nom;

  const nombreVagues = NIVEAUX[state.niveau].vagues.length;
  elVagueLabel.textContent = 'Vague ' + Math.min(state.vague + 1, nombreVagues) + ' / ' + nombreVagues;
  /* Progression du niveau : vagues finies + avancement de la vague en cours. */
  let progression = state.vague;
  if (state.phaseVague === 'spawning' && state.vagueTotal > 0) {
    let restants = compterEnnemis();
    for (const s of state.spawners) restants += Math.max(0, s.restant);
    progression += clamp(1 - restants / state.vagueTotal, 0, 1);
  }
  elVagueRemplissage.style.width = (progression / nombreVagues) * 100 + '%';

  if (state.phase === 'playing' && state.phaseVague === 'prep') {
    elVagueEta.textContent = 'Prochaine vague dans ' + Math.ceil(state.prep) + ' s — clique ici pour lancer';
  } else if (state.phase === 'playing' && state.phaseVague === 'spawning') {
    elVagueEta.textContent = 'Ennemis sur la prairie : ' + compterEnnemis();
  } else if (state.phase === 'playing') {
    elVagueEta.textContent = 'Prépare ton labyrinthe…';
  }

  btnVitesse.textContent = state.vitesse === 2 ? '×2' : '×1';
  btnVitesse.classList.toggle('active', state.vitesse === 2);
  btnPause.textContent = state.phase === 'paused' ? '▶' : '⏸';
  majCartes();
}

function majChrono() {
  if (elChrono) elChrono.textContent = formatTemps(echeance - Date.now());
  if (echeance - Date.now() <= 0 && !['tempsEcoule', 'gagne', 'defaite'].includes(state.phase)) {
    afficherTempsEcoule();
  }
}

/* ---------- Écrans ---------- */
function afficherOverlay(inner, configurer) {
  overlay.innerHTML = '<div class="ov-card">' + inner + '</div>';
  overlay.classList.add('show');
  if (configurer) configurer(overlay.firstElementChild);
}

function cacherOverlay() {
  overlay.classList.remove('show');
  overlay.innerHTML = '';
}

function afficherMenu() {
  state.phase = 'menu';
  syncHUD();
  const restant = echeance - Date.now();
  afficherOverlay(
    '<div class="ov-hero">🌾🐝🏰</div>' +
    '<h1>Prairie en <span class="accent">Défense</span></h1>' +
    '<p class="ov-sub">Un tower defense médiéval 3D, tout doux et tout low-poly.<br>Pas de chemin fixe : c\'est toi qui dessines le labyrinthe.</p>' +
    '<div class="rules">' +
    '<b>Défi :</b> termine les 4 niveaux avant la fin du chrono de 2 heures.' +
    '<ul>' +
    '<li>Pose des <b>barrières</b> pour allonger la route des ennemis.</li>' +
    '<li>Chaque case de barrière donne plus de temps à tes tours.</li>' +
    '<li>Le jeu refuse de bloquer totalement le passage.</li>' +
    '<li>Les <b>sapeurs</b> explosent et détruisent les tours et barrières proches.</li>' +
    '<li>Certaines vagues <b>volent</b> au-dessus du labyrinthe.</li>' +
    '</ul></div>' +
    '<div class="reward-list"><span class="chip">⏳ Chrono restant : ' + formatTemps(restant) + '</span></div>' +
    '<button class="btn" id="btn-start">Commencer la défense</button>' +
    '<div class="legend"><span>🖱️ Souris</span><span>👆 Tactile</span><span>⏸️ <kbd>Espace</kbd> pause</span><span>⌨️ <kbd>1</kbd>–<kbd>8</kbd> tours</span></div>',
    (carte) => {
      carte.querySelector('#btn-start').addEventListener('click', () => {
        cacherOverlay();
        demarrerPartie();
      });
    }
  );
}

function mettreEnPause() {
  if (state.phase !== 'playing') return;
  state.phase = 'paused';
  syncHUD();
  afficherOverlay(
    '<div class="ov-hero">⏸️</div>' +
    '<h1>Pause</h1>' +
    '<p class="ov-sub">Le chrono du défi continue de tourner, même en pause.</p>' +
    '<div class="reward-list">' +
    '<span class="chip">🪙 ' + Math.floor(state.or) + ' or</span>' +
    '<span class="chip">❤️ ' + state.vies + ' vies</span>' +
    '<span class="chip">⏳ ' + formatTemps(echeance - Date.now()) + '</span>' +
    '</div>' +
    '<div class="btn-row">' +
    '<button class="btn" id="btn-reprendre">Reprendre</button>' +
    '<button class="btn alt" id="btn-relancer">Recommencer</button>' +
    '</div>',
    (carte) => {
      carte.querySelector('#btn-reprendre').addEventListener('click', reprendre);
      carte.querySelector('#btn-relancer').addEventListener('click', () => location.reload());
    }
  );
}

function reprendre() {
  if (state.phase !== 'paused') return;
  state.phase = 'playing';
  cacherOverlay();
  syncHUD();
}

function afficherDefaite() {
  state.phase = 'defaite';
  syncHUD();
  afficherOverlay(
    '<div class="ov-hero">💔</div>' +
    '<h1>La prairie est tombée</h1>' +
    '<p class="ov-sub">Les ennemis ont franchi la porte. La prochaine fois, allonge encore la route !</p>' +
    '<div class="reward-list">' +
    '<span class="chip">🏆 Niveau ' + (state.niveau + 1) + '</span>' +
    '<span class="chip">💀 ' + state.totalKills + ' ennemis</span>' +
    '<span class="chip">⏳ ' + formatTemps(echeance - Date.now()) + ' restantes</span>' +
    '</div>' +
    '<div class="btn-row">' +
    '<button class="btn" id="btn-retry">Recommencer</button>' +
    '<button class="btn alt" id="btn-nouveau">Nouveau défi (2 h)</button>' +
    '</div>',
    (carte) => {
      carte.querySelector('#btn-retry').addEventListener('click', () => location.reload());
      carte.querySelector('#btn-nouveau').addEventListener('click', () => {
        reinitialiserChrono();
        location.reload();
      });
    }
  );
}

function afficherTempsEcoule() {
  if (state.phase === 'tempsEcoule') return;
  state.phase = 'tempsEcoule';
  syncHUD();
  afficherOverlay(
    '<div class="ov-hero">⌛</div>' +
    '<h1>Temps écoulé</h1>' +
    '<p class="ov-sub">Le chrono de 2 heures est terminé. Le défi du remboursement est perdu… mais la prairie reste un joli terrain de jeu.</p>' +
    '<p class="ov-sub">Niveau atteint : ' + (state.niveau + 1) + ' · Ennemis vaincus : ' + state.totalKills + '</p>' +
    '<button class="btn" id="btn-nouveau-defi">Nouveau défi (2 h)</button>',
    (carte) => {
      carte.querySelector('#btn-nouveau-defi').addEventListener('click', () => {
        reinitialiserChrono();
        location.reload();
      });
    }
  );
}

function afficherVictoire() {
  state.phase = 'gagne';
  syncHUD();
  const restant = Math.max(0, echeance - Date.now());
  const utilise = formatTemps(DUREE_DEFI - restant);
  afficherOverlay(
    '<div class="ov-hero">🏆</div>' +
    '<h1>Prairie sauvée !</h1>' +
    '<p class="ov-sub">Tu as terminé les 4 niveaux avant la fin du chrono.</p>' +
    '<div class="reward-list">' +
    '<span class="chip">⏱️ Temps utilisé : ' + utilise + '</span>' +
    '<span class="chip">💀 ' + state.totalKills + ' ennemis</span>' +
    '<span class="chip">❤️ ' + state.vies + ' vies</span>' +
    '</div>' +
    '<h2>Voulez-vous être remboursé ?</h2>' +
    '<p class="ov-sub">Un remboursement rendrait cette belle aventure gratuite… à toi de voir.</p>' +
    '<div class="btn-row">' +
    '<button class="btn" id="btn-oui">Oui, je veux être remboursé</button>' +
    '<button class="btn alt" id="btn-non">Non, je garde le jeu</button>' +
    '</div>',
    (carte) => {
      carte.querySelector('#btn-oui').addEventListener('click', () => afficherFinRemboursement(true));
      carte.querySelector('#btn-non').addEventListener('click', () => afficherFinRemboursement(false));
    }
  );
}

function afficherFinRemboursement(rembourse) {
  afficherOverlay(
    '<div class="ov-hero">' + (rembourse ? '💸' : '🌻') + '</div>' +
    '<h1>' + (rembourse ? 'Remboursement accordé !' : 'Belle aventure gardée') + '</h1>' +
    '<p class="ov-sub">' + (rembourse
      ? 'Le développeur te rend chaque pièce. Merci d\'avoir défendu la prairie !'
      : 'Tu gardes ton jeu et tu soutiens la prairie. Merci beaucoup !') + '</p>' +
    '<div class="reward-list">' +
    '<span class="chip">🏆 4 niveaux terminés</span>' +
    '<span class="chip">💀 ' + state.totalKills + ' ennemis</span>' +
    '<span class="chip">⏳ ' + formatTemps(echeance - Date.now()) + ' restantes</span>' +
    '</div>' +
    '<div class="btn-row">' +
    '<button class="btn" id="btn-rejouer">Rejouer</button>' +
    '<button class="btn alt" id="btn-nouveau-defi">Nouveau défi (2 h)</button>' +
    '</div>',
    (carte) => {
      carte.querySelector('#btn-rejouer').addEventListener('click', () => location.reload());
      carte.querySelector('#btn-nouveau-defi').addEventListener('click', () => {
        reinitialiserChrono();
        location.reload();
      });
    }
  );
}

/* ============================================================
   15. INTERACTIONS SOURIS ET TACTILE
   ============================================================ */
const fantome = new THREE.Group();
const fantomeDisque = new THREE.Mesh(geoFxCercle, new THREE.MeshBasicMaterial({
  color: '#8ce06a', transparent: true, opacity: 0.35, depthWrite: false,
}));
fantomeDisque.rotation.x = -Math.PI / 2;
fantomeDisque.position.y = 0.06;
fantomeDisque.scale.setScalar(0.88);
const fantomeAnneau = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 28), new THREE.MeshBasicMaterial({
  color: '#ffffff', transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false,
}));
fantomeAnneau.rotation.x = -Math.PI / 2;
fantomeAnneau.position.y = 0.061;
const fantomePortee = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 48), new THREE.MeshBasicMaterial({
  color: '#f2b636', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false,
}));
fantomePortee.rotation.x = -Math.PI / 2;
fantomePortee.position.y = 0.055;
fantomePortee.visible = false;
fantome.add(fantomeDisque, fantomeAnneau, fantomePortee);
fantome.visible = false;
scene.add(fantome);

function majFantome() {
  if (state.phase !== 'playing' || !state.outil || !state.survol) {
    fantome.visible = false;
    return;
  }
  const { x, z } = state.survol;
  const p = celluleVersMonde(x, z);
  fantome.position.set(p.x, 0, p.z);
  fantome.visible = true;
  const refus = raisonRefus(x, z, state.outil);
  const couleur = refus ? '#e2634e' : '#8ce06a';
  fantomeDisque.material.color.set(couleur);
  fantomeAnneau.material.color.set(refus ? '#ffb0a0' : '#ffffff');
  if (state.outil !== 'barriere' && TOURS[state.outil] && TOURS[state.outil].portee) {
    fantomePortee.visible = true;
    fantomePortee.scale.setScalar(TOURS[state.outil].portee);
  } else {
    fantomePortee.visible = false;
  }
}

canvas.addEventListener('pointermove', (ev) => {
  if (ev.pointerType !== 'mouse') return;
  state.survol = celluleDepuisEvenement(ev);
  majFantome();
});

canvas.addEventListener('pointerleave', () => {
  state.survol = null;
  fantome.visible = false;
});

canvas.addEventListener('pointerdown', (ev) => {
  if (state.phase !== 'playing') return;
  const cellule = celluleDepuisEvenement(ev);
  if (!cellule) return;
  if (!state.outil) {
    toast('Choisis une construction dans le menu du bas, puis touche une case.');
    return;
  }
  placer(cellule.x, cellule.z, state.outil);
  state.survol = cellule;
  majFantome();
});

btnPause.addEventListener('click', () => {
  if (state.phase === 'playing') mettreEnPause();
  else if (state.phase === 'paused') reprendre();
});

btnVitesse.addEventListener('click', () => {
  state.vitesse = state.vitesse === 2 ? 1 : 2;
  syncHUD();
});

carteVague.addEventListener('click', () => {
  if (state.phase === 'playing' && state.phaseVague === 'prep') state.prep = 0.01;
});

window.addEventListener('keydown', (ev) => {
  if (ev.code === 'Space') {
    ev.preventDefault();
    if (state.phase === 'playing') mettreEnPause();
    else if (state.phase === 'paused') reprendre();
    return;
  }
  if (ev.key === 'Escape') {
    state.outil = null;
    majCartes();
    majHint();
    majFantome();
    return;
  }
  if (ev.key >= '1' && ev.key <= '8') {
    choisirOutil(ORDRE_TOURS[Number(ev.key) - 1]);
    return;
  }
  if (ev.key === 'b' || ev.key === 'B') choisirOutil('barriere');
});

/* ============================================================
   16. BOUCLE DE JEU ET DÉMARRAGE
   ============================================================ */
let dernierTemps = performance.now();
let accumulationHUD = 0;

function boucle(now) {
  requestAnimationFrame(boucle);
  const brut = Math.min(0.05, Math.max(0, (now - dernierTemps) / 1000));
  dernierTemps = now;

  if (state.phase === 'playing') {
    const dt = brut * state.vitesse;
    majVagues(dt);
    majTours(dt);
    majProjectiles(dt);
    majAbeilles(dt);
    majEnnemis(dt);
    majEffets(dt);
    majCraters(dt);
    verifierFinVague();
  }
  majAmbiance(brut);

  accumulationHUD += brut;
  if (accumulationHUD >= 0.2) {
    accumulationHUD = 0;
    syncHUD();
    majChrono();
  }
  renderer.render(scene, camera);
}

/* Mise en route. */
construireMonde();
construireCartes();
redimensionner();
rafraichirChemin();
syncHUD();
majChrono();
requestAnimationFrame(boucle);

if (echeance <= Date.now()) {
  afficherTempsEcoule();
} else {
  afficherMenu();
}


