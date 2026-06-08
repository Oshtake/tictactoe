const TicTacToeGame = require('./game');
const { randomUUID } = require('crypto');

const queue = [];                 // sockets waiting for an opponent
const activeGames = new Map();    // roomId  -> { game, players: { X: socketId, O: socketId } }
const playerRooms = new Map();    // socketId -> roomId

function addToQueue(socket, io) {
  if (playerRooms.has(socket.id) || queue.includes(socket)) return;

  if (queue.length > 0) {
    const opponent = queue.shift();

    if (!opponent.connected) {
      return addToQueue(socket, io);
    }

    const roomId = randomUUID();

    const [xSocket, oSocket] = Math.random() < 0.5
      ? [socket, opponent]
      : [opponent, socket];

    socket.join(roomId);
    opponent.join(roomId);

    playerRooms.set(socket.id,   roomId);
    playerRooms.set(opponent.id, roomId);

    const game = new TicTacToeGame();
    activeGames.set(roomId, {
      game,
      players: { X: xSocket.id, O: oSocket.id },
    });

    xSocket.emit('game-start', { symbol: 'X', roomId });
    oSocket.emit('game-start', { symbol: 'O', roomId });
  } else {
    queue.push(socket);
    socket.emit('waiting');
  }
}

function removeFromQueue(socket) {
  const idx = queue.indexOf(socket);
  if (idx !== -1) queue.splice(idx, 1);
}

function handleDisconnect(socket, io) {
  removeFromQueue(socket);

  const roomId = playerRooms.get(socket.id);
  if (!roomId) return;

  playerRooms.delete(socket.id);

  const entry = activeGames.get(roomId);
  if (!entry) return;

  const opponentId = entry.players.X === socket.id
    ? entry.players.O
    : entry.players.X;

  io.to(roomId).emit('opponent-left');
  playerRooms.delete(opponentId);
  activeGames.delete(roomId);
}

module.exports = { addToQueue, removeFromQueue, handleDisconnect, activeGames, playerRooms };
