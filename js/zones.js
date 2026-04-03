import * as THREE from 'three';
import { CONFIG } from './config.js';

export class ZoneSystem {
  constructor(game) {
    this.game = game;
    this.barriers = {}; // id -> THREE.Group
  }

  init() {
    for (const [id, zone] of Object.entries(CONFIG.ZONES)) {
      this._createBarrier(id, zone);
    }
    this._refresh();
  }

  _createBarrier(id, zone) {
    const group = new THREE.Group();
    const cx = zone.x + zone.w / 2;
    const cz = zone.z + zone.h / 2;

    // Translucent lock overlay
    const overlayGeo = new THREE.PlaneGeometry(zone.w, zone.h);
    const overlayMat = new THREE.MeshStandardMaterial({
      color: 0x111111, transparent: true, opacity: 0.5, roughness: 1,
    });
    const overlay = new THREE.Mesh(overlayGeo, overlayMat);
    overlay.rotation.x = -Math.PI / 2;
    overlay.position.y = 0.05;
    group.add(overlay);

    // Lock sign post
    const postGeo = new THREE.BoxGeometry(0.28, 3.2, 0.28);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.5, metalness: 0.8 });
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.y = 1.6;
    post.castShadow = true;
    group.add(post);

    // Sign board
    const signGeo = new THREE.BoxGeometry(4.2, 1.6, 0.22);
    const signMat = new THREE.MeshStandardMaterial({
      color: 0xffd700, roughness: 0.7, metalness: 0.1,
      emissive: 0xffd700, emissiveIntensity: 0.15,
    });
    const sign = new THREE.Mesh(signGeo, signMat);
    sign.position.y = 3.5;
    group.add(sign);

    group.position.set(cx, 0, cz);
    group.name = `zone_barrier_${id}`;
    this.game.scene.add(group);
    this.barriers[id] = group;

    // Register unlock interactable on sign
    const interactPt = new THREE.Object3D();
    interactPt.position.set(cx, 0, cz);
    interactPt.userData.prompt = `Unlock ${zone.label} (${zone.cost} tokens)`;
    interactPt.userData.interact = () => this.tryUnlock(id);
    interactPt.userData.zoneId = id;
    this.game.scene.add(interactPt);
    this.game.interactables.push(interactPt);
  }

  tryUnlock(id) {
    const zone = CONFIG.ZONES[id];
    if (!zone) return;
    if (this.game.state.unlockedZones.includes(id)) {
      this.game.ui.showNotification(`${zone.label} is already unlocked!`);
      return;
    }
    if (!this.game.spendTokens(zone.cost)) {
      this.game.ui.showNotification(`Not enough tokens! Need ${zone.cost} tokens.`);
      return;
    }
    this.game.state.unlockedZones.push(id);
    this.game.state.townLevel++;
    this._refresh();
    this.game.save.save();
    this.game.ui.showNotification(`${zone.label} unlocked!`);
  }

  _refresh() {
    for (const [id, group] of Object.entries(this.barriers)) {
      const unlocked = this.game.state.unlockedZones.includes(id);
      group.visible = !unlocked;
      // Hide the interactable prompt too if unlocked
      for (const obj of this.game.interactables) {
        if (obj.userData.zoneId === id) {
          obj.visible = !unlocked;
        }
      }
    }
  }

  isInUnlockedArea(x, z) {
    // Check starting area
    if (x >= -25 && x <= 25 && z >= -25 && z <= 25) return true;
    // Check unlocked zones
    for (const id of this.game.state.unlockedZones) {
      const zone = CONFIG.ZONES[id];
      if (!zone) continue;
      if (x >= zone.x && x <= zone.x + zone.w && z >= zone.z && z <= zone.z + zone.h) {
        return true;
      }
    }
    return false;
  }
}
