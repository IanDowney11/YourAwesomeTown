import * as THREE from 'three';
import { CONFIG } from './config.js';

export class CarSystem {
  constructor(game) {
    this.game = game;
    this.spawnedCars = [];
    this.activeCar = null;
    this._driveTime = 0;
  }

  init() {
    this._respawnOwnedCars();

    const shopPt = new THREE.Object3D();
    shopPt.position.set(45, 0, 45);
    shopPt.userData.prompt = 'Open Car Shop';
    shopPt.userData.interact = () => this.game.ui.openCarShop();
    this.game.scene.add(shopPt);
    this.game.interactables.push(shopPt);
  }

  _respawnOwnedCars() {
    for (const c of this.spawnedCars) {
      this.game.scene.remove(c.group);
      this.game.scene.remove(c.interactPt);
    }
    this.spawnedCars = [];
    this.game.interactables = this.game.interactables.filter(o => !o.userData.isCarInteract);

    this.game.state.ownedCars.forEach((carId, i) => {
      const def = CONFIG.CARS.find(c => c.id === carId);
      if (!def) return;
      this._spawnCar(def, -6 - i * 5.5, -12);
    });
  }

  _spawnCar(def, x, z) {
    const group = this._buildCarMesh(def);
    group.position.set(x, 0, z);
    this.game.scene.add(group);

    const interactPt = new THREE.Object3D();
    interactPt.position.set(x, 0, z);
    interactPt.userData.isCarInteract = true;

    const car = {
      group, def, speed: 0, angle: 0, interactPt,
      _lean: 0, _suspension: 0, _wheelMeshes: [],
      _headlights: [], _taillights: [],
    };

    // Cache wheels and lights for animation
    group.traverse(child => {
      if (child.userData.isWheel) car._wheelMeshes.push(child);
      if (child.userData.isHeadlight) car._headlights.push(child);
      if (child.userData.isTaillight) car._taillights.push(child);
    });

    interactPt.userData.prompt = `Drive ${def.name}`;
    interactPt.userData.interact = () => this._enterCar(car);

    this.game.scene.add(interactPt);
    this.game.interactables.push(interactPt);
    this.spawnedCars.push(car);
    return car;
  }

