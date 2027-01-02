// SCREEN 2: one star system. The star in the middle, planets on orbit lines,
// each planet with its dock (an OUTPOST on the surface, or a STATION in orbit).

import * as THREE from "three";
import { getDock, getPlanetsOfSystem, getSystem, type Dock, type Planet, type Seed } from "../universe";
import { RENDER_HEIGHT, RENDER_WIDTH } from "../settings";
import { chooseLook, hasCloud, outpostSpot, surfaceColour, type EarthStyle, type PlanetLook } from "./planetlook";
import {
  clamp,
  dockKindLabel,
  faceShade,
  hexToNumber,
  nearestScreenPoint,
  planetDisplayRadius,
  planetOrbitPosition,
  planetTypeLabel,
  starDisplayRadius,
  type ScreenPoint,
} from "./helpers";
import type { AssetModel } from "./assets";
import { makeBackdrop, reseedBackdrop } from "./backdrop";
import type { Hud } from "./hud";
import type { SkyLayer } from "./galaxy/skylayer";
import type { SkyFunctions } from "./galaxy/universefield";
import { OrbitView } from "./input";
import { buildDockModel } from "./models3d";
import { fitDistance, focusDistance, orbitRadii, planetDetail, planetFootprint, stationOrbitFor, systemSummary } from "./systemlayout";
import { markParts, type MarkStyle } from "./systemmarks";
import type { Screen } from "./screen";
import { makeSystemSkyLayer, renderWithSky } from "./systemsky";
import {
  STARFIELD_COUNT,
  SYSTEM_LANE_DOCK,
  SYSTEM_LANE_OLD,
  SYSTEM_LANE_SCENERY,
  SYSTEM_MARK_STYLE,
  SYSTEM_MIN_ZOOM_DIST,
  SYSTEM_OUTPOST_SCALE,
  SYSTEM_OUTPOST_SCALE_MAX,
  SYSTEM_OUTPOST_SCALE_MIN,
  SYSTEM_SKY_IDLE_MS,
  SYSTEM_STATION_SCALE,
  SYSTEM_OLD_OUTPOST_WIDTH,
  SYSTEM_OLD_STATION_WIDTH,
  TAP_RADIUS_PX,
} from "./settings";
import type { StateStore } from "./state";

export interface SystemViewOptions {
  seed: Seed;
  host: HTMLElement; // the canvas
  hud: Hud;
  state: StateStore;
  /**
   * The universe's sky functions (the same ones the galaxy map gets). With them the system view draws a very faint galaxy sky behind
   * everything, from where the system is. Without them (null or left out: the developer pages) the view looks exactly as before.
   */
  sky?: SkyFunctions | null;
}

interface PlanetEntry {
  planet: Planet;
  /** Null for a planet without a dock: it is only scenery (drawn and tappable for its info, but you cannot travel there). */
  dock: Dock | null;
  group: THREE.Group;
  radius: number;
  /** The dock design drawn small next to the planet (blinking lights, the station ring turning). */
  model: AssetModel | null;
  /** Set only for stations: they slowly circle their planet. */
  station: { object: THREE.Object3D; orbit: number; angle: number } | null;
}

export function disposeAll(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(material)) material.forEach((m) => m.dispose());
    else if (material) material.dispose();
  });
}

/** What extras a planet gets. Rings and clouds are off where they would cut through the dock (docked views). */
export interface PlanetExtras {
  rings?: boolean;
  clouds?: boolean;
  /** How high the clouds float, as a share of the radius (default 0.05). Lower near a station that sits close above. */
  cloudLift?: number;
  /** Only for the /planets.html comparison of Earth looks (7f); the game leaves it out (mix of A and C). */
  earthStyle?: EarthStyle;
  /**
   * The ground under a docked outpost (7f, 3o): turn the pattern so an ordinary spot is at the top, where the outpost stands: a coast
   * on an Earth-like, otherwise mid-latitude land on the planet's own ground colours, never an ice cap (see outpostSpot).
   */
  outpostGround?: boolean;
  /**
   * Stage 3t: turn the ball a hair so ONE flat triangle (the roomiest one near the top) lies level at the top. The outpost camp stands
   * on its centre. The facet is left in `mesh.userData.facet` (see LevelFacet).
   */
  levelFacet?: boolean;
}

