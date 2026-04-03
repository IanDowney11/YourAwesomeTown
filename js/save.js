const SAVE_KEY = 'your_awesome_town_v1';

export class SaveSystem {
  constructor(game) {
    this.game = game;
  }

  save() {
    const s = this.game.state;
    const data = {
      tokens: s.tokens,
      unlockedZones: s.unlockedZones,
      ownedCars: s.ownedCars,
      placedBuildings: s.placedBuildings.map(b => ({
        id: b.id, x: b.x, z: b.z, ry: b.ry,
      })),
      houseFurniture: s.houseFurniture.map(f => ({
        id: f.id, x: f.x, z: f.z, ry: f.ry,
      })),
      taskProgress: s.taskProgress,
      activeTasks: s.activeTasks,
      lastDate: s.lastDate,
      townLevel: s.townLevel,
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (e) {
      console.warn('Save failed:', e);
    }
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      const s = this.game.state;
      s.tokens        = data.tokens        ?? s.tokens;
      s.unlockedZones = data.unlockedZones ?? s.unlockedZones;
      s.ownedCars     = data.ownedCars     ?? s.ownedCars;
      s.placedBuildings = data.placedBuildings ?? s.placedBuildings;
      s.houseFurniture  = data.houseFurniture  ?? s.houseFurniture;
      s.taskProgress  = data.taskProgress  ?? s.taskProgress;
      s.activeTasks   = data.activeTasks   ?? s.activeTasks;
      s.lastDate      = data.lastDate      ?? s.lastDate;
      s.townLevel     = data.townLevel     ?? s.townLevel;
    } catch (e) {
      console.warn('Load failed:', e);
    }
  }

  reset() {
    localStorage.removeItem(SAVE_KEY);
    location.reload();
  }
}
