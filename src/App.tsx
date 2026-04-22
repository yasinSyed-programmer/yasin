import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { io, Socket } from 'socket.io-client';
import { Tv, Monitor, Users, User, Play, RefreshCw, Trophy, Settings, ChevronRight } from 'lucide-react';
import { GameRoom, GraphicsMode, Point, Player } from './types';
import { GRID_SIZE } from './constants';

export default function App() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [roomId, setRoomId] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [inRoom, setInRoom] = useState(false);
  const [room, setRoom] = useState<GameRoom | null>(null);
  const [graphicsMode, setGraphicsMode] = useState<GraphicsMode>('modern');
  const [showSettings, setShowSettings] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const newSocket = io();
    setSocket(newSocket);

    newSocket.on('room-update', (updatedRoom: GameRoom) => {
      setRoom(updatedRoom);
    });

    newSocket.on('game-started', (updatedRoom: GameRoom) => {
      setRoom(updatedRoom);
    });

    newSocket.on('tick', (updatedRoom: GameRoom) => {
      setRoom(updatedRoom);
    });

    newSocket.on('game-over', (updatedRoom: GameRoom) => {
      setRoom(updatedRoom);
    });

    return () => {
      newSocket.close();
    };
  }, []);

  const joinRoom = () => {
    if (socket && roomId && playerName) {
      socket.emit('join-room', { roomId, playerName });
      setInRoom(true);
    }
  };

  const startGame = () => {
    if (socket && roomId) {
      socket.emit('start-game', roomId);
    }
  };

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!socket || !inRoom) return;

    let direction: Point | null = null;
    switch (e.key) {
      case 'ArrowUp': case 'w': case 'W': direction = { x: 0, y: -1 }; break;
      case 'ArrowDown': case 's': case 'S': direction = { x: 0, y: 1 }; break;
      case 'ArrowLeft': case 'a': case 'A': direction = { x: -1, y: 0 }; break;
      case 'ArrowRight': case 'd': case 'D': direction = { x: 1, y: 0 }; break;
    }

    if (direction) {
      socket.emit('update-direction', { roomId, direction });
    }
  }, [socket, inRoom, roomId]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  useEffect(() => {
    if (!canvasRef.current || !room) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cellSize = canvas.width / GRID_SIZE;

    // Clear background
    if (graphicsMode === 'retro') {
      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Retro Grid
      ctx.strokeStyle = 'rgba(0, 255, 0, 0.05)';
      ctx.beginPath();
      for (let i = 0; i <= GRID_SIZE; i++) {
        ctx.moveTo(i * cellSize, 0);
        ctx.lineTo(i * cellSize, canvas.height);
        ctx.moveTo(0, i * cellSize);
        ctx.lineTo(canvas.width, i * cellSize);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Modern Grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= GRID_SIZE; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cellSize, 0);
        ctx.lineTo(i * cellSize, canvas.height);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * cellSize);
        ctx.lineTo(canvas.width, i * cellSize);
        ctx.stroke();
      }
    }

    // Draw Food
    if (room.food) {
      if (graphicsMode === 'retro') {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(
          room.food.x * cellSize + 2,
          room.food.y * cellSize + 2,
          cellSize - 4,
          cellSize - 4
        );
      } else {
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#f59e0b';
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(
          room.food.x * cellSize + cellSize / 2,
          room.food.y * cellSize + cellSize / 2,
          cellSize / 2 - 4,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    // Draw Snakes
    Object.values(room.players).forEach((player: Player) => {
      player.snake.forEach((segment, index) => {
        if (graphicsMode === 'retro') {
          ctx.fillStyle = player.id === socket?.id ? '#22c55e' : '#f8fafc';
          ctx.fillRect(
            segment.x * cellSize + 1,
            segment.y * cellSize + 1,
            cellSize - 2,
            cellSize - 2
          );
        } else {
          ctx.shadowBlur = index === 0 ? 15 : 8;
          ctx.shadowColor = player.color;
          ctx.fillStyle = player.color;
          
          const radius = index === 0 ? 6 : 4;
          ctx.beginPath();
          ctx.roundRect(
            segment.x * cellSize + 2,
            segment.y * cellSize + 2,
            cellSize - 4,
            cellSize - 4,
            radius
          );
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      });
    });

    // Retro scanning effect
    if (graphicsMode === 'retro') {
      ctx.fillStyle = 'rgba(18, 16, 16, 0.1)';
      for (let i = 0; i < canvas.height; i += 4) {
        ctx.fillRect(0, i, canvas.width, 1);
      }
    }
  }, [room, graphicsMode, socket?.id]);

  return (
    <div className="min-h-screen bg-[#050505] text-[#e2e8f0] font-sans selection:bg-blue-500/30 overflow-hidden">
      <AnimatePresence mode="wait">
        {!inRoom ? (
          <motion.div
            key="home"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="flex flex-col items-center justify-center min-h-screen p-6"
          >
            <div className="relative mb-12 flex flex-col items-center">
              <span className="text-[10px] uppercase tracking-[0.3em] text-[#94a3b8] font-bold mb-2">MULTIPLAYER PROTOCOL</span>
              <motion.h1 
                className="text-7xl md:text-9xl font-black tracking-tighter text-white drop-shadow-[0_0_30px_rgba(255,255,255,0.1)]"
              >
                SNAKE.IO
              </motion.h1>
            </div>

            <div className="w-full max-w-md bg-[#111] border border-[#334155] p-8 rounded-xl shadow-2xl">
              <div className="space-y-6">
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.2em] text-[#94a3b8] font-bold mb-3">Target Handle</label>
                  <input
                    type="text"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="ENTER DESIGNATION..."
                    className="w-full bg-[#050505] border border-[#334155] rounded-lg p-4 outline-none text-[#f8fafc] font-mono focus:border-blue-500/50 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.2em] text-[#94a3b8] font-bold mb-3">Room Access Code</label>
                  <input
                    type="text"
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value)}
                    placeholder="PROTOCOL ID..."
                    className="w-full bg-[#050505] border border-[#334155] rounded-lg p-4 outline-none text-[#f8fafc] font-mono focus:border-blue-500/50 transition-all"
                  />
                </div>
                <button
                  onClick={joinRoom}
                  disabled={!playerName || !roomId}
                  className="w-full relative group overflow-hidden bg-white text-black p-4 rounded-lg font-bold transition-all hover:bg-slate-200 disabled:opacity-20 disabled:grayscale"
                >
                  <span className="flex items-center justify-center gap-2">
                    INITIALIZE CONNECTION <ChevronRight className="w-4 h-4" />
                  </span>
                </button>
              </div>
            </div>

            <div className="mt-12 flex bg-[#111] p-1 border border-[#334155] rounded-xl">
              <button 
                onClick={() => setGraphicsMode('retro')}
                className={`flex items-center gap-2 px-6 py-2 rounded-lg text-[10px] font-black tracking-widest transition-all ${
                  graphicsMode === 'retro' ? 'bg-[#334155] text-white shadow-lg' : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                <Tv className="w-3.5 h-3.5" /> RETRO
              </button>
              <button 
                onClick={() => setGraphicsMode('modern')}
                className={`flex items-center gap-2 px-6 py-2 rounded-lg text-[10px] font-black tracking-widest transition-all ${
                  graphicsMode === 'modern' ? 'bg-[#334155] text-white shadow-lg' : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" /> MODERN
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="game"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid grid-cols-[280px_1fr_280px] h-screen text-[#e2e8f0] overflow-hidden bg-[#1e293b] gap-[1px]"
          >
            {/* Left Sidebar */}
            <aside className="bg-[#0a0a0a] p-8 flex flex-col gap-8 h-full">
              <div className="flex flex-col gap-1">
                <h1 className="text-xl font-black tracking-tighter text-white">SNAKE.IO</h1>
                <p className="text-[10px] text-[#94a3b8] font-bold tracking-widest uppercase">MULTIPLAYER PROTOCOL</p>
              </div>

              <div className="flex-1 space-y-6 overflow-y-auto pr-2 custom-scrollbar">
                <div className="text-[10px] uppercase tracking-[0.2em] text-[#94a3b8] font-bold">Active Statistics</div>
                {room && (Object.values(room.players) as Player[]).map((player) => (
                  <div 
                    key={player.id}
                    className="bg-[#111111] border border-[#334155] p-5 rounded-xl space-y-3 relative overflow-hidden"
                  >
                    {player.id === socket?.id && (
                      <div className="absolute top-0 right-0 p-1">
                        <div className="w-1.5 h-1.5 rounded-full bg-blue-500 shadow-[0_0_8px_#3b82f6]" />
                      </div>
                    )}
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: player.color }} />
                        <span className="text-[10px] font-bold text-[#94a3b8] uppercase tracking-wider truncate max-w-[100px]">{player.name}</span>
                      </div>
                      <span className={`text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-tighter ${
                        graphicsMode === 'retro' ? 'bg-[#166534] text-[#4ade80]' : 'bg-[#1e40af] text-[#93c5fd]'
                      }`}>
                        {graphicsMode}
                      </span>
                    </div>
                    <div className="text-3xl font-mono font-bold text-[#f8fafc] leading-none">
                      {player.score.toLocaleString('en-US', { minimumIntegerDigits: 5, useGrouping: false })}
                    </div>
                    <div className="w-full bg-[#1e293b] h-1 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, (player.score / 500) * 100)}%` }}
                        className={`h-full ${graphicsMode === 'retro' ? 'bg-[#22c55e]' : 'bg-[#3b82f6]'}`} 
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-auto space-y-4 pt-8 border-t border-[#334155]">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] text-[#94a3b8] font-bold uppercase tracking-widest">Server Identity</span>
                  <div className="text-[11px] flex items-center gap-2 font-mono">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                    US-CENTRAL-01 (24ms)
                  </div>
                </div>
                <button 
                  onClick={() => setInRoom(false)}
                  className="w-full py-3 rounded-lg border border-[#334155] text-[10px] font-bold text-[#94a3b8] hover:text-white hover:border-white/20 transition-all uppercase tracking-widest"
                >
                  Terminate Socket
                </button>
              </div>
            </aside>

            {/* Main Viewport */}
            <main className="bg-[#050505] relative flex flex-col px-12 py-8 overflow-hidden items-center justify-center">
              <div className="w-full flex justify-between items-end mb-8 max-w-[600px]">
                <div className="flex flex-col">
                  <span className="text-[10px] text-[#94a3b8] font-bold uppercase tracking-widest mb-1">Current Match</span>
                  <span className="text-xl font-bold text-white tracking-tight">QUARTZ ARENA</span>
                </div>
                <div className="flex gap-8">
                  <div className="flex flex-col items-end">
                    <span className="text-[10px] text-[#94a3b8] font-bold uppercase tracking-widest mb-1">Time Elapsed</span>
                    <span className="font-mono text-lg text-[#f8fafc]">04:52</span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-[10px] text-[#94a3b8] font-bold uppercase tracking-widest mb-1">Spectators</span>
                    <span className="font-mono text-lg text-[#f8fafc]">1,204</span>
                  </div>
                </div>
              </div>

              <div className="relative">
                <canvas
                  ref={canvasRef}
                  width={600}
                  height={600}
                  className={`aspect-square max-w-full max-h-[65vh] rounded-xl transition-all duration-1000 ${
                    graphicsMode === 'retro' 
                      ? 'border-2 border-[#334155] shadow-[0_0_40px_rgba(34,197,94,0.05)]' 
                      : 'border-2 border-[#1e293b] shadow-2xl'
                  } ${room?.status === 'gameover' ? 'grayscale opacity-30 blur-[2px]' : ''}`}
                  style={{
                    backgroundImage: 'radial-gradient(#1e293b 1px, transparent 1px)',
                    backgroundSize: '30px 30px'
                  }}
                />

                <AnimatePresence>
                  {room?.status === 'gameover' && (
                    <motion.div 
                      initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
                      animate={{ opacity: 1, backdropFilter: 'blur(8px)' }}
                      className="absolute inset-0 flex flex-col items-center justify-center rounded-xl z-20"
                    >
                      <Trophy className="w-12 h-12 text-blue-400 mb-4" />
                      <h2 className="text-4xl font-black mb-1 text-white tracking-tighter">HALTED</h2>
                      <p className="text-[10px] text-[#94a3b8] font-bold tracking-[0.3em] uppercase mb-8">CONNECTION SEVERED</p>
                      
                      <button
                        onClick={startGame}
                        className="bg-white text-black px-8 py-3 rounded-lg font-bold text-sm hover:scale-105 transition-all shadow-xl"
                      >
                        REBOOT CORE
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="mt-12 flex gap-4 bg-[#111111] border border-[#334155] px-8 py-3 rounded-full items-center shadow-lg">
                <div className="flex items-center gap-3 pr-6 border-r border-[#334155]">
                  <span className="text-[10px] text-[#94a3b8] font-bold uppercase tracking-wider">Engine:</span>
                  <span className="text-[11px] font-mono font-bold text-blue-400">HYBRID-GL</span>
                </div>
                <div className="flex items-center gap-6">
                  <div className="flex items-center gap-2">
                    <kbd className="bg-[#1e293b] px-2 py-0.5 rounded text-[10px] text-white font-mono uppercase">W/A/S/D</kbd>
                    <span className="text-[10px] text-[#94a3b8] font-bold uppercase">Navigate</span>
                  </div>
                  {room?.status === 'waiting' && (
                    <button 
                      onClick={startGame}
                      className="flex items-center gap-2 text-green-400 hover:text-green-300 transition-all"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span className="text-[10px] font-bold uppercase tracking-widest">Execute Start</span>
                    </button>
                  )}
                </div>
              </div>
            </main>

            {/* Right Sidebar */}
            <aside className="bg-[#0a0a0a] p-8 flex flex-col gap-8 border-l border-[#334155] h-full">
              <div>
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#94a3b8] font-bold mb-6 block">Leaderboard</span>
                <div className="space-y-4">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex justify-between items-center group">
                      <div className="flex items-center gap-4">
                        <span className={`text-[10px] font-bold w-4 ${i === 0 ? 'text-blue-400' : 'text-[#334155]'}`}>{i + 1}</span>
                        <span className="text-sm font-medium group-hover:text-white transition-colors">{i === 0 ? 'Viper99' : '---'}</span>
                      </div>
                      <span className="font-mono text-xs text-[#94a3b8]">{i === 0 ? '45k' : '--'}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-8">
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#94a3b8] font-bold mb-4 block">Activity Feed</span>
                <div className="text-[11px] space-y-3 font-medium">
                  <div className="text-[#94a3b8] flex items-start gap-2">
                    <span className="mt-1 text-blue-500">•</span>
                    <span><span className="text-white">Cyber_Snake</span> joined the lobby</span>
                  </div>
                  <div className="text-[#94a3b8] flex items-start gap-2">
                    <span className="mt-1 text-blue-500">•</span>
                    <span><span className="text-white">Viper99</span> reached <span className="text-yellow-500">GODLIKE</span></span>
                  </div>
                  <div className="text-[#94a3b8] flex items-start gap-2">
                    <span className="mt-1 text-blue-500">•</span>
                    <span><span className="text-white">User_404</span> was consumed</span>
                  </div>
                </div>
              </div>

              <div className="mt-auto p-5 bg-blue-950/20 border border-blue-500/30 rounded-xl">
                 <div className="text-[10px] uppercase font-black text-blue-400 mb-1 tracking-widest">Season 01</div>
                 <div className="text-xs font-medium">TERMINATES IN 48H</div>
              </div>
            </aside>

            {/* Settings Overlay (Refined) */}
            <AnimatePresence>
              {showSettings && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="fixed top-8 right-8 w-72 p-8 bg-[#0a0a0a] border border-[#334155] rounded-2xl shadow-[0_30px_60px_rgba(0,0,0,0.8)] z-50"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="text-[10px] font-bold text-[#94a3b8] uppercase tracking-widest mb-6 block">Engine Config</span>
                  <div className="flex flex-col gap-3">
                    <button 
                      onClick={() => setGraphicsMode('retro')}
                      className={`flex items-center justify-between p-4 rounded-xl border transition-all ${
                        graphicsMode === 'retro' ? 'border-green-500 bg-green-500/5' : 'border-[#334155] hover:border-white/20'
                      }`}
                    >
                      <span className="flex items-center gap-3 text-xs font-bold tracking-tight"><Tv className="w-4 h-4" /> RETRO ENGINE</span>
                      {graphicsMode === 'retro' && <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_#22c55e]" />}
                    </button>
                    <button 
                      onClick={() => setGraphicsMode('modern')}
                      className={`flex items-center justify-between p-4 rounded-xl border transition-all ${
                        graphicsMode === 'modern' ? 'border-blue-500 bg-blue-500/5' : 'border-[#334155] hover:border-white/20'
                      }`}
                    >
                      <span className="flex items-center gap-3 text-xs font-bold tracking-tight"><Monitor className="w-4 h-4" /> MODERN ENGINE</span>
                      {graphicsMode === 'modern' && <div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_#3b82f6]" />}
                    </button>
                  </div>
                  <button 
                    onClick={() => setShowSettings(false)}
                    className="w-full mt-8 py-2 text-[10px] font-bold text-[#94a3b8] hover:text-white uppercase tracking-widest transition-all"
                  >
                    Close UI
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

}
