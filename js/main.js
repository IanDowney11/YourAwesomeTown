import { Game } from './game.js';

const game = new Game();
game.init();
game.start();

// Coins button wired up here, directly on the game instance
document.getElementById('btn-coins').addEventListener('click', () => {
  game.state.tokens += 1000;
  document.getElementById('token-count').textContent = game.state.tokens;
  document.getElementById('token-count-house').textContent = game.state.tokens;
  const n = document.getElementById('notification');
  n.textContent = '+1000 tokens!';
  n.classList.add('show');
  setTimeout(() => n.classList.remove('show'), 3000);
});
