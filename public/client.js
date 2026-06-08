const socket = io();

const statusEl  = document.getElementById('status');
const cells     = document.querySelectorAll('.cell');
const restartBtn = document.getElementById('restart');

const WIN_LINES = [
  [0,1,2],[3,4,5],[6,7,8],
  [0,3,6],[1,4,7],[2,5,8],
  [0,4,8],[2,4,6],
];

let mySymbol   = null;
let myRoomId   = null;
let myTurn     = false;
let gameActive = false;
let currentBoard = Array(9).fill(null);

function setStatus(text, cls) {
  statusEl.textContent = text;
  statusEl.className = cls || '';
}

function updateInteractivity() {
  cells.forEach((cell, i) => {
    const occupied = currentBoard[i] !== null;
    cell.classList.toggle('disabled', !gameActive || !myTurn || occupied);
  });
}

function findWinningLine(board) {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return [a, b, c];
  }
  return null;
}

function resetBoard() {
  mySymbol = null;
  myRoomId = null;
  myTurn = false;
  gameActive = false;
  currentBoard = Array(9).fill(null);
  cells.forEach(cell => { cell.textContent = ''; cell.className = 'cell disabled'; });
}

// Show Find Game button on initial load
restartBtn.textContent = 'Find Game';
restartBtn.style.display = 'inline-block';

restartBtn.addEventListener('click', () => {
  resetBoard();
  restartBtn.style.display = 'none';
  setStatus('Searching for opponent...');
  socket.emit('find-game');
});

socket.on('waiting', () => {
  setStatus('Waiting for another player...');
});

socket.on('game-start', ({ symbol, roomId }) => {
  mySymbol   = symbol;
  myRoomId   = roomId;
  myTurn     = symbol === 'X';
  gameActive = true;
  currentBoard = Array(9).fill(null);

  restartBtn.style.display = 'none';
  cells.forEach(cell => { cell.textContent = ''; cell.className = 'cell'; });
  updateInteractivity();
  setStatus(
    myTurn ? `You are ${mySymbol} — your turn` : `You are ${mySymbol} — opponent's turn`,
    myTurn ? 'your-turn' : 'their-turn'
  );
});

cells.forEach(cell => {
  cell.addEventListener('click', () => {
    if (!gameActive || !myTurn || cell.classList.contains('disabled')) return;
    myTurn = false;
    updateInteractivity();
    socket.emit('make-move', { index: Number(cell.dataset.index) });
  });
});

socket.on('move-made', ({ index, symbol, board, currentTurn }) => {
  currentBoard = board;
  const cell = cells[index];
  if (!cell) return;
  cell.textContent = symbol;
  cell.classList.add('taken', symbol.toLowerCase());
  myTurn = currentTurn === mySymbol;
  updateInteractivity();
  setStatus(
    myTurn ? 'Your turn' : "Opponent's turn",
    myTurn ? 'your-turn' : 'their-turn'
  );
});

socket.on('game-over', ({ result }) => {
  gameActive = false;
  myTurn = false;
  updateInteractivity();

  const winLine = findWinningLine(currentBoard);
  if (winLine) winLine.forEach(i => cells[i].classList.add('winner'));

  restartBtn.textContent = 'Play Again';
  restartBtn.style.display = 'inline-block';

  if (result === 'draw') {
    setStatus("It's a draw!", 'game-over');
  } else {
    setStatus(result === mySymbol ? 'You win!' : 'You lose.', 'game-over');
  }
});

socket.on('opponent-left', () => {
  gameActive = false;
  myTurn = false;
  updateInteractivity();
  restartBtn.textContent = 'Play Again';
  restartBtn.style.display = 'inline-block';
  setStatus('Opponent disconnected.', 'game-over');
});

socket.on('error', ({ message }) => {
  setStatus(message, 'their-turn');
});
