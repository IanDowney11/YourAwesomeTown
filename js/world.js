import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { CONFIG } from './config.js';

export class World {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;

    // Time of day in hours (0–24). Start mid-morning.
    this.timeOfDay = 9.5;
    // Speed: 1 real second = this many game-minutes
    this.timeSpeed = 0.5;

    this._sunVector = new THREE.Vector3();
    this._sky = null;
    this._sunLight = null;
    this._ambientLight = null;
    this._stars = null;
    this._lampLights = [];
    this._clouds = [];
    this._trees = [];
    this._waterMaterial = null;
  }

  init() {
    this._setupLights();
    this._setupSky();
    this._setupGround();
    this._setupWater();
    this._setupStars();
    this._setupClouds();
    this._placeDefaultObjects();
    this._updateSky(); // initial sky state
  }

  // ─── Lighting ───────────────────────────────────────────────────────────────

  _setupLights() {
    this._ambientLight = new THREE.AmbientLight(0xfff4e0, 0.5);
    this.scene.add(this._ambientLight);

    this._sunLight = new THREE.DirectionalLight(0xffffff, 1.2);
    this._sunLight.castShadow = true;
    this._sunLight.shadow.mapSize.set(4096, 4096);
    this._sunLight.shadow.camera.near = 0.5;
    this._sunLight.shadow.camera.far = 350;
    this._sunLight.shadow.camera.left =
    this._sunLight.shadow.camera.bottom = -130;
    this._sunLight.shadow.camera.right =
    this._sunLight.shadow.camera.top = 130;
    this._sunLight.shadow.bias = -0.0003;
    this.scene.add(this._sunLight);
    this.scene.add(this._sunLight.target);
    this._sunLight.target.position.set(0, 0, 0);
  }

  // ─── Sky ────────────────────────────────────────────────────────────────────

  _setupSky() {
    this._sky = new Sky();
    this._sky.scale.setScalar(450000);
    this.scene.add(this._sky);

    // Fog (colour updated per-frame)
    this.scene.fog = new THREE.FogExp2(0x87ceeb, 0.006);
  }

  _updateSky() {
    const h = ((this.timeOfDay % 24) + 24) % 24;

    // Sun elevation (-90=midnight, 0=horizon, +90=noon)
    const elevation = Math.sin(((h - 6) / 12) * Math.PI) * 82;
    // Sun azimuth sweeps east→west over daylight
    const azimuth = 180 - (h / 24) * 360;

    const phi   = THREE.MathUtils.degToRad(90 - elevation);
    const theta = THREE.MathUtils.degToRad(azimuth);
    this._sunVector.setFromSphericalCoords(1, phi, theta);

    const u = this._sky.material.uniforms;
    u.sunPosition.value.copy(this._sunVector);

    // Near horizon = more scattering = orange glow
    const horizonProximity = Math.max(0, 1 - Math.abs(elevation) / 20);
    u.turbidity.value     = 8 + horizonProximity * 4;
    u.rayleigh.value      = 1.5 + horizonProximity * 3;
    u.mieCoefficient.value = 0.004 + horizonProximity * 0.006;
    u.mieDirectionalG.value = 0.82;

    // Directional (sun) light
    const dayFactor = Math.max(0, elevation / 82);
    this._sunLight.position.copy(this._sunVector).multiplyScalar(120);
    this._sunLight.intensity = dayFactor * 0.95;

    // Sun colour: orange at horizon, warm-white at zenith, off at night
    if (elevation > 5) {
      const t = Math.min(1, (elevation - 5) / 25);
      this._sunLight.color.setRGB(1.0, 0.55 + t * 0.40, 0.20 + t * 0.75);
    } else {
      this._sunLight.color.set(0xff6600);
    }

    // Ambient
    const nightFactor = Math.max(0, -elevation / 82);
    this._ambientLight.intensity = 0.1 + dayFactor * 0.38;
    this._ambientLight.color.setHSL(
      horizonProximity > 0.5 ? 0.06 : 0.1,
      horizonProximity > 0.5 ? 0.8  : 0.2,
      0.8
    );
    if (nightFactor > 0.5) {
      this._ambientLight.color.set(0x101030);
    }

    // Fog colour follows sky horizon
    if (elevation > 0) {
      const blueT = Math.min(1, elevation / 25);
      this.scene.fog.color.lerpColors(
        new THREE.Color(0xff7700), new THREE.Color(0x87ceeb), blueT
      );
    } else {
      this.scene.fog.color.set(0x05050f);
    }

    // Stars – fade in as sun dips below horizon
    if (this._stars) {
      this._stars.material.opacity = Math.max(0, -elevation / 25) * 0.85;
      this._stars.material.needsUpdate = true;
    }

    // Street lamp point lights – on when dark
    const lampsOn = elevation < 8;
    const lampIntensity = lampsOn ? 3.5 : 0;
    for (const pl of this._lampLights) pl.intensity = lampIntensity;

    // Renderer exposure
    this.game.renderer.toneMappingExposure = 0.5 + dayFactor * 0.32;
  }

  // ─── Ground ─────────────────────────────────────────────────────────────────

  _setupGround() {
    const tex = this._makeGrassTexture();
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(60, 60);

    const groundMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.92,
      metalness: 0.0,
    });
    const groundGeo = new THREE.PlaneGeometry(200, 200, 1, 1);
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Zone colour overlays
    for (const [id, zone] of Object.entries(CONFIG.ZONES)) {
      const geo = new THREE.PlaneGeometry(zone.w, zone.h);
      const mat = new THREE.MeshStandardMaterial({
        color: zone.color, transparent: true, opacity: 0.18,
        roughness: 0.95, metalness: 0,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(zone.x + zone.w / 2, 0.01, zone.z + zone.h / 2);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }

    // Sand strip
    const sandTex = this._makeSandTexture();
    sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping;
    sandTex.repeat.set(40, 4);
    const sandGeo = new THREE.PlaneGeometry(200, 22);
    const sandMat = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.95, metalness: 0 });
    const sand = new THREE.Mesh(sandGeo, sandMat);
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(0, 0.02, 70);
    sand.receiveShadow = true;
    this.scene.add(sand);
  }

  _makeGrassTexture(size = 512) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5a9a52';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 6000; i++) {
      const x = Math.random() * size, y = Math.random() * size;
      const h = 95 + Math.random() * 30;
      const l = 28 + Math.random() * 22;
      ctx.fillStyle = `hsl(${h},55%,${l}%)`;
      ctx.fillRect(x, y, 1 + Math.random() * 3, 1 + Math.random() * 3);
    }
    return new THREE.CanvasTexture(c);
  }

  _makeSandTexture(size = 256) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e8d89a';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 3000; i++) {
      const x = Math.random() * size, y = Math.random() * size;
      ctx.fillStyle = `hsl(45,${50 + Math.random()*20}%,${60 + Math.random()*20}%)`;
      ctx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    return new THREE.CanvasTexture(c);
  }

  // ─── Water ──────────────────────────────────────────────────────────────────

  _setupWater() {
    const waterGeo = new THREE.PlaneGeometry(200, 32, 80, 20);

    this._waterMaterial = new THREE.ShaderMaterial({
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying float vWH;
        void main() {
          vUv = uv;
          vec3 p = position;
          float w1 = sin(p.x * 0.50 + uTime * 1.10) * 0.38;
          float w2 = sin(p.z * 0.35 + uTime * 0.75) * 0.28;
          float w3 = sin((p.x + p.z) * 0.28 + uTime * 1.60) * 0.15;
          float w4 = sin(p.x * 0.90 + p.z * 0.60 + uTime * 2.20) * 0.07;
          p.y += w1 + w2 + w3 + w4;
          vWH = (w1 + w2 + w3 + w4 + 0.88) / 1.76;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uDeep;
        uniform vec3 uShallow;
        varying vec2 vUv;
        varying float vWH;
        void main() {
          vec3 col = mix(uDeep, uShallow, vWH);
          float foam = smoothstep(0.78, 1.0, vWH);
          col = mix(col, vec3(0.88, 0.95, 1.0), foam * 0.55);
          float sp = step(0.986, sin(vUv.x * 90.0 + uTime * 5.0) * sin(vUv.y * 70.0 + uTime * 3.8));
          col += vec3(sp * 0.5);
          gl_FragColor = vec4(col, 0.86);
        }
      `,
      uniforms: {
        uTime:    { value: 0 },
        uDeep:    { value: new THREE.Color(0x0044aa) },
        uShallow: { value: new THREE.Color(0x0088dd) },
      },
      transparent: true,
      depthWrite: false,
    });

    const water = new THREE.Mesh(waterGeo, this._waterMaterial);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0.08, 84);
    this.scene.add(water);
  }

  // ─── Stars ──────────────────────────────────────────────────────────────────

  _setupStars() {
    const n = 1800;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi   = Math.acos(2 * Math.random() - 1);
      const r     = 380;
      pos[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = Math.abs(r * Math.cos(phi)) + 30;
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff, size: 0.55,
      transparent: true, opacity: 0,
      sizeAttenuation: true,
    });
    this._stars = new THREE.Points(geo, mat);
    this.scene.add(this._stars);
  }

  // ─── Clouds ─────────────────────────────────────────────────────────────────

  _setupClouds() {
    for (let i = 0; i < 14; i++) {
      const x = (Math.random() - 0.5) * 240;
      const y = 55 + Math.random() * 30;
      const z = (Math.random() - 0.5) * 240;
      const s = 0.8 + Math.random() * 1.4;
      const cloud = this._makeCloud(x, y, z, s);
      this.scene.add(cloud);
      this._clouds.push(cloud);
    }
  }

  _makeCloud(x, y, z, scale) {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 1, metalness: 0,
      transparent: true, opacity: 0.88,
    });
    const puffCount = 4 + Math.floor(Math.random() * 4);
    for (let i = 0; i < puffCount; i++) {
      const r = 4 + Math.random() * 5;
      const geo = new THREE.SphereGeometry(r, 7, 5);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 3,
        (Math.random() - 0.5) * 10,
      );
      mesh.castShadow = false;
      group.add(mesh);
    }
    group.position.set(x, y, z);
    group.scale.setScalar(scale);
    group.userData.speed = 0.3 + Math.random() * 0.5;
    return group;
  }

  // ─── Default scene objects ───────────────────────────────────────────────────

  _placeDefaultObjects() {
    // Trees
    const treePositions = [
      [-10, -5], [12, 8], [-14, 10], [8, -18], [-8, 15],
      [-18, -8], [16, -6], [0, 20], [-20, 20], [20, -20],
      [-12, -20], [22, 5], [-5, 22], [18, 18],
    ];
    for (const [x, z] of treePositions) this._makeTree(x, z);

    // Lamp posts with point lights along the main path
    const lampPositions = [];
    for (let z = -16; z <= 16; z += 8) {
      lampPositions.push([-4.5, z], [4.5, z]);
    }
    for (const [x, z] of lampPositions) this._makeLamp(x, z);

    // Player house
    this._makePlayerHouse(0, -15);
  }

  _makeTree(x, z, scale = 1) {
    const group = new THREE.Group();

    // Trunk
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.35, 2.8, 7);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x7a5c2e, roughness: 0.9, metalness: 0,
    });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.4;
    trunk.castShadow = true;
    group.add(trunk);

    // Multi-sphere canopy (3 layers)
    const leafColor = new THREE.Color().setHSL(
      0.28 + Math.random() * 0.06, 0.6, 0.25 + Math.random() * 0.12
    );
    const leafMat = new THREE.MeshStandardMaterial({
      color: leafColor, roughness: 0.85, metalness: 0,
    });

    const layers = [
      { y: 3.5, r: 1.8, count: 5 },
      { y: 5.0, r: 1.4, count: 4 },
      { y: 6.2, r: 0.9, count: 2 },
    ];
    for (const layer of layers) {
      const geo = new THREE.SphereGeometry(layer.r, 7, 6);
      const main = new THREE.Mesh(geo, leafMat);
      main.position.y = layer.y;
      main.castShadow = true;
      group.add(main);
      for (let i = 0; i < layer.count; i++) {
        const angle = (i / layer.count) * Math.PI * 2;
        const side = new THREE.Mesh(
          new THREE.SphereGeometry(layer.r * 0.75, 6, 5), leafMat
        );
        side.position.set(
          Math.cos(angle) * layer.r * 0.7,
          layer.y - layer.r * 0.3,
          Math.sin(angle) * layer.r * 0.7,
        );
        side.castShadow = true;
        group.add(side);
      }
    }

    group.position.set(x, 0, z);
    group.scale.setScalar(scale);
    this.scene.add(group);
    this._trees.push(group);
    return group;
  }

  _makeLamp(x, z) {
    const group = new THREE.Group();

    // Pole
    const poleGeo = new THREE.CylinderGeometry(0.065, 0.075, 4.5, 8);
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x444444, roughness: 0.5, metalness: 0.9,
    });
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 2.25;
    pole.castShadow = true;
    group.add(pole);

    // Arm
    const armGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6);
    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(0.45, 4.55, 0);
    arm.rotation.z = Math.PI / 2;
    group.add(arm);

    // Lamp head
    const headGeo = new THREE.SphereGeometry(0.28, 10, 8);
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfffde7,
      emissive: 0xffd070,
      emissiveIntensity: 1.2,
      roughness: 0.2, metalness: 0.1,
    });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.set(0.9, 4.55, 0);
    group.add(head);

    // Point light
    const pl = new THREE.PointLight(0xffd070, 0, 14, 1.8);
    pl.position.set(0.9, 4.55, 0);
    group.add(pl);
    this._lampLights.push(pl);

    group.position.set(x, 0, z);
    this.scene.add(group);
    return group;
  }

  _makePlayerHouse(x, z) {
    const group = new THREE.Group();

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xffeaa7, roughness: 0.8, metalness: 0,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0xc0392b, roughness: 0.75, metalness: 0.05,
    });
    const doorMat = new THREE.MeshStandardMaterial({
      color: 0x8B4513, roughness: 0.85, metalness: 0.1,
    });
    const windowMat = new THREE.MeshStandardMaterial({
      color: 0x88bbdd, transparent: true, opacity: 0.65,
      metalness: 0.85, roughness: 0.05,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.8, metalness: 0,
    });

    // Foundation
    const foundGeo = new THREE.BoxGeometry(8.6, 0.35, 8.6);
    const foundMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.9, metalness: 0.1 });
    const found = new THREE.Mesh(foundGeo, foundMat);
    found.position.y = 0.175;
    found.castShadow = true;
    found.receiveShadow = true;
    group.add(found);

    // Body
    const bodyGeo = new THREE.BoxGeometry(8, 5, 8);
    const body = new THREE.Mesh(bodyGeo, wallMat);
    body.position.y = 2.85;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Roof (cone)
    const roofGeo = new THREE.ConeGeometry(6.2, 3.2, 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 6.95;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);

    // Chimney
    const chimneyGeo = new THREE.BoxGeometry(0.8, 2.5, 0.8);
    const chimneyMat = new THREE.MeshStandardMaterial({ color: 0x8b3a3a, roughness: 0.8, metalness: 0.1 });
    const chimney = new THREE.Mesh(chimneyGeo, chimneyMat);
    chimney.position.set(2.5, 7.5, -2);
    chimney.castShadow = true;
    group.add(chimney);

    // Door
    const doorGeo = new THREE.BoxGeometry(1.6, 2.8, 0.12);
    const door = new THREE.Mesh(doorGeo, doorMat);
    door.position.set(0, 1.75, 4.06);
    group.add(door);

    // Door frame
    const dfGeo = new THREE.BoxGeometry(2.0, 3.0, 0.1);
    const df = new THREE.Mesh(dfGeo, trimMat);
    df.position.set(0, 1.8, 4.04);
    group.add(df);

    // Windows (front)
    for (const side of [-2.5, 2.5]) {
      const wg = new THREE.PlaneGeometry(1.1, 1.0);
      const win = new THREE.Mesh(wg, windowMat);
      win.position.set(side, 3.5, 4.07);
      group.add(win);
      // Frame
      const wfGeo = new THREE.BoxGeometry(1.3, 1.2, 0.08);
      const wf = new THREE.Mesh(wfGeo, trimMat);
      wf.position.set(side, 3.5, 4.03);
      group.add(wf);
    }

    // Steps
    for (let s = 0; s < 2; s++) {
      const stepGeo = new THREE.BoxGeometry(2.4 - s * 0.4, 0.18, 0.45 + s * 0.3);
      const stepMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, roughness: 0.85, metalness: 0.1 });
      const step = new THREE.Mesh(stepGeo, stepMat);
      step.position.set(0, 0.35 + s * 0.18, 4.42 + (1 - s) * 0.45);
      group.add(step);
    }

    group.position.set(x, 0, z);
    group.name = 'playerHouse';
    this.scene.add(group);

    // House door interactable
    const doorPt = new THREE.Object3D();
    doorPt.position.set(x, 0, z + 4.5);
    doorPt.userData.prompt = 'Enter House';
    doorPt.userData.interact = () => this.game.enterHouse();
    this.scene.add(doorPt);
    this.game.interactables.push(doorPt);

    return group;
  }

  // ─── Update ─────────────────────────────────────────────────────────────────

  update(delta) {
    // Advance time
    this.timeOfDay = (this.timeOfDay + delta * this.timeSpeed / 60) % 24;
    this._updateSky();

    // Animate water
    if (this._waterMaterial) {
      this._waterMaterial.uniforms.uTime.value += delta;
    }

    // Drift clouds
    for (const cloud of this._clouds) {
      cloud.position.x += cloud.userData.speed * delta;
      if (cloud.position.x > 130) cloud.position.x = -130;
    }

    // Wind – subtle tree sway
    const t = Date.now() * 0.001;
    for (const tree of this._trees) {
      tree.rotation.z = Math.sin(t * 0.6 + tree.position.x * 0.3) * 0.018;
      tree.rotation.x = Math.sin(t * 0.5 + tree.position.z * 0.2) * 0.012;
    }
  }
}
