import * as THREE from 'three';
import { CONFIG } from './config.js';

// Pre-generated canvas textures keyed by building ID
const _texCache = new Map();

function _makeWindowTex(wallColor, cols, rows, size = 256) {
  const key = `${wallColor}-${cols}-${rows}`;
  if (_texCache.has(key)) return _texCache.get(key);

  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');

  // Wall base
  const hex = '#' + wallColor.toString(16).padStart(6, '0');
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, size, size);

  // Slight texture noise
  for (let i = 0; i < 2000; i++) {
    const x = Math.random() * size, y = Math.random() * size;
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.04})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Windows
  const cellW = size / cols;
  const cellH = size / rows;
  const padX = cellW * 0.22, padY = cellH * 0.22;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cellW + padX;
      const y = r * cellH + padY;
      const ww = cellW - padX * 2;
      const wh = cellH - padY * 2;

      // Frame
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(x - 3, y - 3, ww + 6, wh + 6);

      // Glass gradient
      const grad = ctx.createLinearGradient(x, y, x + ww, y + wh);
      grad.addColorStop(0, 'rgba(140,200,240,0.8)');
      grad.addColorStop(1, 'rgba(80,140,200,0.6)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, ww, wh);

      // Reflection shine
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(x + 2, y + 2, ww * 0.35, wh * 0.35);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  _texCache.set(key, tex);
  return tex;
}

export class BuildingSystem {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.selectedDef = null;
    this.ghostMesh = null;
    this.ghostRotation = 0;
    this.placedMeshes = [];

    this._raycaster = new THREE.Raycaster();
    this._groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._hitPoint = new THREE.Vector3();

    // Direct canvas click — most reliable way to detect placement
    document.getElementById('canvas').addEventListener('click', (e) => {
      if (!this.active || !this.selectedDef) return;
      // Recalculate mouse position from the click event directly
      const mouse = new THREE.Vector2(
        (e.clientX / window.innerWidth) * 2 - 1,
        -(e.clientY / window.innerHeight) * 2 + 1,
      );
      this._raycaster.setFromCamera(mouse, this.game.camera.camera);
      const hit = this._raycaster.ray.intersectPlane(this._groundPlane, this._hitPoint);
      if (!hit) return;
      const g = CONFIG.GRID;
      const gx = Math.round(this._hitPoint.x / g) * g;
      const gz = Math.round(this._hitPoint.z / g) * g;
      this._placeAt(gx, gz, this.ghostRotation);
    });