/** The flat triangle at the top of a levelled ball, in the ball's own coordinates (its centre at 0,0,0). */
export interface LevelFacet {
  /** Height of the flat triangle above the ball's centre. */
  y: number;
  /** Where the triangle's middle is (sideways). */
  x: number;
  z: number;
  /** Radius of the biggest circle that fits inside the triangle. */
  inradius: number;
  /** Edge length of the triangle (longest side). */
  edge: number;
}

/** Finds the roomiest triangle within about 6 degrees of the top, turns the geometry so it lies level, and describes it. */
export function levelTopFacet(geometry: THREE.BufferGeometry): LevelFacet {
  const pos = geometry.getAttribute("position");
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  let best = -1;
  let bestIn = -1;
  const bestN = new THREE.Vector3();
  for (let f = 0; f + 2 < pos.count; f += 3) {
    a.fromBufferAttribute(pos, f);
    b.fromBufferAttribute(pos, f + 1);
    c.fromBufferAttribute(pos, f + 2);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    nrm.crossVectors(ab, ac);
    const area2 = nrm.length();
    nrm.normalize();
    if (nrm.dot(a) < 0) nrm.negate(); // outward
    if (nrm.y < Math.cos(0.105)) continue;
    const perimeter = ab.length() + ac.length() + b.distanceTo(c);
    const inr = area2 / perimeter; // inradius = area / half the perimeter = area2 / perimeter
    if (inr > bestIn) {
      bestIn = inr;
      best = f;
      bestN.copy(nrm);
    }
  }
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(bestN, new THREE.Vector3(0, 1, 0)));
  const p2 = geometry.getAttribute("position");
  a.fromBufferAttribute(p2, best);
  b.fromBufferAttribute(p2, best + 1);
  c.fromBufferAttribute(p2, best + 2);
  return {
    y: (a.y + b.y + c.y) / 3,
    x: (a.x + b.x + c.x) / 3,
    z: (a.z + b.z + c.z) / 3,
    inradius: bestIn,
    edge: Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)),
  };
}

/**
 * A planet is a low-poly ball. Its patches are colored once (flat colours + 4 brightness steps), no lights needed.
 * The colours, ice caps, craters, stripes, clouds and rings come from the planet's LOOK (src/render/planetlook.ts,
 * Agent 7c option B), picked from its id: the same planet always looks the same, and src/universe is untouched.
 */
export function makePlanetMesh(planet: Planet, radius: number, toStar: THREE.Vector3, detail = 2, extras: PlanetExtras = {}): THREE.Mesh {
  const look = chooseLook(planet, extras.earthStyle);
  // Outpost ground: bring an ordinary spot (not a cap) to the top (the pattern turns; the ball does not).
  const spot = extras.outpostGround ? outpostSpot(planet.type, look) : null;
  const turn = spot ? new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(spot.x, spot.y, spot.z)) : null;
  const pick = new THREE.Vector3();
  const geometry = new THREE.IcosahedronGeometry(radius, detail); // not indexed: every triangle has its own 3 corners
  const facet = extras.levelFacet ? levelTopFacet(geometry) : null;
  const position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  const base = new THREE.Color();
  const n = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let face = 0; face + 2 < position.count; face += 3) {
    n.set(0, 0, 0);
    for (let k = 0; k < 3; k++) n.add(v.set(position.getX(face + k), position.getY(face + k), position.getZ(face + k)));
    n.normalize();
    if (turn) pick.copy(n).applyQuaternion(turn);
    else pick.copy(n);
    const c = surfaceColour(planet.type, look, pick.x, pick.y, pick.z);
    base.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
    const shade = faceShade(n.dot(toStar));
    for (let k = 0; k < 3; k++) {
      colors[(face + k) * 3] = base.r * shade;
      colors[(face + k) * 3 + 1] = base.g * shade;
      colors[(face + k) * 3 + 2] = base.b * shade;
    }
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true }));
  if (facet) mesh.userData.facet = facet;
  if (extras.clouds !== false && look.clouds) {
    const clouds = makeCloudShell(look, radius, toStar, Math.min(detail, 5), extras.cloudLift ?? 0.05);
    if (clouds) mesh.add(clouds);
  }
  if (extras.rings !== false && look.rings) mesh.add(makeRings(look, radius, toStar));
  return mesh;
}

