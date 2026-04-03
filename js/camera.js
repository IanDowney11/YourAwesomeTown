import * as THREE from 'three';
import { CONFIG } from './config.js';

export class Camera {
  constructor(game) {
    this.game = game;
    this.camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 500);
    this.yaw   = 0;
    this.pitch = 0.42;
    this.dist  = CONFIG.CAMERA.DIST;
    this._target = new THREE.Vector3();
    this._shakeMag = 0;
    this._shakeOffset = new THREE.Vector3();
  }

  init() {
    this.camera.position.set(0, 8, 12);
    this.camera.lookAt(0, 0, 0);
  }

  update(delta) {
    const input = this.game.input;

    // Rotate camera with mouse drag (any button) or touch right-side swipe
    if (input.isDragging) {
      this.yaw   -= input.mouseDelta.x * 0.0038;
      this.pitch -= input.mouseDelta.y * 0.0038;
    }
    this.pitch = Math.max(CONFIG.CAMERA.MIN_PITCH, Math.min(CONFIG.CAMERA.MAX_PITCH, this.pitch));

    // Determine follow target
    let target;
    const mode = this.game.state.mode;
    if (mode === 'drive' && this.game.cars.activeCar) {
      target = this.game.cars.activeCar.group.position.clone();
      target.y += 1.2;
      // Camera shake proportional to speed
      const spd = Math.abs(this.game.cars.activeCar.speed);
      this._shakeMag = THREE.MathUtils.lerp(this._shakeMag, spd * 0.0012, delta * 8);
    } else {
      target = this.game.player.mesh.position.clone();
      target.y += 1.2;
      this._shakeMag = THREE.MathUtils.lerp(this._shakeMag, 0, delta * 8);
    }

    // Smooth follow
    this._target.lerp(target, Math.min(1, CONFIG.CAMERA.LAG * 60 * delta));

    // Spherical position
    const x = this._target.x + this.dist * Math.sin(this.yaw) * Math.cos(this.pitch);
    const y = this._target.y + this.dist * Math.sin(this.pitch);
    const z = this._target.z + this.dist * Math.cos(this.yaw) * Math.cos(this.pitch);

    // Shake
    const t = Date.now() * 0.05;
    this._shakeOffset.set(
      Math.sin(t * 3.7) * this._shakeMag,
      Math.sin(t * 2.9) * this._shakeMag * 0.6,
      0,
    );

    this.camera.position.set(
      x + this._shakeOffset.x,
      Math.max(1.5, y + this._shakeOffset.y),
      z,
    );
    this.camera.lookAt(this._target);
  }
}
