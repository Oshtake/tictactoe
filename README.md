# Multiplayer Tic-Tac-Toe

Real-time two-player tic-tac-toe in the browser, matched automatically over WebSockets.

## How to Play

1. Open the app and click **Find Game** — you'll be placed in a matchmaking queue.
2. Once a second player joins, the server assigns one player X and one player O at random.
3. Players alternate turns clicking empty cells. The first to complete a row, column, or diagonal wins.
4. If all nine cells are filled with no winner, the game ends in a draw.
5. Click **Play Again** after any result to re-enter the queue.

## Tech Stack

- **Node.js + Express** — serves static files and hosts the WebSocket server
- **Socket.io** — real-time bidirectional communication between clients and server
- **Vanilla HTML/CSS/JS** — no frontend framework; the client is a single static page

## Run Locally

```bash
git clone <repo-url>
cd ttt
npm install
node server.js
```

Then open [http://localhost:3000](http://localhost:3000) in two browser tabs to play against yourself.

## How It Works

The server is the single source of truth. When a client makes a move, it sends a `make-move` event over a WebSocket; the server validates the move, updates the game state, and broadcasts the result to both players. The client never modifies the board directly — it only re-renders what the server confirms.

Matchmaking uses an in-memory queue: the first socket to emit `find-game` waits; the second is paired with it, a shared room ID is created, and both clients receive a `game-start` event. Disconnections are handled gracefully — the remaining player is notified and returned to the menu.
