import * as THREE from 'three';
import { CONFIG } from './config.js';

export class Player {
  constructor(game) {
    this.game = game;
    this.mesh = null;
    this.isMoving = false;
    this._interactCooldown = 0;
    this._walkTime = 0;
    this._arms = [];
    this._legs = [];
  }

  init() {
    this.mesh = this._buildMesh();
    this.mesh.position.set(0, 0, 0);
    this.game.scene.add(this.mesh);
  }

  _buildMesh() {
    const root = new THREE.Group();

    // --- Materials (PBR) ---
    const skinMat  = new THREE.MeshStandardMaterial({ color: 0xffcba4, roughness: 0.75, metalness: 0 });
    const clothMat = new THREE.MeshStandardMaterial({ color: 0x6c5ce7, roughness: 0.85, metalness: 0 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2d3436, roughness: 0.88, metalness: 0 });
    const shoesMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9,  metalness: 0.05 });
    const hairMat  = new THREE.MeshStandardMaterial({ color: 0x3d2007, roughness: 0.85, metalness: 0 });
    const eyeMat   = new THREE.MeshStandardMaterial({ color: 0x1a1a2e, roughness: 0.5,  metalness: 0 });

    const body = new THREE.Group(); // torso+above at y=0.35 (foot level)
    root.add(body);

    // Torso
    const torsoGeo = new THREE.BoxGeometry(0.68, 1.1, 0.38);
    const torso = new THREE.Mesh(torsoGeo, clothMat);
    torso.position.y = 0.35 + 0.55; // 0.9
    torso.castShadow = true;
    root.add(torso);

    // Head
    const headGeo = new THREE.SphereGeometry(0.31, 10, 8);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 0.35 + 1.1 + 0.31; // 1.76
    head.castShadow = true;
    root.add(head);

    // Hair
    const hairGeo = new THREE.SphereGeometry(0.325, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const hair = new THREE.Mesh(hairGeo, hairMat);
    hair.position.y = head.position.y + 0.04;
    root.add(hair);

    // Eyes
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 4), eyeMat);
      eye.position.set(side * 0.115, head.position.y + 0.025, 0.28);
      root.add(eye);
    }

    // Arms
    const armGeo = new THREE.BoxGeometry(0.24, 0.82, 0.24);
    for (const side of [-1, 1]) {
      const armPivot = new THREE.Group();
      armPivot.position.set(side * 0.46, 0.35 + 1.08, 0);
      const arm = new THREE.Mesh(armGeo, clothMat);
      arm.position.y = -0.41;
      arm.castShadow = true;
      armPivot.add(arm);
      // Hand
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), skinMat);
      hand.position.y = -0.88;
      armPivot.add(hand);
      root.add(armPivot);
      this._arms.push({ pivot: armPivot, side });
    }

    // Legs
    const legGeo = new THREE.BoxGeometry(0.28, 0.85, 0.28);
    for (const side of [-1, 1]) {
      const legPivot = new THREE.Group();
      legPivot.position.set(side * 0.19, 0.35 + 0.0, 0);
      const leg = new THREE.Mesh(legGeo, pantsMat);
      leg.position.y = -0.425;
      leg.castShadow = true;
      legPivot.add(leg);
      // Shoe
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.15, 0.36), shoesMat);
      shoe.position.set(0, -0.88, 0.06);
      legPivot.add(shoe);
      root.add(legPivot);
      this._legs.push({ pivot: legPivot, side });
    }

    return root;
  }

  update(delta) {
    if (this._interactCooldown > 0) this._interactCooldown -= delta;

    const mode = this.game.state.mode;
    if (mode === 'drive' || mode === 'dialog' || mode === 'house') return;

    const input = this.game.input;
    const camYaw = this.game.camera.yaw;
    const speed = input.keys['ShiftLeft'] ? CONFIG.PLAYER.RUN_SPEED : CONFIG.PLAYER.SPEED;

    let moveX = 0, moveZ = 0;
    if (input.joystick.active) { moveX = input.joystick.x; moveZ = input.joystick.y; }
    else {
      if (input.keys['KeyA'] || input.keys['ArrowLeft'])  moveX -= 1;
      if (input.keys['KeyD'] || input.keys['ArrowRight']) moveX += 1;
      if (input.keys['KeyW'] || input.keys['ArrowUp'])    moveZ -= 1;
      if (input.keys['KeyS'] || input.keys['ArrowDown'])  moveZ += 1;
    }

    this.isMoving = moveX !== 0 || moveZ !== 0;

    if (this.isMoving) {
      this._walkTime += delta * speed * 2.2;
      const angle = Math.atan2(moveX, moveZ) + camYaw;
      const h = CONFIG.MAP_HALF - 2;
      this.mesh.position.x = Math.max(-h, Math.min(h,
        this.mesh.position.x + Math.sin(angle) * speed * delta
      ));
      this.mesh.position.z = Math.max(-h, Math.min(h,
        this.mesh.position.z + Math.cos(angle) * speed * delta
      ));

      // Smooth facing direction
      const targetY = angle + Math.PI;
      let diff = targetY - this.mesh.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.mesh.rotation.y += diff * Math.min(1, delta * 12);

      // Walk bob
      this.mesh.position.y = Math.abs(Math.sin(this._walkTime)) * 0.06;
    } else {
      this._walkTime = 0;
      this.mesh.position.y = 0;
    }

    // Animate limbs
    const swing = Math.sin(this._walkTime) * 0.45 * (this.isMoving ? 1 : 0);
    for (const { pivot, side } of this._arms) {
      pivot.rotation.x = THREE.MathUtils.lerp(pivot.rotation.x, -swing * side * 0.9, delta * 10);
    }
    for (const { pivot, side } of this._legs) {
      pivot.rotation.x = THREE.MathUtils.lerp(pivot.rotation.x, swing * side, delta * 10);
    }

    // Interact
    if (input.justPressed('KeyE') && this._interactCooldown <= 0) {
      this._tryInteract();
    }
  }

  _tryInteract() {
    const nearest = this.getNearestInteractable();
    if (nearest && nearest.userData.interact) {
      nearest.userData.interact();
      this._interactCooldown = 0.4;
    }
  }

  getNearestInteractable() {
    const pos = this.mesh.position;
    let nearest = null, nearestDist = 5;
    for (const obj of this.game.interactables) {
      if (obj.visible === false) continue;
      const d = pos.distanceTo(obj.position);
      if (d < nearestDist) { nearest = obj; nearestDist = d; }
    }
    return nearest;
  }

  getPosition() { return this.mesh.position.clone(); }
}
