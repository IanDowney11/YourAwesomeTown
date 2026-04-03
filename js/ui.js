import { CONFIG } from './config.js';

export class UISystem {
  constructor(game) {
    this.game = game;
    this._notifTimer = 0;
  }

  init() {
    this._bindButtons();
    this.updateTokens();
    this.refreshTaskList();
  }

  _el(id) { return document.getElementById(id); }

  _bindButtons() {
    // Build mode toggle
    this._el('btn-build').addEventListener('click', () => {
      const mode = this.game.state.mode;
      if (mode === 'build') this.game.setMode('explore');
      else if (mode === 'explore') this.game.setMode('build');
    });

    // Undo last placement (town)
    this._el('btn-undo').addEventListener('click', () => {
      this.game.building.removeLastBuilding();
    });

    // Undo last placement (house)
    this._el('btn-undo-house').addEventListener('click', () => {
      this.game.house.removeLastFurniture();
    });

    // (btn-coins is wired in main.js)

    // Furniture build toggle (inside house)
    this._el('btn-furnish').addEventListener('click', () => {
      if (this.game.house.buildMode) this.game.house.exitBuildMode();
      else this.game.house.enterBuildMode();
    });

    // Exit house
    this._el('btn-exit-house').addEventListener('click', () => this.game.exitHouse());

    // Pause / resume
    this._el('btn-pause').addEventListener('click', () => this.showPause(true));
    this._el('btn-resume').addEventListener('click', () => this.showPause(false));
    this._el('btn-reset').addEventListener('click', () => {
      if (confirm('Reset all progress? This cannot be undone.')) this.game.save.reset();
    });

    // Car shop
    this._el('btn-close-carshop').addEventListener('click', () => this.closeCarShop());

    // Mobile interact button
    const btnInteract = this._el('btn-interact');
    if (btnInteract) {
      btnInteract.addEventListener('touchstart', e => {
        e.preventDefault();
        this.game.input._justPressed['KeyE'] = true;
      }, { passive: false });
    }
  }

  updateTokens() {
    const t = this.game.state.tokens;
    this._el('token-count').textContent = t;
    this._el('token-count-house').textContent = t;
  }

  refreshTaskList() {
    const list = this._el('task-list');
    list.innerHTML = '';
    const tasks = this.game.tasks.getTasks();
    for (const task of tasks) {
      const done = this.game.tasks.isCompleted(task.id);
      const li = document.createElement('li');
      li.className = done ? 'task-done' : '';
      li.innerHTML = `<span class="task-check">${done ? '✓' : '○'}</span>
        <span class="task-label">${task.label}</span>
        <span class="task-reward">+${task.tokens}</span>`;
      list.appendChild(li);
    }
  }

  showDialog(name, text, color = 0x333333) {
    const hex = '#' + color.toString(16).padStart(6, '0');
    this._el('dialog-name').textContent = name;
    this._el('dialog-name').style.color = hex;
    this._el('dialog-text').textContent = text;
    this._el('dialog-box').style.display = 'flex';

    const close = () => {
      this._el('dialog-box').style.display = 'none';
      this.game.state.mode = this.game.state.mode === 'dialog' ? 'explore' : this.game.state.mode;
    };
    this._el('dialog-close').onclick = close;
    this.game.state.mode = 'dialog';
  }

  showNotification(text) {
    const el = this._el('notification');
    el.textContent = text;
    el.classList.add('show');
    this._notifTimer = 3.0;
  }

  showBuildPanel(visible) {
    this._el('build-panel').style.display = visible ? 'flex' : 'none';
    this._el('btn-build').textContent = visible ? 'Exit Build' : 'Build';
    if (visible) this._populateBuildCatalog();
  }

