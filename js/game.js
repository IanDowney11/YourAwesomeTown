import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { CONFIG } from './config.js';
import { InputHandler } from './input.js';
import { SaveSystem } from './save.js';
import { World } from './world.js';
import { ZoneSystem } from './zones.js';
import { Player } from './player.js';
import { Camera } from './camera.js';
import { NPCSystem } from './npcs.js';
import { BuildingSystem } from './building.js';
import { CarSystem } from './cars.js';
import { TaskSystem } from './tasks.js';
import { HouseSystem } from './house.js';
import { UISystem } from './ui.js';

export class Game {
  constructor() {
    this.canvas = document.getElementById('canvas');

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.75;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.clock = new THREE.Clock();
    this.interactables = [];

    // Environment map for PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Game state
    this.state = {
      mode: 'explore',
      tokens: CONFIG.ECONOMY.START_TOKENS,
      unlockedZones: [],
      ownedCars: [],
      placedBuildings: [],
      houseFurniture: [],
      taskProgress: {},
      activeTasks: [],
      lastDate: '',
      townLevel: 0,
    };

    // Systems
    this.input    = new InputHandler();
    this.save     = new SaveSystem(this);
    this.world    = new World(this);
    this.zones    = new ZoneSystem(this);
    this.player   = new Player(this);
    this.camera   = new Camera(this);
    this.npcs     = new NPCSystem(this);
    this.building = new BuildingSystem(this);
    this.cars     = new CarSystem(this);
    this.tasks    = new TaskSystem(this);
    this.house    = new HouseSystem(this);
    this.ui       = new UISystem(this);

    this.composer = null;
    this.bloomPass = null;
  }

  init() {
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.save.load();
    this.world.init();
    this.zones.init();
    this.player.init();
    this.camera.init();
    this.npcs.init();
    this.building.init();
    this.cars.init();
    this.tasks.init();
    this.house.init();
    this.ui.init();

    // Init post-processing after camera is ready
    this._initComposer();

    window.addEventListener('resize', () => this._onResize());

    window.addEventListener('keydown', e => {
      if (e.code === 'KeyB' && this.state.mode !== 'house' && this.state.mode !== 'drive') {
        this.setMode(this.state.mode === 'build' ? 'explore' : 'build');
      }
      if (e.code === 'Escape' && this.state.mode === 'build') this.setMode('explore');
      if (e.code === 'Escape' && this.state.mode === 'dialog') {
        document.getElementById('dialog-box').style.display = 'none';
        this.state.mode = 'explore';
      }
    });
  }

  _initComposer() {
    const w = window.innerWidth, h = window.innerHeight;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera.camera));

    // strength, radius, threshold — only very bright emissives bloom
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.18, 0.5, 0.95);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
  }

  start() {
    document.getElementById('loading').style.display = 'none';
    this.clock.start();
    this._animate();
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const delta = Math.min(this.clock.getDelta(), 0.1);
    this._update(delta);
    this._render();
  }

  _update(delta) {
    if (this.state.mode === 'house') {
      this.house.update(delta);
    } else {
      this.world.update(delta);
      this.player.update(delta);
      this.camera.update(delta);
      this.npcs.update(delta);
      this.building.update(delta);
      this.cars.update(delta);
    }
    this.tasks.update(delta);
    this.ui.update(delta);
    this.input.lateUpdate();
  }

  _render() {
    if (this.state.mode === 'house') {
      // Direct render for house interior (no bloom)
      this.renderer.render(this.house.scene, this.house.camera);
    } else {
      this.composer.render();
    }
  }

  _onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w, h);
    this.camera.camera.aspect = w / h;
    this.camera.camera.updateProjectionMatrix();
    this.house.camera.aspect = w / h;
    this.house.camera.updateProjectionMatrix();
  }

  setMode(mode) {
    const prev = this.state.mode;
    this.state.mode = mode;
    this.ui.onModeChange(prev, mode);
    if (mode === 'build' && prev !== 'build') this.building.activate();
    else if (prev === 'build' && mode !== 'build') this.building.deactivate();
  }

  addTokens(amount) {
    this.state.tokens += amount;
    this.ui.updateTokens();
    this.save.save();
  }

  spendTokens(amount) {
    if (this.state.tokens < amount) return false;
    this.state.tokens -= amount;
    this.ui.updateTokens();
    return true;
  }

  enterHouse() {
    this.setMode('house');
    this.ui.showNotification('Inside your house. Press E or Q to exit.');
  }

  exitHouse() {
    this.house.exitBuildMode();
    this.setMode('explore');
  }
}
