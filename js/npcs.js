import * as THREE from 'three';
import { CONFIG } from './config.js';

const OUTFIT_COLORS = [0x6c5ce7, 0xe74c3c, 0x27ae60, 0xf39c12, 0x8e44ad];

export class NPCSystem {
  constructor(game) {
    this.game = game;
    this.npcs = [];
  }

  init() {
    CONFIG.NPCS.forEach((cfg, i) => {
      this.npcs.push(this._createNPC(cfg, OUTFIT_COLORS[i % OUTFIT_COLORS.length]));
    });
  }

  _createNPC(cfg, outfitColor) {
    const root = new THREE.Group();

    const skinMat   = new THREE.MeshStandardMaterial({ color: cfg.color,   roughness: 0.75, metalness: 0 });
    const outfitMat = new THREE.MeshStandardMaterial({ color: outfitColor, roughness: 0.85, metalness: 0 });
    const pantsMat  = new THREE.MeshStandardMaterial({ color: 0x2c3e50,   roughness: 0.88, metalness: 0 });
    const eyeMat    = new THREE.MeshStandardMaterial({ color: 0x1a1a2e,   roughness: 0.5,  metalness: 0 });
    const hairMat   = new THREE.MeshStandardMaterial({
      color: [0x2c1503, 0xffd700, 0xcc2200, 0x1a1a1a, 0x888888][Math.floor(Math.random() * 5)],
      roughness: 0.85, metalness: 0,
    });
    const shoesMat  = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9, metalness: 0.05 });

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.0, 0.36), outfitMat);
    torso.position.y = 0.85;
    torso.castShadow = true;
    root.add(torso);

    // Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.295, 10, 8), skinMat);
    head.position.y = 1.68;
    head.castShadow = true;
    root.add(head);

    // Hair
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.31, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat
    );
    hair.position.y = 1.72;
    root.add(hair);

    // Eyes
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), eyeMat);
      eye.position.set(side * 0.11, 1.7, 0.27);
      root.add(eye);
    }

    // Arms
    const armGeo = new THREE.BoxGeometry(0.22, 0.76, 0.22);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(armGeo, outfitMat);
      arm.position.set(side * 0.42, 0.75, 0);
      arm.castShadow = true;
      root.add(arm);
    }

    // Legs
    const legGeo = new THREE.BoxGeometry(0.26, 0.78, 0.26);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, pantsMat);
      leg.position.set(side * 0.17, 0.05, 0);
      leg.castShadow = true;
      root.add(leg);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.34), shoesMat);
      shoe.position.set(side * 0.17, -0.3, 0.05);
      root.add(shoe);
    }

    // Name tag billboard (just a hover marker – text handled by UI)
    const markerGeo = new THREE.SphereGeometry(0.12, 6, 5);
    const markerMat = new THREE.MeshStandardMaterial({
      color: outfitColor, emissive: outfitColor, emissiveIntensity: 0.15,
      roughness: 0.3, metalness: 0.1,
    });
    const marker = new THREE.Mesh(markerGeo, markerMat);
    marker.position.y = 2.3;
    root.add(marker);

    root.position.set(cfg.x, 0, cfg.z);
    root.userData = { id: cfg.id, name: cfg.name };
    this.game.scene.add(root);

    // Interaction point
    const interactPt = new THREE.Object3D();
    interactPt.position.set(cfg.x, 0, cfg.z);
    interactPt.userData.prompt = `Talk to ${cfg.name}`;
    interactPt.userData.npcId  = cfg.id;
    interactPt.userData.interact = () => {
      this.game.ui.showDialog(cfg.name, cfg.dialog, outfitColor);
      this.game.tasks.onTalkToNPC(cfg.id);
    };
    this.game.scene.add(interactPt);
    this.game.interactables.push(interactPt);

    return { root, cfg, interactPt, _t: Math.random() * Math.PI * 2 };
  }

  update(delta) {
    const t = Date.now() * 0.001;
    for (const npc of this.npcs) {
      npc._t += delta;
      // Gentle idle sway
      npc.root.rotation.y = Math.sin(npc._t * 0.4 + npc.cfg.x * 0.3) * 0.15;
      npc.root.position.y = Math.sin(npc._t * 0.8) * 0.025;
    }
  }
}
