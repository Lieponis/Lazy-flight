// Stage S2 Part C (Agent 5): "CHOOSE YOUR FIRST SHIP", shown once after PLAY in a NEW game only (no save).
// Andy chose A: one ship at a time, a big turning 3D ship (render's own ship models, read-only, like the title scene),
// ‹ › arrows, swipe and dots, the name, role, one fun line, CARGO/CABIN/TANK, and FLY THIS ONE.
// The small 3D picture lives only while this screen shows and is freed completely after the choice.

import * as THREE from "three";
import { buildShipModel } from "../render/models3d";
import { button, el } from "./dom";
import { SHIP_PICK_BUTTON, SHIP_PICK_HINT, SHIP_PICK_TITLE, shipPickChoices, stepPick, type ShipPickText } from "./shippicklogic";
import { lowResSize } from "./titlelogic";

export class ShipPicker {
  private root = el("div", "ui-shippick");
  private stage = el("div", "ui-shippick-stage");
  private nameEl = el("div", "ui-shippick-name");
  private roleEl = el("div", "ui-shippick-role");
  private lineEl = el("div", "ui-shippick-line");
  private statsEl = el("div", "ui-shippick-stats");
  private dots = el("div", "ui-shippick-dots");
  private choices: ShipPickText[] = shipPickChoices();
  private index = 0;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  private holder: THREE.Group | null = null;
  private raf = 0;
  private t0 = performance.now();
  private observer: ResizeObserver | null = null;
  private touchX: number | null = null;
  private onResize = (): void => this.resize();

  constructor(parent: HTMLElement, private onChoose: (shipId: string) => void) {
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "Choose your first ship");
    const title = el("div", "ui-shippick-title", SHIP_PICK_TITLE);
    const left = button("‹", "ui-shippick-arrow ui-shippick-left", () => this.step(-1));
    const right = button("›", "ui-shippick-arrow ui-shippick-right", () => this.step(1));
    left.setAttribute("aria-label", "Previous ship");
    right.setAttribute("aria-label", "Next ship");
    this.stage.append(left, right);
    const info = el("div", "ui-shippick-info");
    info.append(this.nameEl, this.roleEl, this.lineEl, this.statsEl);
    const go = button(SHIP_PICK_BUTTON, "ui-btn-primary ui-btn-wide ui-shippick-go", () => this.choose());
    this.root.append(title, this.stage, this.dots, info, go, el("div", "ui-shippick-hint", SHIP_PICK_HINT));
    this.root.addEventListener("touchstart", (e) => (this.touchX = e.touches[0]?.clientX ?? null), { passive: true });
    this.root.addEventListener("touchend", (e) => {
      const x = e.changedTouches[0]?.clientX;
      if (this.touchX !== null && x !== undefined && Math.abs(x - this.touchX) > 40) this.step(x < this.touchX ? 1 : -1);
      this.touchX = null;
    });
    this.root.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") this.step(-1);
      else if (e.key === "ArrowRight") this.step(1);
    });
    parent.append(this.root);
    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: "low-power" });
      this.renderer.setPixelRatio(1);
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.domElement.className = "ui-shippick-3d";
      this.stage.prepend(this.renderer.domElement);
    } catch {
      this.renderer = null; // no 3D: the name and numbers still show
    }
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(3, 4, 5);
    this.scene.add(sun);
    this.show();
    this.resize();
    window.addEventListener("resize", this.onResize);
    if (typeof ResizeObserver !== "undefined") {
      this.observer = new ResizeObserver(this.onResize);
      this.observer.observe(this.stage);
    }
    this.raf = requestAnimationFrame(this.frame);
    go.focus({ preventScroll: true });
  }

  private step(d: number): void {
    this.index = stepPick(this.index, d, this.choices.length);
    this.show();
  }

  private choose(): void {
    const c = this.choices[this.index];
    if (c) this.onChoose(c.id);
  }

  private show(): void {
    const c = this.choices[this.index];
    if (!c) return;
    this.nameEl.textContent = c.name;
    this.roleEl.textContent = c.role;
    this.lineEl.textContent = c.line;
    this.statsEl.textContent = c.stats;
    this.dots.replaceChildren(
      ...this.choices.map((_, i) => {
        const d = button(i === this.index ? "●" : "○", "ui-shippick-dot", () => {
          this.index = i;
          this.show();
        });
        d.setAttribute("aria-label", `Ship ${i + 1}`);
        return d;
      }),
    );
    this.buildModel(c.id);
  }

  private buildModel(id: string): void {
    if (this.holder) {
      this.scene.remove(this.holder);
      this.free(this.holder);
      this.holder = null;
    }
    try {
      const g = buildShipModel(id).group;
      const box = new THREE.Box3().setFromObject(g);
      const centre = box.getCenter(new THREE.Vector3());
      const radius = Math.max(0.001, 0.5 * box.getSize(new THREE.Vector3()).length());
      g.position.sub(centre);
      const holder = new THREE.Group();
      holder.add(g);
      holder.rotation.x = 0.35;
      this.holder = holder;
      this.scene.add(holder);
      // Fit the ship in view, whatever its size.
      const dist = radius / Math.sin(THREE.MathUtils.degToRad(this.camera.fov / 2)) * 1.05;
      this.camera.position.set(0, 0, dist);
      this.camera.near = dist / 50;
      this.camera.far = dist * 4;
      this.camera.lookAt(0, 0, 0);
      this.camera.updateProjectionMatrix();
    } catch {
      this.holder = null;
    }
  }

  private resize(): void {
    if (!this.renderer) return;
    const w = Math.max(1, this.stage.clientWidth);
    const h = Math.max(1, this.stage.clientHeight);
    const s = lowResSize(w, h);
    this.renderer.setSize(s.w, s.h, false);
    this.camera.aspect = s.w / s.h;
    this.camera.updateProjectionMatrix();
  }

  private frame = (): void => {
    const t = (performance.now() - this.t0) / 1000;
    if (this.holder) this.holder.rotation.y = t * 0.6;
    if (this.renderer) {
      try {
        this.renderer.render(this.scene, this.camera);
      } catch {
        // a lost drawing context must not stop the choice
      }
    }
    this.raf = requestAnimationFrame(this.frame);
  };

  private free(o: THREE.Object3D): void {
    o.traverse((x) => {
      const m = x as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((y) => y.dispose());
      else mat?.dispose();
    });
  }

  /** Removes the screen and frees the graphics memory. */
  dispose(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.onResize);
    this.observer?.disconnect();
    if (this.holder) this.free(this.holder);
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      this.renderer = null;
    }
    this.root.remove();
  }
}