  _buildCarMesh(def) {
    const group = new THREE.Group();

    const paintMat = new THREE.MeshStandardMaterial({
      color: def.color, roughness: 0.28, metalness: 0.72,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x111111, roughness: 0.9, metalness: 0.05,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xcccccc, roughness: 0.08, metalness: 1.0,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x334455, transparent: true, opacity: 0.45,
      roughness: 0.05, metalness: 0.7,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x181818, roughness: 0.95, metalness: 0,
    });
    const hubMat = new THREE.MeshStandardMaterial({
      color: 0xbbbbbb, roughness: 0.1, metalness: 1.0,
    });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff, emissiveIntensity: 0,
      roughness: 0.05, metalness: 0.8,
    });
    headlightMat.userData.isHeadlightMat = true;
    const taillightMat = new THREE.MeshStandardMaterial({
      color: 0xff2200,
      emissive: 0xff2200, emissiveIntensity: 0,
      roughness: 0.1, metalness: 0.5,
    });

    const bw = def.bw, bh = def.bh, bl = def.bl;

    // ── Main body ──────────────────────────────────────────────
    const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bl), paintMat);
    body.position.y = bh / 2 + 0.35;
    body.castShadow = body.receiveShadow = true;
    group.add(body);

    // ── Hood (slightly shorter, same height) ───────────────────
    const hoodGeo = new THREE.BoxGeometry(bw * 0.95, bh * 0.18, bl * 0.28);
    const hood = new THREE.Mesh(hoodGeo, paintMat);
    hood.position.set(0, bh + 0.35, -bl * 0.35);
    hood.castShadow = true;
    group.add(hood);

    // ── Trunk ──────────────────────────────────────────────────
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.9, bh * 0.15, bl * 0.22), paintMat);
    trunk.position.set(0, bh + 0.35, bl * 0.36);
    trunk.castShadow = true;
    group.add(trunk);

    // ── Cabin / roof ───────────────────────────────────────────
    const cabinW = bw * 0.78;
    const cabinH = bh * 0.78;
    const cabinL = bl * 0.46;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(cabinW, cabinH, cabinL), paintMat);
    cabin.position.set(0, bh + 0.35 + cabinH / 2 - 0.04, -bl * 0.04);
    cabin.castShadow = true;
    group.add(cabin);

    // ── Windshield (front glass) ───────────────────────────────
    const wsFront = new THREE.Mesh(new THREE.PlaneGeometry(cabinW - 0.1, cabinH * 0.72), glassMat);
    wsFront.position.set(0, bh + 0.35 + cabinH * 0.45, -bl * 0.27 + 0.06);
    wsFront.rotation.x = 0.38;
    group.add(wsFront);

    // ── Rear glass ────────────────────────────────────────────
    const wsRear = new THREE.Mesh(new THREE.PlaneGeometry(cabinW - 0.1, cabinH * 0.65), glassMat);
    wsRear.position.set(0, bh + 0.35 + cabinH * 0.45, bl * 0.22 - 0.06);
    wsRear.rotation.x = -0.35;
    wsRear.rotation.y = Math.PI;
    group.add(wsRear);

    // ── Side windows ─────────────────────────────────────────
    for (const side of [-1, 1]) {
      const sw = new THREE.Mesh(new THREE.PlaneGeometry(cabinL * 0.7, cabinH * 0.65), glassMat);
      sw.position.set(side * (cabinW / 2 + 0.01), bh + 0.35 + cabinH * 0.46, -bl * 0.03);
      sw.rotation.y = side * Math.PI / 2;
      group.add(sw);
    }

    // ── Bumpers ───────────────────────────────────────────────
    for (const [sign, z] of [[-1, bl / 2 + 0.08], [1, -bl / 2 - 0.08]]) {
      const bump = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.06, bh * 0.28, 0.18), chromeMat);
      bump.position.set(0, bh * 0.14 + 0.35, z);
      bump.castShadow = true;
      group.add(bump);
    }

    // ── Grille ────────────────────────────────────────────────
    const grille = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.55, bh * 0.22, 0.08), darkMat);
    grille.position.set(0, bh * 0.22 + 0.35, -bl / 2 - 0.06);
    group.add(grille);

    // ── Headlights ────────────────────────────────────────────
    for (const side of [-1, 1]) {
      const hlMesh = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.18, bh * 0.14, 0.1), headlightMat);
      hlMesh.position.set(side * bw * 0.34, bh * 0.42 + 0.35, -bl / 2 - 0.06);
      hlMesh.userData.isHeadlight = true;
      group.add(hlMesh);
    }

    // ── Taillights ────────────────────────────────────────────
    for (const side of [-1, 1]) {
      const tlMesh = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.16, bh * 0.22, 0.1), taillightMat.clone());
      tlMesh.position.set(side * bw * 0.38, bh * 0.38 + 0.35, bl / 2 + 0.06);
      tlMesh.userData.isTaillight = true;
      group.add(tlMesh);
    }

    // ── Side mirrors ─────────────────────────────────────────
    for (const side of [-1, 1]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.22), darkMat);
      mirror.position.set(side * (bw / 2 + 0.1), bh + 0.42, -bl * 0.25);
      group.add(mirror);
    }

    // ── Exhaust ──────────────────────────────────────────────
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 7), chromeMat);
    exhaust.rotation.z = Math.PI / 2;
    exhaust.position.set(-bw * 0.3, 0.36, bl / 2 + 0.12);
    group.add(exhaust);

    // ── Wheels ───────────────────────────────────────────────
    const wheelPositions = [
      [ bw / 2 + 0.14, 0.35,  bl * 0.33],
      [-bw / 2 - 0.14, 0.35,  bl * 0.33],
      [ bw / 2 + 0.14, 0.35, -bl * 0.33],
      [-bw / 2 - 0.14, 0.35, -bl * 0.33],
    ];
    for (const [wx, wy, wz] of wheelPositions) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.24, 14), rubberMat);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(wx, wy, wz);
      tire.castShadow = true;
      tire.userData.isWheel = true;
      group.add(tire);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 6), hubMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(wx + Math.sign(wx) * 0.01, wy, wz);
      group.add(hub);

      // Wheel arch shadow panel
      const archMat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.28, metalness: 0.7 });
      const arch = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.88), archMat);
      arch.position.set(wx - Math.sign(wx) * 0.06, wy + 0.15, wz);
      group.add(arch);
    }

    // ── SpotLights for headlights (night) ─────────────────────
    for (const side of [-1, 1]) {
      const spot = new THREE.SpotLight(0xfff5e0, 0, 35, Math.PI * 0.11, 0.6, 1.2);
      spot.position.set(side * bw * 0.34, bh * 0.42 + 0.35, -bl / 2);
      const tgt = new THREE.Object3D();
      tgt.position.set(side * bw * 0.34, -0.5, -bl / 2 - 18);
      group.add(spot);
      group.add(tgt);
      spot.target = tgt;
      spot.userData.isHeadlightSpot = true;
      group.add(spot);
    }

    group.userData.carDef = def;
    return group;
  }

  _enterCar(car) {
    this.activeCar = car;
    this.game.player.mesh.visible = false;
    car.interactPt.userData.prompt = 'Exit Car';
    car.interactPt.userData.interact = () => this._exitCar();
    this.game.setMode('drive');
    this.game.ui.showNotification('Press E to exit the car. WASD to drive.');
  }

  _exitCar() {
    if (!this.activeCar) return;
    this.game.player.mesh.position.copy(this.activeCar.group.position);
    this.game.player.mesh.position.x += 3;
    this.game.player.mesh.visible = true;
    this.activeCar.interactPt.userData.prompt = `Drive ${this.activeCar.def.name}`;
    this.activeCar.interactPt.userData.interact = () => this._enterCar(this.activeCar);
    this.activeCar.speed = 0;
    this.game.tasks.onDriveEnd(this._driveTime);
    this._driveTime = 0;
    this.activeCar = null;
    this.game.setMode('explore');
  }

  buyCar(carId) {
    const def = CONFIG.CARS.find(c => c.id === carId);
    if (!def) return;
    if (this.game.state.ownedCars.includes(carId)) {
      this.game.ui.showNotification('You already own this car!');
      return;
    }
    if (!this.game.spendTokens(def.price)) {
      this.game.ui.showNotification(`Not enough tokens! Need ${def.price}.`);
      return;
    }
    this.game.state.ownedCars.push(carId);
    this.game.save.save();
    this._respawnOwnedCars();
    this.game.ui.showNotification(`${def.name} purchased! Check outside your house.`);
    this.game.ui.closeCarShop();
  }

  update(delta) {
    const isNight = this.game.world ? this._isNight() : false;

    // Update headlight glow on all spawned cars
    for (const car of this.spawnedCars) {
      car.group.traverse(child => {
        if (child.userData.isHeadlight) {
          child.material.emissiveIntensity = (isNight && car !== this.activeCar) ? 1.5 : 0;
        }
        if (child.userData.isHeadlightSpot) {
          child.intensity = (isNight && car !== this.activeCar) ? 1.8 : 0;
        }
      });
    }

    if (this.game.state.mode !== 'drive' || !this.activeCar) return;

    const input = this.game.input;
    const car = this.activeCar;
    const MAX = 22, ACCEL = 16, BRAKE = 24, FRICTION = 6.5, TURN = 1.75;

    let joyZ = 0, joyX = 0;
    if (input.joystick.active) { joyZ = -input.joystick.y; joyX = input.joystick.x; }
    if (input.keys['KeyW'] || input.keys['ArrowUp'])    joyZ =  1;
    if (input.keys['KeyS'] || input.keys['ArrowDown'])  joyZ = -1;
    if (input.keys['KeyA'] || input.keys['ArrowLeft'])  joyX = -1;
    if (input.keys['KeyD'] || input.keys['ArrowRight']) joyX =  1;

    // Acceleration
    const isBraking = (joyZ < 0 && car.speed > 0.2) || (joyZ > 0 && car.speed < -0.2);
    if (joyZ > 0)       car.speed = Math.min(MAX,       car.speed + ACCEL * delta);
    else if (joyZ < 0)  car.speed = Math.max(-MAX * 0.45, car.speed - BRAKE * delta);
    else                car.speed *= (1 - FRICTION * delta);
    if (Math.abs(car.speed) < 0.04) car.speed = 0;

    // Steering (more responsive at lower speeds)
    const speedRatio = Math.min(1, Math.abs(car.speed) / (MAX * 0.5));
    if (Math.abs(car.speed) > 0.1) {
      car.angle -= joyX * TURN * (0.6 + speedRatio * 0.4) * delta * Math.sign(car.speed);
    }

    // Move
    car.group.rotation.y = car.angle;
    const h = CONFIG.MAP_HALF - 3;
    car.group.position.x = Math.max(-h, Math.min(h,
      car.group.position.x + Math.sin(car.angle) * car.speed * delta
    ));
    car.group.position.z = Math.max(-h, Math.min(h,
      car.group.position.z + Math.cos(car.angle) * car.speed * delta
    ));

    // Suspension bob
    const spd = Math.abs(car.speed);
    car._suspension = THREE.MathUtils.lerp(
      car._suspension,
      Math.sin(Date.now() * 0.013 * (spd / MAX)) * (spd / MAX) * 0.06,
      delta * 8
    );
    car.group.position.y = car._suspension;

    // Body lean on turns
    const targetLean = -joyX * Math.min(1, spd / (MAX * 0.4)) * 0.07;
    car._lean = THREE.MathUtils.lerp(car._lean, targetLean, delta * 5);
    car.group.rotation.z = car._lean;

    // Wheel spin
    for (const w of car._wheelMeshes) w.rotation.x -= car.speed * delta * 1.6;

    // Interactable follows car
    car.interactPt.position.copy(car.group.position);

    // Headlights ON while driving at night
    car.group.traverse(child => {
      if (child.userData.isHeadlight) child.material.emissiveIntensity = isNight ? 2.0 : 0;
      if (child.userData.isHeadlightSpot) child.intensity = isNight ? 2.2 : 0;
      if (child.userData.isTaillight) child.material.emissiveIntensity = isBraking ? 2.5 : (isNight ? 0.6 : 0);
    });

    // Drive time for tasks
    if (spd > 1) this._driveTime += delta;

    if (input.justPressed('KeyE')) this._exitCar();
  }

  _isNight() {
    if (!this.game.world) return false;
    const h = ((this.game.world.timeOfDay % 24) + 24) % 24;
    const elev = Math.sin(((h - 6) / 12) * Math.PI) * 82;
    return elev < 8;
  }
}