/** Cloud patches: a slightly bigger ball that keeps only its cloudy triangles, white with the same 4 light steps. */
function makeCloudShell(look: PlanetLook, radius: number, toStar: THREE.Vector3, detail: number, lift: number): THREE.Mesh | null {
  const shell = new THREE.IcosahedronGeometry(radius * (1 + lift), Math.max(2, detail));
  const p = shell.getAttribute("position");
  const pos: number[] = [];
  const col: number[] = [];
  const n = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let face = 0; face + 2 < p.count; face += 3) {
    n.set(0, 0, 0);
    for (let k = 0; k < 3; k++) n.add(v.set(p.getX(face + k), p.getY(face + k), p.getZ(face + k)));
    n.normalize();
    if (!hasCloud(look, n.x, n.y, n.z)) continue;
    const shade = faceShade(n.dot(toStar));
    for (let k = 0; k < 3; k++) {
      pos.push(p.getX(face + k), p.getY(face + k), p.getZ(face + k));
      col.push(shade, shade, shade);
    }
  }
  shell.dispose();
  if (pos.length === 0) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false }));
  m.name = "clouds";
  return m;
}

/** Rings: flat bands in rock colours, tilted; the half facing away from the star is a step darker. */
function makeRings(look: PlanetLook, radius: number, toStar: THREE.Vector3): THREE.Group {
  const group = new THREE.Group();
  group.name = "rings";
  const lit = toStar.y >= 0 ? 1 : 0.72; // which face of the ring plane the star lights
  for (const band of look.rings ?? []) {
    const geo = new THREE.RingGeometry(radius * band.inner, radius * band.outer, RING_SEGMENTS, 1);
    const c = new THREE.Color().setRGB(band.colour[0], band.colour[1], band.colour[2], THREE.SRGBColorSpace).multiplyScalar(lit);
    const mat = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity: band.opacity, depthWrite: false });
    group.add(new THREE.Mesh(geo, mat));
  }
  group.rotation.x = Math.PI / 2 - look.ringTilt.x;
  group.rotation.y = look.ringTilt.y;
  return group;
}

/** Segments around each ring band (2 triangles each). 40 keeps rings round enough at the game's low resolution. */
export const RING_SEGMENTS = 40;

// Kept for the viewer's "compare with old shape" (models.html). The game screens use Agent 8's designs now.
/** OUTPOST: a little building (box + pointed roof) standing on the planet surface, on the side facing outwards. */
export function makeOutpost(planet: Planet, radius: number, outward: THREE.Vector3): THREE.Group {
  const s = clamp(radius * 0.8, 0.6, 1.1);
  const group = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.55 * s, 0.35 * s, 0.55 * s), new THREE.MeshBasicMaterial({ color: 0xfff0b8 }));
  wall.position.y = 0.175 * s;
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(0.4 * s, 0.4 * s, 4),
    new THREE.MeshBasicMaterial({ color: hexToNumber(planet.colors.accent) }),
  );
  roof.position.y = 0.35 * s + 0.2 * s;
  roof.rotation.y = Math.PI / 4;
  group.add(wall, roof);
  // Stand it on the surface, tilted so it faces away from the star (towards the camera's usual side).
  const up = new THREE.Vector3(0, 1, 0);
  const dir = outward.clone().multiplyScalar(0.6).add(up.clone().multiplyScalar(0.8)).normalize();
  group.position.copy(dir).multiplyScalar(radius * 0.97);
  group.quaternion.setFromUnitVectors(up, dir);
  return group;
}

// Kept for the viewer's "compare with old shape" (models.html). The game screens use Agent 8's designs now.
/** STATION: a small boxy body with two flat solar wings. */
export function makeStation(): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.7), new THREE.MeshBasicMaterial({ color: 0xe3e7ff }));
  const wingMaterial = new THREE.MeshBasicMaterial({ color: 0x4fc3ff });
  const wings = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.5), wingMaterial);
  group.add(body, wings);
  return group;
}

export class SystemViewScreen implements Screen {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(50, RENDER_WIDTH / RENDER_HEIGHT, 0.05, 700);

