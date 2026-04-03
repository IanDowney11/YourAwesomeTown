import { CONFIG } from './config.js';

const DAILY_COUNT = 5;

export class TaskSystem {
  constructor(game) {
    this.game = game;
    // Per-session tracking
    this._placeCounts = {}; // targetId -> count placed today
    this._placeAnyCounts = 0;
    this._driveAccum = 0;
  }

  init() {
    this._checkDailyReset();
    if (!this.game.state.activeTasks || this.game.state.activeTasks.length === 0) {
      this._generateTasks();
    }
    this.game.ui.refreshTaskList();
  }

  _checkDailyReset() {
    const today = new Date().toDateString();
    if (this.game.state.lastDate !== today) {
      this.game.state.lastDate = today;
      this.game.state.taskProgress = {};
      this.game.state.activeTasks = [];
      this._generateTasks();
    }
  }

  _generateTasks() {
    const pool = [...CONFIG.TASK_TEMPLATES];
    // Shuffle
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    this.game.state.activeTasks = pool.slice(0, DAILY_COUNT).map(t => ({
      ...t,
      _placedCount: 0,
    }));
  }

  getTasks() { return this.game.state.activeTasks || []; }

  isCompleted(taskId) {
    return !!this.game.state.taskProgress[taskId];
  }

  _complete(task) {
    if (this.isCompleted(task.id)) return;
    this.game.state.taskProgress[task.id] = true;
    this.game.addTokens(task.tokens);
    this.game.ui.refreshTaskList();
    this.game.ui.showNotification(`Task complete! +${task.tokens} tokens`);
    this.game.state.townLevel += 1;
    this.game.save.save();
  }

  onTalkToNPC(npcId) {
    for (const task of this.getTasks()) {
      if (this.isCompleted(task.id)) continue;
      if (task.type === 'talk' && task.npcId === npcId) {
        this._complete(task);
      }
    }
  }

  onPlace(itemId) {
    this._placeCounts[itemId] = (this._placeCounts[itemId] || 0) + 1;
    this._placeAnyCounts++;

    for (const task of this.getTasks()) {
      if (this.isCompleted(task.id)) continue;

      if (task.type === 'place' && task.targetId === itemId) {
        task._placedCount = (task._placedCount || 0) + 1;
        if (task._placedCount >= task.count) this._complete(task);
      }

      if (task.type === 'placeAny') {
        task._placedCount = (task._placedCount || 0) + 1;
        if (task._placedCount >= task.count) this._complete(task);
      }
    }
  }

  onDriveEnd(seconds) {
    this._driveAccum += seconds;
    for (const task of this.getTasks()) {
      if (this.isCompleted(task.id)) continue;
      if (task.type === 'drive' && this._driveAccum >= task.duration) {
        this._complete(task);
      }
    }
  }

  update(delta) {
    // nothing per-frame needed
  }
}
