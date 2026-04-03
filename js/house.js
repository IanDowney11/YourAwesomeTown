import * as THREE from 'three';
import { CONFIG } from './config.js';

export class HouseSystem {
  constructor(game) {
    this.game = game;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 100);
    this.furnitureMeshes = [];

    // Build mode inside house
    this.buildMode = false;
    this.selectedFurnitureDef = null;
    this.ghostMesh = null;
    this.ghostRotation = 0;

    this._raycaster = new THREE.Raycaster();
    this._floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._hitPoint = new THREE.Vector3();

    // Camera control
    this.camAngle = 0;
    this.camHeight = 8;
    this.camDist = 10;
  }

  init() {
    const scene = this.scene;
    const h = CONFIG.HOUSE;

    scene.background = new THREE.Color(0x1a1008);
    scene.fog = null;

    // Lights – warm cozy interior
    const ambientIn = new THREE.AmbientLight(0xfff0d0, 0.35);
    scene.add(ambientIn);

    // Ceiling pendant light
    const ceilLight = new THREE.PointLight(0xffcc66, 3.5, 18, 1.4);
    ceilLight.position.set(0, h.ROOM_H - 0.4, 0);
    ceilLight.castShadow = true;
    scene.add(ceilLight);

    // Corner fill lights (soft)
    for (const [cx, cz] of [[-4, -4], [4, 4]]) {
      const fill = new THREE.PointLight(0xffe8b0, 0.6, 12, 1.8);
      fill.position.set(cx, h.ROOM_H * 0.7, cz);
      scene.add(fill);
    }

    // Pendant lamp geometry
    const pendantMat = new THREE.MeshStandardMaterial({
      color: 0xffd080, emissive: 0xffd070, emissiveIntensity: 1.2,
      roughness: 0.2, metalness: 0.3,
    });
    const pendant = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 7), pendantMat);
    pendant.position.set(0, h.ROOM_H - 0.5, 0);
    scene.add(pendant);
    const cordGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.6, 5);
    const cord = new THREE.Mesh(cordGeo, new THREE.MeshStandardMaterial({ color: 0x555555 }));
    cord.position.set(0, h.ROOM_H - 0.1, 0);
    scene.add(cord);

    // Canvas floor texture
    const floorCanvas = document.createElement('canvas');
    floorCanvas.width = floorCanvas.height = 512;
    const fCtx = floorCanvas.getContext('2d');
    const plankColors = ['#c8964a', '#b8824a', '#d4a060', '#c09050'];
    const plankW = 512 / 4;
    for (let col = 0; col < 4; col++) {
      for (let row = 0; row < 8; row++) {
        fCtx.fillStyle = plankColors[(col + row) % plankColors.length];
        fCtx.fillRect(col * plankW + 1, row * 64 + 1, plankW - 2, 62);
        // Wood grain
        fCtx.strokeStyle = 'rgba(0,0,0,0.07)';
        fCtx.lineWidth = 1;
        for (let g = 0; g < 4; g++) {
          fCtx.beginPath();
          fCtx.moveTo(col * plankW + g * 30, row * 64);
          fCtx.lineTo(col * plankW + g * 30 + 10, row * 64 + 64);
          fCtx.stroke();
        }
      }
    }
    const floorTex = new THREE.CanvasTexture(floorCanvas);
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(3, 3);

    // Floor
    const floorGeo = new THREE.PlaneGeometry(h.ROOM_W, h.ROOM_D);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex, roughness: 0.5, metalness: 0.05,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.name = 'houseFloor';
    scene.add(floor);

    // Walls (wallpaper-like canvas texture)
    const wallCanvas = document.createElement('canvas');
    wallCanvas.width = wallCanvas.height = 256;
    const wCtx = wallCanvas.getContext('2d');
    wCtx.fillStyle = '#fdf0e0';
    wCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 600; i++) {
      const wx = Math.random() * 256, wy = Math.random() * 256;
      wCtx.fillStyle = `rgba(${180 + Math.random()*40},${140 + Math.random()*30},${100 + Math.random()*30},0.08)`;
      wCtx.fillRect(wx, wy, 3, 3);
    }
    const wallTex = new THREE.CanvasTexture(wallCanvas);
    wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
    wallTex.repeat.set(4, 2);

    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.88, metalness: 0 });
    const wallConfigs = [
      { s: [h.ROOM_W, h.ROOM_H, 0.18], p: [0, h.ROOM_H/2, -h.ROOM_D/2] },
      { s: [h.ROOM_W, h.ROOM_H, 0.18], p: [0, h.ROOM_H/2,  h.ROOM_D/2] },
      { s: [0.18, h.ROOM_H, h.ROOM_D], p: [-h.ROOM_W/2, h.ROOM_H/2, 0] },
      { s: [0.18, h.ROOM_H, h.ROOM_D], p: [ h.ROOM_W/2, h.ROOM_H/2, 0] },
    ];
    for (const wc of wallConfigs) {
      const wGeo = new THREE.BoxGeometry(...wc.s);
      const wall = new THREE.Mesh(wGeo, wallMat);
      wall.position.set(...wc.p);
      wall.receiveShadow = true;
      scene.add(wall);
    }

    // Skirting board
    const skirtMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
    for (const wc of wallConfigs) {
      const sk = new THREE.Mesh(new THREE.BoxGeometry(wc.s[0] + 0.01, 0.18, wc.s[2] + 0.01), skirtMat);
      sk.position.set(wc.p[0], 0.09, wc.p[2]);
      scene.add(sk);
    }

    // Ceiling
    const ceilGeo = new THREE.PlaneGeometry(h.ROOM_W, h.ROOM_D);
    const ceilMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.95, metalness: 0, side: THREE.BackSide,
    });
    const ceil = new THREE.Mesh(ceilGeo, ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = h.ROOM_H;
    scene.add(ceil);

    // Door to exit
    const doorGeo = new THREE.BoxGeometry(1.5, 2.5, 0.15);
    const doorMat = new THREE.MeshLambertMaterial({ color: h.DOOR_COLOR });
    const door = new THREE.Mesh(doorGeo, doorMat);
    door.position.set(0, 1.25, h.ROOM_D / 2 - 0.05);
    scene.add(door);

    // Restore saved furniture
    for (const f of this.game.state.houseFurniture) {
      const def = CONFIG.FURNITURE.find(d => d.id === f.id);
      if (def) {
        const mesh = this._buildFurnitureMesh(def);
        mesh.position.set(f.x, 0, f.z);
        mesh.rotation.y = f.ry || 0;
        scene.add(mesh);
        this.furnitureMeshes.push(mesh);
      }
    }

    // Camera start
    this.camera.position.set(0, 8, 10);
    this.camera.lookAt(0, 0, 0);
  }

  _buildFurnitureMesh(def, ghost = false) {
    const opacity = ghost ? 0.55 : 1.0;
    const geo = new THREE.BoxGeometry(def.w, def.h, def.d);
    const mat = new THREE.MeshStandardMaterial({
      color: def.color,
      roughness: 0.75, metalness: 0.05,
      transparent: ghost, opacity,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = def.h / 2;
    mesh.castShadow = !ghost;
    mesh.receiveShadow = !ghost;
    return mesh;
  }

  _clearGhost() {
    if (this.ghostMesh) {
      this.scene.remove(this.ghostMesh);
      this.ghostMesh = null;
    }
  }

  selectFurniture(defId) {
    this.selectedFurnitureDef = CONFIG.FURNITURE.find(d => d.id === defId) || null;
    this.ghostRotation = 0;
    this._clearGhost();
    if (this.selectedFurnitureDef) {
      this.ghostMesh = this._buildFurnitureMesh(this.selectedFurnitureDef, true);
      this.scene.add(this.ghostMesh);
    }
  }

  enterBuildMode() {
    this.buildMode = true;
    this.game.ui.showFurniturePanel(true);
  }

  exitBuildMode() {
    this.buildMode = false;
    this.selectedFurnitureDef = null;
    this._clearGhost();
    this.game.ui.showFurniturePanel(false);
  }

  update(delta) {
    const input = this.game.input;

    // Camera orbit with mouse drag
    if (input.isDragging) {
      this.camAngle -= input.mouseDelta.x * 0.004;
    }

    const cx = Math.sin(this.camAngle) * this.camDist;
    const cz = Math.cos(this.camAngle) * this.camDist;
    this.camera.position.set(cx, this.camHeight, cz);
    this.camera.lookAt(0, 1, 0);

    // Ghost placement
    if (this.buildMode && this.selectedFurnitureDef && this.ghostMesh) {
      this._raycaster.setFromCamera(input.mouse, this.camera);
      const hit = this._raycaster.ray.intersectPlane(this._floorPlane, this._hitPoint);
      if (hit) {
        const g = 1;
        const gx = Math.round(this._hitPoint.x / g) * g;
        const gz = Math.round(this._hitPoint.z / g) * g;
        const hw = CONFIG.HOUSE.ROOM_W / 2 - 1;
        const hd = CONFIG.HOUSE.ROOM_D / 2 - 1;
        this.ghostMesh.position.set(
          Math.max(-hw, Math.min(hw, gx)),
          this.selectedFurnitureDef.h / 2,
          Math.max(-hd, Math.min(hd, gz)),
        );
        this.ghostMesh.rotation.y = this.ghostRotation * Math.PI / 2;
      }

      if (input.justPressed('KeyR')) this.ghostRotation = (this.ghostRotation + 1) % 4;

      if (input.justClicked(0) && this.ghostMesh) this._placeFurniture();
    }

    // Exit house
    if (input.justPressed('Escape') || input.justPressed('KeyQ')) {
      if (this.buildMode) {
        this.exitBuildMode();
      } else {
        this.game.exitHouse();
      }
    }

    // E near door = exit
    const dz = CONFIG.HOUSE.ROOM_D / 2;
    if (input.justPressed('KeyE')) {
      this.game.exitHouse();
    }
  }

  _placeFurniture() {
    if (!this.selectedFurnitureDef || !this.ghostMesh) return;
    if (this.game.state.houseFurniture.length >= CONFIG.MAX_FURNITURE) {
      this.game.ui.showNotification('Room is full! Remove some furniture first.');
      return;
    }

    const pos = this.ghostMesh.position.clone();
    const mesh = this._buildFurnitureMesh(this.selectedFurnitureDef);
    mesh.position.copy(pos);
    mesh.rotation.y = this.ghostRotation * Math.PI / 2;
    this.scene.add(mesh);
    this.furnitureMeshes.push(mesh);

    this.game.state.houseFurniture.push({
      id: this.selectedFurnitureDef.id,
      x: pos.x,
      z: pos.z,
      ry: this.ghostRotation * Math.PI / 2,
    });
    this.game.save.save();
  }

  removeLastFurniture() {
    if (this.furnitureMeshes.length === 0) return;
    const mesh = this.furnitureMeshes.pop();
    this.scene.remove(mesh);
    this.game.state.houseFurniture.pop();
    this.game.save.save();
  }
}
