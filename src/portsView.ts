// VIEWER HELPERS FOR THE NEW STATIONS AND OUTPOSTS (stage PORTS, Agent 8). Used only by /models.html; the game never imports this.
//   - "ships for scale": Agent 9's approved small / medium / large ship concepts, grey, at the size bands of docs/SIZE-TABLE.md;
//   - "approved concept": Agent 9's grey concept of the design, for the side-by-side comparison;
//   - a frames-per-second counter (for the phone speed check).

import * as THREE from "three";
import { shadeFor } from "./render/assets/kit";
import { SCALE_SHIP_SPECS, type ShipClass } from "./render/assets/portShips";
import { SCALE_SHIPS_SRC } from "./render/assets/scaleShipsData";
import type { AssetModel } from "./render/assets/types";
import hexhavenConcept from "../docs/concepts/station-architect/hexhaven/model.js?raw";
import stackConcept from "../docs/concepts/station-architect/stackopolis/model.js?raw";
import bubbleConcept from "../docs/concepts/station-architect/double-bubble/model.js?raw";
import eurekaConcept from "../docs/concepts/station-architect/eureka-loop/model.js?raw";
import crunchConcept from "../docs/concepts/station-architect/crunchworks/model.js?raw";
import spannerConcept from "../docs/concepts/station-architect/spanner-rock/model.js?raw";
import haggleConcept from "../docs/concepts/station-architect/haggle-harbour/model.js?raw";
import passengerHubConcept from "../docs/concepts/station-architect/passenger-hub-v4/model.js?raw";

/** Agent 9's concept code of each design (the body of `build(THREE, ship, partMaterial, addPart, addGroupPart)`). */
const CONCEPTS: Record<string, string> = {
  "station-hexhaven": hexhavenConcept,
  "station-haggle-harbour": haggleConcept,
  "station-spanner-rock": spannerConcept,
  "outpost-crunchworks": crunchConcept,
  "outpost-eureka-loop": eurekaConcept,
  "station-double-bubble": bubbleConcept,
  "outpost-stackopolis": stackConcept,
  "outpost-passenger-hub-v4": passengerHubConcept,
};

export const hasConcept = (assetId: string): boolean => assetId in CONCEPTS;

const GHOST = new THREE.Color(0xa9bbd6);

/** Turns a concept (grey, unshaded materials) into flat four-step shaded vertex colours, like the game's models. */
function ghostify(root: THREE.Object3D, tint: THREE.Color = GHOST): void {
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  root.updateMatrixWorld(true);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    g.deleteAttribute("normal");
    g.deleteAttribute("uv");
    const pos = g.getAttribute("position");
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i + 2 < pos.count; i += 3) {
      // shade by the direction the face has in the WORLD (the mesh may be turned or scaled)
      a.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(pos, i + 1).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(pos, i + 2).applyMatrix4(mesh.matrixWorld);
      n.subVectors(b, a).cross(c.clone().sub(a)).normalize();
      const s = shadeFor(n);
      for (let k = 0; k < 3; k++) col.set([tint.r * s, tint.g * s, tint.b * s], (i + k) * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    mesh.geometry = g;
    mesh.material = material;
  });
}

function runBuild(code: string, group: THREE.Group): void {
  const partMaterial = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial();
  const addPart = (_k: string, _l: string, m: THREE.Object3D): THREE.Object3D => (group.add(m), m);
  const addGroupPart = (_k: string, _l: string, g: THREE.Object3D): THREE.Object3D => (group.add(g), g);
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  new Function("THREE", "ship", "partMaterial", "addPart", "addGroupPart", code)(THREE, group, partMaterial, addPart, addGroupPart);
}

/** Agent 9's approved concept of a design, grey, at its own size (ground untouched: origin as in the concept). */
export function conceptOf(assetId: string): THREE.Group | null {
  const code = CONCEPTS[assetId];
  if (!code) return null;
  const g = new THREE.Group();
  runBuild(code, g);
  ghostify(g);
  return g;
}

interface ScaleShipDef {
  slug: string;
  build(THREE: unknown, ship: THREE.Group, partMaterial: () => THREE.Material, addPart: (k: string, l: string, m: THREE.Object3D) => THREE.Object3D, addGroupPart: (k: string, l: string, g: THREE.Object3D) => THREE.Object3D): void;
}
let scaleShips: ScaleShipDef[] | null = null;

