export interface Point {
  x: number;
  y: number;
}

export interface Player {
  id: string;
  name: string;
  snake: Point[];
  direction: Point;
  color: string;
  score: number;
}

export interface GameRoom {
  players: Record<string, Player>;
  food: Point | null;
  status: 'waiting' | 'playing' | 'gameover';
}

export type GraphicsMode = 'retro' | 'modern';