    // Right-click to cancel selection
    document.getElementById('canvas').addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!this.active) return;
      this.selectedDef = null;
      this._clearGhost();
    });
  }

  init() {
    for (const b of this.game.state.placedBuildings) {
      const def = CONFIG.BUILDINGS.find(d => d.id === b.id);
      if (def) {
        const mesh = this._buildMesh(def);
        mesh.position.set(b.x, 0, b.z);
        mesh.rotation.y = b.ry || 0;
        this.game.scene.add(mesh);
        this.placedMeshes.push(mesh);
      }
    }
  }

  activate() {
    this.active = true;
    this.game.ui.showBuildPanel(true);
  }

  deactivate() {
    this.active = false;
    this._clearGhost();
    this.selectedDef = null;
    this.game.ui.showBuildPanel(false);
  }

  selectItem(defId) {
    this.selectedDef = CONFIG.BUILDINGS.find(d => d.id === defId) || null;
    this.ghostRotation = 0;
    this._clearGhost();
    if (this.selectedDef) this._createGhost();
  }

  _createGhost() {
    this.ghostMesh = this._buildMesh(this.selectedDef, true);
    this.game.scene.add(this.ghostMesh);
  }

  _clearGhost() {
    if (this.ghostMesh) {
      this.game.scene.remove(this.ghostMesh);
      this.ghostMesh = null;
    }
  }

  // ─── Mesh builders ───────────────────────────────────────────────────────────

  _buildMesh(def, ghost = false) {
    const group = new THREE.Group();
    const op = ghost ? 0.52 : 1.0;
    const tr = ghost;

    if (def.isTree) {
      this._buildTreeMesh(group, def, tr, op);
    } else if (def.cat === 'roads') {
      this._buildRoadMesh(group, def, tr, op);
    } else if (def.cat === 'buildings') {
      this._buildBuildingMesh(group, def, tr, op);
    } else {
      this._buildDecorationMesh(group, def, tr, op);
    }

    return group;
  }

  _buildTreeMesh(group, def, ghost, op) {
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x7a5c2e, roughness: 0.9, metalness: 0, transparent: ghost, opacity: op,
    });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, 2.5, 7), trunkMat);
    trunk.position.y = 1.25;
    trunk.castShadow = !ghost;
    group.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({
      color: def.color, roughness: 0.85, metalness: 0, transparent: ghost, opacity: op,
    });
    const geo = new THREE.SphereGeometry(1.5, 7, 6);
    for (const [y, r] of [[3.5, 1.0], [4.8, 0.8], [5.8, 0.5]]) {
      const s = new THREE.Mesh(geo, leafMat);
      s.scale.setScalar(r);
      s.position.y = y;
      s.castShadow = !ghost;
      group.add(s);
    }
  }

  _buildRoadMesh(group, def, ghost, op) {
    const mat = new THREE.MeshStandardMaterial({
      color: def.color, roughness: 0.9, metalness: 0.05, transparent: ghost, opacity: op,
    });
    const road = new THREE.Mesh(new THREE.BoxGeometry(def.w, def.h, def.d), mat);
    road.position.y = def.h / 2;
    road.receiveShadow = !ghost;
    group.add(road);

    // Lane markings
    if (!ghost && def.d > def.w) {
      const markMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
      for (let mz = -def.d / 2 + 1; mz < def.d / 2; mz += 2.5) {
        const mark = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.005, 1.0), markMat);
        mark.position.set(0, def.h + 0.003, mz);
        group.add(mark);
      }
    }
  }

  _buildBuildingMesh(group, def, ghost, op) {
    // Window texture
    const winCols = Math.max(1, Math.round(def.w / 2.2));
    const winRows = Math.max(1, Math.round(def.h / 2.0));
    const bodyTex = ghost ? null : _makeWindowTex(def.color, winCols, winRows);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: ghost ? def.color : 0xffffff,
      map: ghost ? null : bodyTex,
      roughness: 0.82, metalness: 0.04,
      transparent: ghost, opacity: op,
    });

    // Foundation
    if (!ghost) {
      const fMat = new THREE.MeshStandardMaterial({ color: 0x999999, roughness: 0.88, metalness: 0.1 });
      const found = new THREE.Mesh(new THREE.BoxGeometry(def.w + 0.6, 0.32, def.d + 0.6), fMat);
      found.position.y = 0.16;
      found.castShadow = found.receiveShadow = true;
      group.add(found);
    }

    // Body
    const body = new THREE.Mesh(new THREE.BoxGeometry(def.w, def.h, def.d), bodyMat);
    body.position.y = def.h / 2 + 0.32;
    body.castShadow = !ghost;
    body.receiveShadow = !ghost;
    group.add(body);

    // Roof
    if (def.roof !== null && def.roof !== undefined) {
      const roofMat = new THREE.MeshStandardMaterial({
        color: def.roof, roughness: 0.75, metalness: 0.05,
        transparent: ghost, opacity: op,
      });
      const roofH = def.h * 0.38;
      const roofBase = Math.max(def.w, def.d) * 0.78;
      const roofGeo = new THREE.ConeGeometry(roofBase, roofH, 4);
      const roofMesh = new THREE.Mesh(roofGeo, roofMat);
      roofMesh.position.y = def.h + 0.32 + roofH / 2;
      roofMesh.rotation.y = Math.PI / 4;
      roofMesh.castShadow = !ghost;
      group.add(roofMesh);

      // Chimney
      if (!ghost && def.w >= 6) {
        const chMat = new THREE.MeshStandardMaterial({ color: 0x8b3a3a, roughness: 0.8, metalness: 0.1 });
        const ch = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.2, 0.7), chMat);
        ch.position.set(def.w * 0.3, def.h + 0.32 + roofH * 0.6, -def.d * 0.25);
        ch.castShadow = true;
        group.add(ch);
      }
    }

    // Door
    if (!ghost) {
      const dMat = new THREE.MeshStandardMaterial({ color: 0x6b3a2a, roughness: 0.85, metalness: 0.1 });
      const door = new THREE.Mesh(new THREE.BoxGeometry(def.w * 0.2, def.h * 0.44, 0.1), dMat);
      door.position.set(0, def.h * 0.22 + 0.32, def.d / 2 + 0.06);
      group.add(door);

      // Door frame trim
      const trimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
      const df = new THREE.Mesh(new THREE.BoxGeometry(def.w * 0.24, def.h * 0.48, 0.06), trimMat);
      df.position.set(0, def.h * 0.23 + 0.32, def.d / 2 + 0.04);
      group.add(df);
    }
  }

  _buildDecorationMesh(group, def, ghost, op) {
    const mat = new THREE.MeshStandardMaterial({
      color: def.color, roughness: 0.8, metalness: 0.05,
      transparent: ghost, opacity: op,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(def.w, def.h, def.d), mat);
    mesh.position.y = def.h / 2;
    mesh.castShadow = !ghost;
    mesh.receiveShadow = !ghost;
    group.add(mesh);

    // Special: fountain – add a base ring and water
    if (def.id === 'fountain' && !ghost) {
      const baseMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, roughness: 0.7 });
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(def.w / 2 - 0.1, 0.25, 6, 18), baseMat
      );
      ring.position.y = 0.25;
      ring.rotation.x = Math.PI / 2;
      ring.castShadow = true;
      group.add(ring);
    }

    // Lamp post
    if (def.id === 'lamp' && !ghost) {
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.9, roughness: 0.4 });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, def.h - 0.5, 7), poleMat);
      pole.position.y = (def.h - 0.5) / 2;
      group.remove(mesh);
      group.add(pole);
      const headMat = new THREE.MeshStandardMaterial({
        color: 0xfffde7, emissive: 0xffd070, emissiveIntensity: 0.8,
        roughness: 0.2, metalness: 0.1,
      });
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 7), headMat);
      head.position.y = def.h - 0.3;
      group.add(head);
    }
  }

  // ─── Update loop ─────────────────────────────────────────────────────────────

  update(delta) {
    if (!this.active || !this.selectedDef) return;

    const input = this.game.input;
    this._raycaster.setFromCamera(input.mouse, this.game.camera.camera);
    const hit = this._raycaster.ray.intersectPlane(this._groundPlane, this._hitPoint);

    if (hit && this.ghostMesh) {
      const g = CONFIG.GRID;
      const gx = Math.round(this._hitPoint.x / g) * g;
      const gz = Math.round(this._hitPoint.z / g) * g;
      this.ghostMesh.position.set(gx, 0, gz);
      this.ghostMesh.rotation.y = this.ghostRotation * Math.PI / 2;
    }

    if (input.justPressed('KeyR')) {
      this.ghostRotation = (this.ghostRotation + 1) % 4;
    }

    if (input.justPressed('Escape')) {
      if (this.selectedDef) {
        this.selectedDef = null;
        this._clearGhost();
      } else {
        this.game.setMode('explore');
      }
    }
  }

  _placeAt(gx, gz, rotation) {
    if (!this.selectedDef) return;

    const mesh = this._buildMesh(this.selectedDef);
    mesh.position.set(gx, 0, gz);
    mesh.rotation.y = rotation * Math.PI / 2;
    this.game.scene.add(mesh);
    this.placedMeshes.push(mesh);

    this.game.state.placedBuildings.push({
      id: this.selectedDef.id, x: gx, z: gz, ry: rotation * Math.PI / 2,
    });

    this.game.tasks.onPlace(this.selectedDef.id);
    this.game.ui.showNotification(`Placed ${this.selectedDef.name}!`);
    this.game.save.save();
  }

  removeLastBuilding() {
    if (this.placedMeshes.length === 0) return;
    this.game.scene.remove(this.placedMeshes.pop());
    this.game.state.placedBuildings.pop();
    this.game.save.save();
  }
}
