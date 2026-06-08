const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const { addToQueue, handleDisconnect, activeGames, playerRooms } = require('./matchmaking');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

io.on('connection', (socket) => {
  console.log(`Player connected: ${socket.id}`);

  socket.on('find-game', () => {
    addToQueue(socket, io);
  });

  socket.on('make-move', ({ index }) => {
    if (!Number.isInteger(index) || index < 0 || index > 8) {
      return socket.emit('error', { message: 'Invalid move' });
    }

    const roomId = playerRooms.get(socket.id);
    const entry = activeGames.get(roomId);

    if (!entry) return;

    const { game, players } = entry;
    const playerMark = players.X === socket.id ? 'X' : players.O === socket.id ? 'O' : null;
    if (!playerMark) return;

    const { currentTurn } = game.getState();

    if (currentTurn !== playerMark) {
      return socket.emit('error', { message: 'Not your turn' });
    }

    const { valid, symbol, winner, isDraw, board } = game.makeMove(index);

    if (!valid) {
      return socket.emit('error', { message: 'Invalid move' });
    }

    const isGameOver = !!(winner || isDraw);
    io.to(roomId).emit('move-made', {
      index,
      symbol,
      board,
      currentTurn: isGameOver ? null : game.getState().currentTurn,
    });

    if (isGameOver) {
      const result = winner || 'draw';
      io.to(roomId).emit('game-over', { result });
      console.log(`Game over in ${roomId}: ${result}`);
      activeGames.delete(roomId);
      playerRooms.delete(players.X);
      playerRooms.delete(players.O);
      io.socketsLeave(roomId);
    }
  });

  socket.on('disconnect', () => {
    console.log(`Player disconnected: ${socket.id}`);
    handleDisconnect(socket, io);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
