

export const CANVAS_WIDTH = 1200; // Virtual width for logic scaling
export const CANVAS_HEIGHT = 800; // Virtual height

export const FPS = 60;
export const PLAYER_RADIUS = 25;
export const ENEMY_RADIUS = 25;
export const OBSTACLE_RADIUS = 40;
export const PROJECTILE_RADIUS = 6;
export const POWERUP_RADIUS = 15;

export const PLAYER_SPEED = 0.5;
export const MAX_SPEED = 8;
export const FRICTION = 0.96;
export const ELASTICITY = 0.8; // Bounciness

export const COLORS = {
  PLAYER: '#3b82f6', // Blue-500
  ENEMY_1: '#ef4444', // Red-500
  ENEMY_2: '#eab308', // Yellow-500
  ENEMY_3: '#22c55e', // Green-500
  WALL: '#4b5563',   // Gray-600
  FLOOR: '#111827',  // Gray-900
  OBSTACLE: '#d1d5db', // Gray-300 (Lighter for visibility)
  OBSTACLE_BORDER: '#ef4444', // Red border for danger
  POWERUP_AMMO: '#f97316', // Orange
  POWERUP_FREEZE: '#06b6d4', // Cyan
  POWERUP_SHIELD: '#8b5cf6', // Violet
  POWERUP_HEALTH: '#10b981', // Emerald
  REMOTE_PLAYER: '#a855f7', // Purple-500 for online players
};

export const INITIAL_HEALTH = 100;
export const DAMAGE_THRESHOLD = 3; // Minimum relative velocity to cause damage
export const DAMAGE_MULTIPLIER = 2; // Damage scaling factor

export const GEMINI_MODEL = 'gemini-2.5-flash';

// New Mechanics Constants
export const POWERUP_DURATION_MS = 5000; // 5 seconds on ground
export const PROJECTILE_SPEED = 12;
export const FREEZE_DURATION_FRAMES = 120; // 2 seconds at 60fps
export const SHIELD_DURATION_FRAMES = 300; // 5 seconds

// Level Configs
export const MAX_LEVELS = 10;
export const LEVEL_DURATION_SEC = 120; // 2 Minutes

// Stuck Detection
export const STUCK_THRESHOLD_DIST = 5; // Pixels
export const STUCK_FRAMES_TRIGGER = 120; // 2 seconds

// Supabase Configuration (Placeholders)
export const SUPABASE_URL_DEFAULT = '';
export const SUPABASE_KEY_DEFAULT = '';