  _populateBuildCatalog() {
    const container = this._el('build-catalog');
    container.innerHTML = '';
    const cats = ['buildings', 'roads', 'decorations'];
    for (const cat of cats) {
      const items = CONFIG.BUILDINGS.filter(b => b.cat === cat);
      if (items.length === 0) continue;
      const heading = document.createElement('div');
      heading.className = 'catalog-heading';
      heading.textContent = cat.charAt(0).toUpperCase() + cat.slice(1);
      container.appendChild(heading);
      for (const def of items) {
        const btn = document.createElement('button');
        btn.className = 'catalog-item';
        btn.dataset.id = def.id;
        const swatch = document.createElement('span');
        swatch.className = 'color-swatch';
        swatch.style.background = '#' + def.color.toString(16).padStart(6, '0');
        btn.appendChild(swatch);
        btn.appendChild(document.createTextNode(def.name));
        btn.addEventListener('click', () => {
          container.querySelectorAll('.catalog-item').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
          this.game.building.selectItem(def.id);
        });
        container.appendChild(btn);
      }
    }
  }

  showFurniturePanel(visible) {
    this._el('furniture-panel').style.display = visible ? 'flex' : 'none';
    this._el('btn-furnish').textContent = visible ? 'Stop Decorating' : 'Decorate';
    if (visible) this._populateFurnitureCatalog();
  }

  _populateFurnitureCatalog() {
    const container = this._el('furniture-catalog');
    container.innerHTML = '';
    for (const def of CONFIG.FURNITURE) {
      const btn = document.createElement('button');
      btn.className = 'catalog-item';
      const swatch = document.createElement('span');
      swatch.className = 'color-swatch';
      swatch.style.background = '#' + def.color.toString(16).padStart(6, '0');
      btn.appendChild(swatch);
      btn.appendChild(document.createTextNode(def.name));
      btn.addEventListener('click', () => {
        container.querySelectorAll('.catalog-item').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        this.game.house.selectFurniture(def.id);
      });
      container.appendChild(btn);
    }
  }

  openCarShop() {
    const container = this._el('carshop-cars');
    container.innerHTML = '';
    for (const def of CONFIG.CARS) {
      const owned = this.game.state.ownedCars.includes(def.id);
      const card = document.createElement('div');
      card.className = 'car-card';
      const swatch = document.createElement('div');
      swatch.className = 'car-swatch';
      swatch.style.background = '#' + def.color.toString(16).padStart(6, '0');
      card.appendChild(swatch);
      const info = document.createElement('div');
      info.innerHTML = `<strong>${def.name}</strong><br>${owned ? '✓ Owned' : def.price + ' tokens'}`;
      card.appendChild(info);
      if (!owned) {
        const btn = document.createElement('button');
        btn.textContent = 'Buy';
        btn.className = 'buy-btn';
        btn.addEventListener('click', () => this.game.cars.buyCar(def.id));
        card.appendChild(btn);
      }
      container.appendChild(card);
    }
    this._el('carshop-panel').style.display = 'flex';
  }

  closeCarShop() {
    this._el('carshop-panel').style.display = 'none';
  }

  onModeChange(prev, next) {
    // Show/hide HUD elements per mode
    const isHouse = next === 'house';
    const isBuild = next === 'build';
    const isDrive = next === 'drive';

    this._el('hud-town').style.display = isHouse ? 'none' : 'flex';
    this._el('hud-house').style.display = isHouse ? 'flex' : 'none';
    this._el('btn-build').style.display = (isHouse || isDrive) ? 'none' : 'inline-block';
    this._el('build-panel').style.display = (isBuild) ? 'flex' : 'none';
    this._el('furniture-panel').style.display = 'none';

    // Mode label
    const modeLabel = { explore: '', build: 'Build Mode', drive: 'Driving', dialog: '', house: 'Inside House' };
    this._el('mode-label').textContent = modeLabel[next] || '';
  }

  showPause(visible) {
    this._el('pause-menu').style.display = visible ? 'flex' : 'none';
  }

  updateInteractPrompt() {
    const nearest = this.game.state.mode === 'explore' ? this.game.player.getNearestInteractable() : null;
    const promptEl = this._el('interact-prompt');
    if (nearest) {
      promptEl.textContent = `[E] ${nearest.userData.prompt}`;
      promptEl.style.display = 'block';
    } else {
      promptEl.style.display = 'none';
    }
  }

  update(delta) {
    if (this._notifTimer > 0) {
      this._notifTimer -= delta;
      if (this._notifTimer <= 0) {
        this._el('notification').classList.remove('show');
      }
    }
    this.updateInteractPrompt();
  }
}
