import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const server = createServer(app);
  const io = new Server(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  const PORT = 3000;

  // Simple game state management on server
  const rooms: Record<string, {
    players: Record<string, { id: string; name: string; snake: any[]; direction: any; color: string; score: number }>;
    food: { x: number; y: number } | null;
    status: "waiting" | "playing" | "gameover";
  }> = {};

  const GRID_SIZE = 20;

  function spawnFood(room: any) {
    let newFood;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
      // Check if food is on any snake
      let onSnake = false;
      for (const p of Object.values(room.players) as any[]) {
        if (p.snake.some((seg: any) => seg.x === newFood!.x && seg.y === newFood!.y)) {
          onSnake = true;
          break;
        }
      }
      if (!onSnake) break;
    }
    return newFood;
  }

  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("join-room", ({ roomId, playerName }) => {
      socket.join(roomId);
      if (!rooms[roomId]) {
        rooms[roomId] = {
          players: {},
          food: null,
          status: "waiting",
        };
      }

      const colors = ["#ef4444", "#3b82f6", "#10b981", "#f59e0b"];
      const playerIndex = Object.keys(rooms[roomId].players).length;

      rooms[roomId].players[socket.id] = {
        id: socket.id,
        name: playerName || `Player ${playerIndex + 1}`,
        snake: [{ x: 5 + playerIndex * 5, y: 10 }],
        direction: { x: 0, y: -1 },
        color: colors[playerIndex % colors.length],
        score: 0,
      };

      io.to(roomId).emit("room-update", rooms[roomId]);
    });

    socket.on("update-direction", ({ roomId, direction }) => {
      if (rooms[roomId] && rooms[roomId].players[socket.id]) {
        const player = rooms[roomId].players[socket.id];
        // Prevent 180 degree turns
        if (direction.x !== -player.direction.x || direction.y !== -player.direction.y) {
          player.direction = direction;
        }
      }
    });

    socket.on("start-game", (roomId) => {
      if (rooms[roomId] && rooms[roomId].status !== "playing") {
        rooms[roomId].status = "playing";
        rooms[roomId].food = spawnFood(rooms[roomId]);
        io.to(roomId).emit("game-started", rooms[roomId]);
        
        // Start game tick
        const gameTick = setInterval(() => {
          if (!rooms[roomId] || rooms[roomId].status !== "playing") {
            clearInterval(gameTick);
            return;
          }

          const room = rooms[roomId];
          const players = Object.values(room.players);
          let collisionOccurred = false;

          players.forEach((player: any) => {
            const head = {
              x: (player.snake[0].x + player.direction.x + GRID_SIZE) % GRID_SIZE,
              y: (player.snake[0].y + player.direction.y + GRID_SIZE) % GRID_SIZE,
            };

            // Check self-collision or other snake collision
            let hit = false;
            players.forEach((p: any) => {
              if (p.snake.some((seg: any) => seg.x === head.x && seg.y === head.y)) {
                hit = true;
              }
            });

            if (hit) {
              collisionOccurred = true;
            } else {
              player.snake.unshift(head);
              if (room.food && head.x === room.food.x && head.y === room.food.y) {
                player.score += 10;
                room.food = spawnFood(room);
              } else {
                player.snake.pop();
              }
            }
          });

          if (collisionOccurred) {
            room.status = "gameover";
            io.to(roomId).emit("game-over", room);
            clearInterval(gameTick);
          } else {
            io.to(roomId).emit("tick", room);
          }
        }, 150);
      }
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
      // Clean up rooms
      for (const roomId in rooms) {
        if (rooms[roomId].players[socket.id]) {
          delete rooms[roomId].players[socket.id];
          if (Object.keys(rooms[roomId].players).length === 0) {
            delete rooms[roomId];
          } else {
            io.to(roomId).emit("room-update", rooms[roomId]);
          }
        }
      }
    });
  });

  // Vite integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