  private view: OrbitView;
  private content = new THREE.Group();
  private entries: PlanetEntry[] = [];
  private selectionMarker: THREE.LineSegments;
  private selected = -1;
  private systemName = "";
  private starLabel = "";
  private temp = new THREE.Vector3();
  private clockT = 0;
  private systemId: number | null = null;
  /** The plain background dots; each system has its own pattern (set in open()). */
  private readonly backdrop = makeBackdrop(STARFIELD_COUNT, 450);
  private markStyle: MarkStyle = SYSTEM_MARK_STYLE;
  private summary = "";
  private triangles = 0;
  private fitDist = 40;
  private footprints: number[] = [];
  /** The faint galaxy sky behind everything (null = the app gave no sky functions). */
  private readonly sky: SkyLayer | null;

  constructor(private opts: SystemViewOptions) {
    this.sky = opts.sky ? makeSystemSkyLayer(opts.sky) : null;
    this.scene.add(this.backdrop);
    this.scene.add(this.content);

    this.selectionMarker = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
      new THREE.LineBasicMaterial({ color: 0xffffff }),
    );
    this.selectionMarker.visible = false;
    this.scene.add(this.selectionMarker);

    this.view = new OrbitView(this.camera, opts.host, SYSTEM_MIN_ZOOM_DIST, 90, 40);
    this.view.onTap = (x, y) => this.handleTap(x, y);
  }

  /** Marks docks with bright orbit lines ("A", the default) or the old look ("off"). Rebuilds the picture but keeps the camera. */
  setMarkStyle(style: MarkStyle): void {
    this.markStyle = style;
    if (this.systemId === null) return;
    const { yaw, pitch, dist } = this.view;
    this.open(this.systemId);
    this.view.yaw = yaw;
    this.view.pitch = pitch;
    this.view.dist = clamp(dist, this.view.minDist, this.view.maxDist);
  }

  /** How many triangles the whole picture has now (planets, clouds, rings, star and dock models). For the preview readout. */
  triangleCount(): number {
    return this.triangles;
  }

  /** Builds the picture of one system. Call before enter(). */
  open(systemId: number): boolean {
    const { seed } = this.opts;
    const system = getSystem(seed, systemId);
    if (!system) return false;

    // Throw away the previous system.
    disposeAll(this.content);
    this.content.clear();
    this.entries = [];
    this.selected = -1;
    this.selectionMarker.visible = false;
    this.systemName = system.name;
    this.starLabel = system.star.label;

    const star = new THREE.Mesh(
      new THREE.IcosahedronGeometry(starDisplayRadius(system.star.radius), 1),
      new THREE.MeshBasicMaterial({ color: hexToNumber(system.star.color) }),
    );
    this.content.add(star);

    const parts = markParts(this.markStyle);
    const planets = getPlanetsOfSystem(seed, system.id);
    const docks = planets.map((planet) => getDock(seed, planet.id)); // null: this planet has no dock
    const radii = planets.map((planet) => planetDisplayRadius(planet.type, planet.radius));
    const footprints = planets.map((planet, i) => {
      const ringOuter = Math.max(0, ...(chooseLook(planet).rings ?? []).map((band) => band.outer));
      return planetFootprint(radii[i] ?? 1, docks[i]?.kind === "STATION", ringOuter);
    });
    const orbits = orbitRadii(footprints, starDisplayRadius(system.star.radius));
    const laneMaterial = (hasDock: boolean): THREE.LineBasicMaterial =>
      new THREE.LineBasicMaterial({ color: !parts.lanes ? SYSTEM_LANE_OLD : hasDock ? SYSTEM_LANE_DOCK : SYSTEM_LANE_SCENERY });
    const dockLane = laneMaterial(true);
    const sceneryLane = laneMaterial(false);

    let outermost = 6;
    planets.forEach((planet, index) => {
      const dock = docks[index] ?? null;
      const radius = radii[index] ?? 1;
      const orbit = orbits[index] ?? 5;
      outermost = Math.max(outermost, orbit + (footprints[index] ?? 1));

      // Orbit line: bright for a planet with a dock, dim for scenery.
      const ring: THREE.Vector3[] = [];
      for (let i = 0; i < 64; i++) {
        const p = planetOrbitPosition(orbit, i / 64);
        ring.push(new THREE.Vector3(p.x, 0, p.z));
      }
      this.content.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ring), dock ? dockLane : sceneryLane));

      // Planet. Crowded systems use lighter balls: see planetDetail.
      const at = planetOrbitPosition(orbit, planet.orbitPhase);
      const group = new THREE.Group();
      group.position.set(at.x, 0, at.z);
      const outward = new THREE.Vector3(at.x, 0, at.z).normalize();
      const toStar = outward.clone().negate();
      group.add(makePlanetMesh(planet, radius, toStar, planetDetail(planets.length, planet.type === "GAS")));

      // The dock: the design picked for it, drawn small. (Its own `parking` spot is at the model's origin.)
      // A planet without a dock gets no model at all.
      const built = dock ? buildDockModel(dock.kind, planet.id, planet) : null;
      const model = built ? built.model : null;
      // A new port (stage 3t) is hundreds of units wide and not centred on its origin: centre it by its bounding box and scale it by
      // its measured size, so it keeps the apparent size the old docks had (an old outpost was about 20 wide, an old station about 40).
      let sized: THREE.Object3D | null = model ? model.group : null;
      let sizeFactor = 1;
      if (built && model && built.isNewPort) {
        const box = new THREE.Box3().setFromObject(model.group);
        const cx = (box.min.x + box.max.x) / 2;
        const cz = (box.min.z + box.max.z) / 2;
        const wrapper = new THREE.Group();
        model.group.position.set(-cx, -box.min.y, -cz);
        wrapper.add(model.group);
        sized = wrapper;
        const w = box.max.x - box.min.x;
        const l = box.max.z - box.min.z;
        sizeFactor = (built.kind === "OUTPOST" ? SYSTEM_OLD_OUTPOST_WIDTH : SYSTEM_OLD_STATION_WIDTH) / Math.max(w, l, box.max.y - box.min.y);
      }
      let station: PlanetEntry["station"] = null;
      if (!model || !dock) {
        // scenery only
      } else if (dock.kind === "OUTPOST") {
        const scale = clamp(radius * SYSTEM_OUTPOST_SCALE, SYSTEM_OUTPOST_SCALE_MIN, SYSTEM_OUTPOST_SCALE_MAX) * sizeFactor;
        const object = sized ?? model.group;
        const up = new THREE.Vector3(0, 1, 0);
        const dir = outward.clone().multiplyScalar(0.6).add(up.clone().multiplyScalar(0.8)).normalize();
        object.scale.setScalar(scale);
        object.position.copy(dir).multiplyScalar(radius * 0.985);
        object.quaternion.setFromUnitVectors(up, dir);
        group.add(object);
      } else {
        const object = sized ?? model.group;
        const orbitAroundPlanet = stationOrbitFor(radius);
        object.scale.setScalar(SYSTEM_STATION_SCALE * sizeFactor);
        group.add(object);
        station = { object, orbit: orbitAroundPlanet, angle: planet.index * 1.7 };
        object.position.set(Math.cos(station.angle) * orbitAroundPlanet, Math.sin(station.angle) * orbitAroundPlanet * 0.3, Math.sin(station.angle) * orbitAroundPlanet);
      }

      this.content.add(group);
      this.entries.push({ planet, dock, group, radius, model, station });
    });

    this.systemId = system.id;
    reseedBackdrop(this.backdrop, STARFIELD_COUNT, 450, system.id);
    this.sky?.setPosition(system.position); // the galaxy sky as seen from this system (rebuilt only in another sky cell)
    this.summary = systemSummary(
      planets.length,
      docks.filter((d): d is Dock => d !== null).map((d) => ({ name: d.name, kind: dockKindLabel(d.kind) })),
    );
    this.triangles = this.countTriangles();

    // Camera: far enough that every planet fits, with the same look-down angle as before.
    this.view.pitch = 0.6;
    this.view.yaw = 0.7;
    this.view.maxDist = clamp(outermost * 3, 30, 120);
    this.view.dist = clamp(fitDistance(outermost, this.camera.fov, this.camera.aspect, this.view.pitch), 14, this.view.maxDist);
    this.view.resetFocus(); // looking at the star again
    this.fitDist = this.view.dist;
    this.footprints = footprints;
    return true;
  }

  enter(): void {
    this.view.attach();
    this.opts.hud.setTitle(`SYSTEM - ${this.systemName} (${this.starLabel})`);
    this.refreshHud();
  }

  exit(): void {
    this.view.detach();
  }

  update(seconds: number): void {
    this.view.glide(seconds);
    this.view.apply();
    this.clockT += seconds;
    for (const entry of this.entries) {
      entry.model?.update(this.clockT); // blinking lights, the ring habitat turning
      const st = entry.station;
      if (!st) continue;
      st.angle += seconds * 0.6;
      st.object.position.set(Math.cos(st.angle) * st.orbit, Math.sin(st.angle) * st.orbit * 0.3, Math.sin(st.angle) * st.orbit);
    }
    const chosen = this.entries[this.selected];
    if (chosen) {
      this.selectionMarker.position.copy(chosen.group.position);
      this.selectionMarker.scale.setScalar(chosen.radius * 2.6 + (chosen.station ? chosen.station.orbit : 0.6));
      this.selectionMarker.rotation.y += 0.02;
    }
    this.sky?.update(seconds, this.camera); // after view.apply(): the sky turns with the camera
  }

  /**
   * Starts building the faint galaxy sky for a system BEFORE its view is opened (the app calls this for the ship's own system at the
   * start and for a star picked on the map). Only starts a build when the system is in another sky cell than the sky already built.
   */
  prepareSky(systemId: number): void {
    if (!this.sky) return;
    const system = getSystem(this.opts.seed, systemId);
    if (system) this.sky.setPosition(system.position);
  }

  /** Called every frame while ANOTHER screen is showing: spends a few milliseconds on a sky that is being prepared. */
  warmSky(): void {
    this.sky?.warm(SYSTEM_SKY_IDLE_MS);
  }

  /** Draws the faint galaxy sky first (it only turns with the camera), then the system over it. Without a sky: the plain way. */
  render(renderer: THREE.WebGLRenderer): void {
    renderWithSky(renderer, this.sky, this.scene, this.camera);
  }

  private countTriangles(): number {
    let total = 0;
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const g = mesh.geometry;
      total += g.index ? g.index.count / 3 : g.getAttribute("position").count / 3;
    });
    return Math.round(total);
  }

  /**
   * Tap a planet: it selects it AND becomes the middle of the picture (the camera glides there and moves in a little;
   * dragging then circles around that planet). Tap the star or empty space: back to the whole system.
   */
  private handleTap(clientX: number, clientY: number): void {
    const rect = this.opts.host.getBoundingClientRect();
    this.camera.updateMatrixWorld();
    const project = (v: THREE.Vector3): ScreenPoint => {
      this.temp.copy(v).project(this.camera);
      if (this.temp.z > 1) return { x: Infinity, y: Infinity };
      return { x: ((this.temp.x + 1) / 2) * rect.width, y: ((1 - this.temp.y) / 2) * rect.height };
    };
    const points: ScreenPoint[] = this.entries.map((e) => project(e.group.position));
    points.push(project(new THREE.Vector3(0, 0, 0))); // the star is the last point
    const hit = nearestScreenPoint(points, clientX - rect.left, clientY - rect.top, TAP_RADIUS_PX * 1.4);
    if (hit === this.entries.length || hit < 0) {
      // The star, or empty space: unselect and look at the whole system again.
      this.selected = -1;
      this.view.focusOn(0, 0, 0, this.fitDist);
    } else {
      this.selected = hit;
      const chosen = this.entries[hit];
      if (chosen) {
        const p = chosen.group.position;
        this.view.focusOn(p.x, p.y, p.z, focusDistance(this.footprints[hit] ?? 1.5, this.view.dist, this.view.minDist));
      }
    }
    const chosen = this.entries[this.selected];
    this.selectionMarker.visible = chosen !== undefined;
    this.opts.state.set({ selectedPlanetId: chosen ? chosen.planet.id : null });
    this.refreshHud();
  }

  private refreshHud(): void {
    const { hud } = this.opts;
    const chosen = this.entries[this.selected];
    if (chosen) {
      const planet = chosen.planet;
      const dock = chosen.dock;
      const size = `${planet.radius.toFixed(1)}x Earth size`;
      const second = dock ? `${dockKindLabel(dock.kind)}: ${dock.name}` : "No dock here - nothing to visit";
      hud.setLabel(`${planet.name} - ${planetTypeLabel(planet.type)}, ${size}\n${second}`);
    } else {
      hud.setLabel(this.summary);
    }
    hud.setButtons([]); // the System | Galaxy switch and CLOSE live in src/ui (Agent 5)
  }
}