/** A grey ship of the class, at the game size of SIZE-TABLE, nose to -Z, centred on x and z, lowest point at y = 0. */
export function ghostShip(cls: ShipClass): THREE.Group {
  scaleShips ??= new Function("THREE", `${SCALE_SHIPS_SRC}; return SCALE_SHIPS;`)(THREE) as ScaleShipDef[];
  const spec = SCALE_SHIP_SPECS[cls];
  const def = scaleShips.find((s) => s.slug === spec.slug)!;
  const inner = new THREE.Group();
  def.build(
    THREE,
    inner,
    () => new THREE.MeshBasicMaterial(),
    (_k, _l, m) => (inner.add(m), m),
    (_k, _l, g) => (inner.add(g), g),
  );
  inner.scale.setScalar(spec.scale);
  ghostify(inner, cls === "Small" ? new THREE.Color(0xffc07a) : cls === "Medium" ? new THREE.Color(0x9fe6ff) : new THREE.Color(0xd9a9ff));
  const wrap = new THREE.Group();
  wrap.add(inner);
  wrap.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(wrap);
  inner.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  wrap.updateMatrixWorld(true);
  return wrap;
}

export type ShipLayout = "bays" | "front";
export const PORTS_SHIPS_BAYS = "ports-ships-bays";
export const PORTS_SHIPS_FRONT = "ports-ships-front";

/**
 * Places the three ghost ships for a station: "bays" = each parked on its own bay floor (nose out of the door), "front" = each floating in front of
 * its own door, a little clear of it. Returns labels to draw.
 */
export function shipsForStation(model: AssetModel, layout: ShipLayout): { group: THREE.Group; labels: { text: string; pos: THREE.Vector3 }[] } {
  const out = new THREE.Group();
  const labels: { text: string; pos: THREE.Vector3 }[] = [];
  for (const cls of ["Small", "Medium", "Large"] as const) {
    const park = model.anchors[`parking${cls}`];
    const dock = model.anchors[`dockEntrance${cls}`] ?? model.anchors[`padEntrance${cls}`];
    if (!park || !dock) continue;
    const ship = ghostShip(cls);
    const box = new THREE.Box3().setFromObject(ship);
    const len = box.max.z - box.min.z;
    // Turn so the ship's nose (-Z) points the way the door faces.
    ship.rotation.y = Math.atan2(-dock.dir.x, -dock.dir.z);
    if (layout === "bays" || !model.anchors[`dockEntrance${cls}`]) {
      ship.position.copy(park.pos);
    } else {
      // Centre of the ship on the door's middle line, its tail end clear of the frame by 5 units.
      const p = dock.pos.clone().addScaledVector(dock.dir, len / 2 + 5);
      p.y = dock.pos.y - (box.max.y - box.min.y) / 2;
      ship.position.copy(p);
    }
    out.add(ship);
    ship.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(ship);
    labels.push({ text: `${cls} ship: ${SCALE_SHIP_SPECS[cls].name}`, pos: new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y + 0.8, (b.min.z + b.max.z) / 2) });
  }
  return { group: out, labels };
}

// ------------------------------------------------------------------ frames per second

/** A small counter in the corner of the view: the average frames per second over the last half second. Call `tick()` once per frame. */
export function makeFpsCounter(parent: HTMLElement): { tick(): void } {
  const box = document.createElement("div");
  box.id = "fps";
  box.style.cssText = "position:absolute;right:8px;bottom:8px;font:16px monospace;font-weight:700;background:rgba(0,0,0,0.7);color:#9dffb7;padding:4px 8px;border-radius:4px;pointer-events:none;z-index:5";
  box.textContent = "FPS: ...";
  parent.appendChild(box);
  let frames = 0;
  let last = performance.now();
  return {
    tick(): void {
      frames++;
      const now = performance.now();
      if (now - last >= 500) {
        const fps = Math.round((frames * 1000) / (now - last));
        box.textContent = `FPS: ${fps}`;
        box.style.color = fps >= 50 ? "#9dffb7" : fps >= 30 ? "#ffe9a8" : "#ffb3a8";
        frames = 0;
        last = now;
      }
    },
  };
}
