

export enum GameStatus {
  MODE_SELECT = 'MODE_SELECT', // New start screen
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  LEVEL_COMPLETE = 'LEVEL_COMPLETE',
  GAME_OVER = 'GAME_OVER',
  VICTORY = 'VICTORY'
}

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD' | 'IMPOSSIBLE';
export type SkinType = 'CLASSIC' | 'SPORT' | 'TANK' | 'FUTURE';

export interface Vector2 {
  x: number;
  y: number;
}

export interface Settings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  playerSkin: SkinType; // New setting
}

export interface CarEntity {
  id: string;
  isPlayer: boolean;
  position: Vector2;
  velocity: Vector2;
  radius: number;
  color: string;
  angle: number; // in radians
  speed: number;
  health: number;
  maxHealth: number;
  eliminated: boolean;
  // New Abilities
  ammo: number;
  ammoType: 'NORMAL' | 'FREEZE' | null;
  frozenTimer: number; 
  shieldTimer: number; 
  lastFire: number;
  // AI Stuck Detection
  lastPosition: Vector2; // To track movement
  stuckTimer: number;    // Frames spent in same spot
}

export interface RemotePlayer {
  id: string;
  position: Vector2;
  angle: number;
  color: string;
  skin: SkinType;
  lastUpdate: number;
}

export interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export interface Projectile {
  id: number;
  ownerId: string;
  position: Vector2;
  velocity: Vector2;
  type: 'NORMAL' | 'FREEZE';
}

export interface PowerUp {
  id: number;
  type: 'AMMO' | 'FREEZE' | 'SHIELD' | 'HEALTH';
  position: Vector2;
  spawnTime: number;
  duration: number; 
}

export interface Obstacle {
  id: number;
  position: Vector2;
  radius: number;
}

export interface GameStats {
  score: number;
  eliminations: number;
  timeSurvived: number;
  level: number;
  difficulty: Difficulty;
  timeLeft: number;
  isMultiplayer?: boolean;
}

export type CommentaryType = 'intro' | 'hit' | 'elimination' | 'game_over' | 'idle' | 'powerup' | 'levelup' | 'victory';

export interface CommentaryRequest {
  type: CommentaryType;
  stats: GameStats;
  context?: string;
}