

import React, { useRef, useEffect, useCallback } from 'react';
import { CarEntity, GameStatus, Particle, GameStats, CommentaryType, Difficulty, PowerUp, Projectile, Obstacle, Vector2, SkinType, RemotePlayer } from '../types';
import { 
  CANVAS_WIDTH, CANVAS_HEIGHT, COLORS, PLAYER_RADIUS, 
  PLAYER_SPEED, MAX_SPEED, FRICTION, ELASTICITY, DAMAGE_THRESHOLD, 
  DAMAGE_MULTIPLIER, INITIAL_HEALTH, POWERUP_DURATION_MS, POWERUP_RADIUS,
  PROJECTILE_RADIUS, PROJECTILE_SPEED, OBSTACLE_RADIUS, FREEZE_DURATION_FRAMES, SHIELD_DURATION_FRAMES,
  LEVEL_DURATION_SEC, STUCK_FRAMES_TRIGGER, STUCK_THRESHOLD_DIST
} from '../constants';
import { playSound } from '../services/audioService';
import { broadcastPlayerUpdate, joinGameRoom, leaveGameRoom } from '../services/supabaseClient';

interface GameCanvasProps {
  status: GameStatus;
  difficulty: Difficulty;
  level: number;
  playerSkin: SkinType;
  onGameOver: (finalStats: GameStats) => void;
  onLevelComplete: (stats: GameStats) => void;
  onStatsUpdate: (stats: GameStats) => void;
  onGameEvent: (type: CommentaryType) => void;
  isMultiplayer?: boolean;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({ 
  status, difficulty, level, playerSkin, onGameOver, onLevelComplete, onStatsUpdate, onGameEvent, isMultiplayer
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  
  // Game State Refs
  const playerRef = useRef<CarEntity | null>(null);
  const enemiesRef = useRef<CarEntity[]>([]);
  const remotePlayersRef = useRef<RemotePlayer[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  const powerUpsRef = useRef<PowerUp[]>([]);
  const obstaclesRef = useRef<Obstacle[]>([]);
  
  const keysRef = useRef<Set<string>>(new Set());
  const statsRef = useRef<GameStats>({ score: 0, eliminations: 0, timeSurvived: 0, level: 1, difficulty: 'EASY', timeLeft: LEVEL_DURATION_SEC });
  const lastTimeRef = useRef<number>(0);
  const spawnTimerRef = useRef<number>(0);
  const powerUpTimerRef = useRef<number>(0);
  const broadcastTimerRef = useRef<number>(0);

  const joystickRef = useRef<{ active: boolean, dx: number, dy: number, fire: boolean }>({ active: false, dx: 0, dy: 0, fire: false });

  // --- Level Configuration ---
  const setupLevel = useCallback(() => {
    // Reset entities
    enemiesRef.current = [];
    particlesRef.current = [];
    projectilesRef.current = [];
    powerUpsRef.current = [];
    obstaclesRef.current = [];
    remotePlayersRef.current = [];

    // Player Setup
    playerRef.current = {
      id: `player_${Math.random().toString(36).substr(2, 9)}`,
      isPlayer: true,
      position: { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 },
      velocity: { x: 0, y: 0 },
      radius: PLAYER_RADIUS,
      color: COLORS.PLAYER,
      angle: -Math.PI / 2,
      speed: 0,
      health: INITIAL_HEALTH, 
      maxHealth: INITIAL_HEALTH,
      eliminated: false,
      ammo: 0,
      ammoType: null,
      frozenTimer: 0,
      shieldTimer: 0,
      lastFire: 0,
      lastPosition: { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 },
      stuckTimer: 0
    };

    if (!isMultiplayer) {
      // Calculate difficulty variables
      let enemyCount = 10; 
      let obstacleCount = 0;
      
      if (difficulty === 'EASY') {
        enemyCount = 10;
        obstacleCount = 3 + Math.floor(level/2); 
      } else if (difficulty === 'MEDIUM') {
        enemyCount = 10 + Math.floor(level / 3); 
        obstacleCount = 5 + Math.floor(level / 2);
      } else if (difficulty === 'HARD') {
        enemyCount = 12 + Math.floor(level / 2); 
        obstacleCount = 8 + Math.floor(level / 2);
      } else if (difficulty === 'IMPOSSIBLE') {
        enemyCount = 15;
        obstacleCount = 15;
      }

      // Spawn Obstacles (Static Barriers)
      for (let i = 0; i < obstacleCount; i++) {
        let x, y, valid = false;
        let attempts = 0;
        while(!valid && attempts < 100) {
          x = Math.random() * (CANVAS_WIDTH - 200) + 100;
          y = Math.random() * (CANVAS_HEIGHT - 200) + 100;
          const d = Math.sqrt((x - CANVAS_WIDTH/2)**2 + (y - CANVAS_HEIGHT/2)**2);
          
          let overlapping = false;
          for (const o of obstaclesRef.current) {
            const dist = Math.sqrt((x - o.position.x)**2 + (y - o.position.y)**2);
            if (dist < OBSTACLE_RADIUS * 2.5) overlapping = true;
          }

          if (d > 200 && !overlapping) valid = true;
          attempts++;
        }
        if (valid) {
          obstaclesRef.current.push({ id: i, position: { x: x!, y: y! }, radius: OBSTACLE_RADIUS });
        }
      }

      // Spawn Enemies
      for (let i = 0; i < enemyCount; i++) {
        spawnEnemy(i);
      }
    } else {
      // Multiplayer Setup: Connect
      joinGameRoom('global_room', (playerData) => {
         // Update or add remote player
         if (playerData.id === playerRef.current?.id) return;
         
         const idx = remotePlayersRef.current.findIndex(p => p.id === playerData.id);
         if (idx >= 0) {
           remotePlayersRef.current[idx] = { ...remotePlayersRef.current[idx], ...playerData, lastUpdate: Date.now() };
         } else {
           remotePlayersRef.current.push({ ...playerData, lastUpdate: Date.now() });
         }
      });
    }

    statsRef.current = {
      score: 0,
      eliminations: 0,
      timeSurvived: 0,
      level: level,
      difficulty: difficulty,
      timeLeft: LEVEL_DURATION_SEC, 
      isMultiplayer: isMultiplayer
    };
    
    onGameEvent('intro');

  }, [difficulty, level, onGameEvent, isMultiplayer]);

  // Clean up multiplayer on unmount
  useEffect(() => {
    return () => {
      leaveGameRoom();
    };
  }, []);

  const spawnEnemy = (idx: number) => {
    // Spawn edges
    const edge = Math.floor(Math.random() * 4);
    let startX = 0, startY = 0;
    switch(edge) {
      case 0: startX = Math.random() * CANVAS_WIDTH; startY = -50; break;
      case 1: startX = CANVAS_WIDTH + 50; startY = Math.random() * CANVAS_HEIGHT; break;
      case 2: startX = Math.random() * CANVAS_WIDTH; startY = CANVAS_HEIGHT + 50; break;
      case 3: startX = -50; startY = Math.random() * CANVAS_HEIGHT; break;
    }

    const colors = [COLORS.ENEMY_1, COLORS.ENEMY_2, COLORS.ENEMY_3];
    enemiesRef.current.push({
      id: `enemy_${Date.now()}_${idx}`,
      isPlayer: false,
      position: { x: startX, y: startY },
      velocity: { x: 0, y: 0 },
      radius: PLAYER_RADIUS,
      color: colors[Math.floor(Math.random() * colors.length)],
      angle: Math.random() * Math.PI * 2,
      speed: 0,
      health: 50 + (level * 5),
      maxHealth: 50 + (level * 5),
      eliminated: false,
      ammo: 0,
      ammoType: null,
      frozenTimer: 0,
      shieldTimer: 0,
      lastFire: 0,
      lastPosition: { x: startX, y: startY },
      stuckTimer: 0
    });
  };

  const spawnPowerUp = (currentTime: number) => {
    const types: PowerUp['type'][] = ['AMMO', 'FREEZE', 'SHIELD', 'HEALTH'];
    const type = types[Math.floor(Math.random() * types.length)];
    
    // Random position inside arena
    const x = Math.random() * (CANVAS_WIDTH - 100) + 50;
    const y = Math.random() * (CANVAS_HEIGHT - 100) + 50;

    powerUpsRef.current.push({
      id: Math.random(),
      type,
      position: { x, y },
      spawnTime: currentTime,
      duration: POWERUP_DURATION_MS
    });
    playSound('powerup');
  };

  const createExplosion = (x: number, y: number, color: string) => {
    playSound('explosion');
    for (let i = 0; i < 15; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 5 + 2;
      particlesRef.current.push({
        id: Math.random(),
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1.0,
        color
      });
    }
  };

  const fireProjectile = () => {
    if (!playerRef.current) return;
    const p = playerRef.current;
    
    if (p.ammo > 0 && p.ammoType) {
       playSound('shoot');
       const type = p.ammoType;
       const velocity = {
         x: Math.cos(p.angle) * PROJECTILE_SPEED,
         y: Math.sin(p.angle) * PROJECTILE_SPEED
       };
       // Spawn slightly in front
       const startPos = {
         x: p.position.x + Math.cos(p.angle) * (p.radius + 10),
         y: p.position.y + Math.sin(p.angle) * (p.radius + 10)
       };

       projectilesRef.current.push({
         id: Math.random(),
         ownerId: p.id,
         position: startPos,
         velocity,
         type
       });

       p.ammo--;
       if (p.ammo <= 0) p.ammoType = null;
       
       // Update UI immediately
       window.dispatchEvent(new CustomEvent('player-ammo', { detail: { ammo: p.ammo, ammoType: p.ammoType } }));
    }
  };

  // --- Physics ---
  
  const checkCollision = (c1: {position: Vector2, radius: number}, c2: {position: Vector2, radius: number}) => {
    const dx = c2.position.x - c1.position.x;
    const dy = c2.position.y - c1.position.y;
    const dist = Math.sqrt(dx*dx + dy*dy);
    return dist < c1.radius + c2.radius;
  };

  const resolveCarCollision = (c1: CarEntity, c2: CarEntity) => {
    const dx = c2.position.x - c1.position.x;
    const dy = c2.position.y - c1.position.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < c1.radius + c2.radius) {
      playSound('hit');
      const nx = dx / distance;
      const ny = dy / distance;
      const overlap = (c1.radius + c2.radius - distance) / 2;
      
      c1.position.x -= nx * overlap;
      c1.position.y -= ny * overlap;
      c2.position.x += nx * overlap;
      c2.position.y += ny * overlap;

      const dvx = c1.velocity.x - c2.velocity.x;
      const dvy = c1.velocity.y - c2.velocity.y;
      const velAlongNormal = dvx * nx + dvy * ny;

      if (velAlongNormal > 0) return;

      let j = -(1 + ELASTICITY) * velAlongNormal;
      j /= (1/c1.radius + 1/c2.radius);

      const impulseX = j * nx;
      const impulseY = j * ny;

      c1.velocity.x += impulseX / c1.radius;
      c1.velocity.y += impulseY / c1.radius;
      c2.velocity.x -= impulseX / c2.radius;
      c2.velocity.y -= impulseY / c2.radius;

      const impactForce = Math.abs(velAlongNormal);
      if (impactForce > DAMAGE_THRESHOLD) {
        const damage = (impactForce - DAMAGE_THRESHOLD) * DAMAGE_MULTIPLIER;
        // Apply damage to anyone involved
        if (c1.shieldTimer <= 0) c1.health -= damage;
        if (c2.shieldTimer <= 0) c2.health -= damage;
        createExplosion((c1.position.x + c2.position.x)/2, (c1.position.y + c2.position.y)/2, '#ffffff');
      }
    }
  };

  const resolveObstacleCollision = (car: CarEntity, obs: Obstacle) => {
    const dx = car.position.x - obs.position.x;
    const dy = car.position.y - obs.position.y;
    const dist = Math.sqrt(dx*dx + dy*dy);

    if (dist < car.radius + obs.radius) {
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (car.radius + obs.radius - dist);
      
      car.position.x += nx * overlap;
      car.position.y += ny * overlap;

      const velAlongNormal = car.velocity.x * -nx + car.velocity.y * -ny;
      
      const dot = car.velocity.x * nx + car.velocity.y * ny;
      car.velocity.x = car.velocity.x - 2 * dot * nx;
      car.velocity.y = car.velocity.y - 2 * dot * ny;
      
      car.velocity.x *= 0.7;
      car.velocity.y *= 0.7;

      if (velAlongNormal > 4) { 
        playSound('hit');
        if (car.shieldTimer <= 0) {
          const damage = (velAlongNormal - 4) * 1.5; 
          car.health -= damage;
          if (car.isPlayer) {
            statsRef.current.score = Math.max(0, statsRef.current.score - 5); 
            onStatsUpdate({...statsRef.current});
          }
        }
      }
    }
  };

  const update = (deltaTime: number, currentTime: number) => {
    if (!playerRef.current) return;
    const player = playerRef.current;

    // --- Player Input ---
    let turn = 0;
    let drive = 0;

    if (player.frozenTimer > 0) {
      player.frozenTimer--;
    } else {
      // Keyboard
      if (keysRef.current.has('ArrowUp') || keysRef.current.has('w')) drive = 1;
      if (keysRef.current.has('ArrowDown') || keysRef.current.has('s')) drive = -1;
      if (keysRef.current.has('ArrowLeft') || keysRef.current.has('a')) turn = -1;
      if (keysRef.current.has('ArrowRight') || keysRef.current.has('d')) turn = 1;
      
      if (keysRef.current.has(' ') || keysRef.current.has('e') || keysRef.current.has('E')) {
        if (Date.now() - player.lastFire > 250) { 
           fireProjectile();
           player.lastFire = Date.now();
        }
      }

      // Touch
      if (joystickRef.current.active) {
        const { dx, dy } = joystickRef.current;
        const distance = Math.sqrt(dx*dx + dy*dy);
        if (distance > 10) {
          const targetAngle = Math.atan2(dy, dx);
          let angleDiff = targetAngle - player.angle;
          while (angleDiff <= -Math.PI) angleDiff += Math.PI * 2;
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
          if (angleDiff > 0.1) turn = 1;
          else if (angleDiff < -0.1) turn = -1;
          drive = 1;
        }
      }
      if (joystickRef.current.fire) {
        if (Date.now() - player.lastFire > 250) {
           fireProjectile();
           player.lastFire = Date.now();
        }
        joystickRef.current.fire = false;
      }
    }

    player.angle += turn * 0.08;
    const accelX = Math.cos(player.angle) * drive * PLAYER_SPEED;
    const accelY = Math.sin(player.angle) * drive * PLAYER_SPEED;
    player.velocity.x += accelX;
    player.velocity.y += accelY;
    if (player.shieldTimer > 0) player.shieldTimer--;

    // Multiplayer Sync
    if (isMultiplayer) {
      broadcastTimerRef.current += deltaTime;
      if (broadcastTimerRef.current > 50) { // Broadcast 20 times per second
         broadcastPlayerUpdate(player.id, player.position, player.angle, playerSkin, player.color);
         broadcastTimerRef.current = 0;
      }
      // Remove stale remote players (no update for 5 seconds)
      remotePlayersRef.current = remotePlayersRef.current.filter(p => Date.now() - p.lastUpdate < 5000);
    }

    // --- Enemy AI & Stuck Logic ---
    enemiesRef.current.forEach(enemy => {
      if (enemy.frozenTimer > 0) {
        enemy.frozenTimer--;
        return; 
      }

      // Stuck Detection
      const distFromLast = Math.sqrt((enemy.position.x - enemy.lastPosition.x)**2 + (enemy.position.y - enemy.lastPosition.y)**2);
      if (distFromLast < STUCK_THRESHOLD_DIST) {
        enemy.stuckTimer++;
      } else {
        enemy.stuckTimer = 0;
        enemy.lastPosition = { ...enemy.position };
      }

      // Unstuck Routine
      if (enemy.stuckTimer > STUCK_FRAMES_TRIGGER) {
        // Push towards center aggressively
        const dx = (CANVAS_WIDTH / 2) - enemy.position.x;
        const dy = (CANVAS_HEIGHT / 2) - enemy.position.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist > 10) { // Don't do this if already at center
           enemy.velocity.x = (dx / dist) * 4;
           enemy.velocity.y = (dy / dist) * 4;
           // Reset Stuck
           enemy.stuckTimer = 0;
           return; // Skip normal AI this frame
        }
      }

      // Normal AI
      let target: CarEntity | null = null;
      let minDistance = Infinity;

      if (player.health > 0) {
        const dx = player.position.x - enemy.position.x;
        const dy = player.position.y - enemy.position.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        minDistance = dist;
        target = player;
      }

      enemiesRef.current.forEach(other => {
        if (other === enemy || other.health <= 0) return;
        const dx = other.position.x - enemy.position.x;
        const dy = other.position.y - enemy.position.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < minDistance) {
          minDistance = dist;
          target = other;
        }
      });

      if (!target) return;

      const isLowHealth = enemy.health < enemy.maxHealth * 0.3;
      let moveX = target.position.x;
      let moveY = target.position.y;

      if (isLowHealth) {
        const dx = enemy.position.x - target.position.x;
        const dy = enemy.position.y - target.position.y;
        moveX = enemy.position.x + dx * 2;
        moveY = enemy.position.y + dy * 2;
      }

      obstaclesRef.current.forEach(obs => {
        const odx = enemy.position.x - obs.position.x;
        const ody = enemy.position.y - obs.position.y;
        const dist = Math.sqrt(odx*odx + ody*ody);
        if (dist < 100) {
           moveX += odx * 4; 
           moveY += ody * 4;
        }
      });

      const targetAngle = Math.atan2(moveY - enemy.position.y, moveX - enemy.position.x);
      let angleDiff = targetAngle - enemy.angle;
      while (angleDiff <= -Math.PI) angleDiff += Math.PI * 2;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      
      if (angleDiff > 0.1) enemy.angle += 0.06;
      else if (angleDiff < -0.1) enemy.angle -= 0.06;

      const enemyAccel = 0.35; 
      enemy.velocity.x += Math.cos(enemy.angle) * enemyAccel;
      enemy.velocity.y += Math.sin(enemy.angle) * enemyAccel;
    });

    // --- Physics Update ---
    const allCars = [player, ...enemiesRef.current];
    allCars.forEach(car => {
      car.velocity.x *= FRICTION;
      car.velocity.y *= FRICTION;
      const speed = Math.sqrt(car.velocity.x**2 + car.velocity.y**2);
      if (speed > MAX_SPEED) {
        const ratio = MAX_SPEED / speed;
        car.velocity.x *= ratio;
        car.velocity.y *= ratio;
      }
      car.position.x += car.velocity.x;
      car.position.y += car.velocity.y;

      // Walls
      if (car.position.x - car.radius < 0) { car.position.x = car.radius; car.velocity.x *= -1; }
      if (car.position.x + car.radius > CANVAS_WIDTH) { car.position.x = CANVAS_WIDTH - car.radius; car.velocity.x *= -1; }
      if (car.position.y - car.radius < 0) { car.position.y = car.radius; car.velocity.y *= -1; }
      if (car.position.y + car.radius > CANVAS_HEIGHT) { car.position.y = CANVAS_HEIGHT - car.radius; car.velocity.y *= -1; }

      // Obstacles
      obstaclesRef.current.forEach(obs => resolveObstacleCollision(car, obs));
    });

    // Car Collisions
    for (let i = 0; i < allCars.length; i++) {
      for (let j = i + 1; j < allCars.length; j++) {
        resolveCarCollision(allCars[i], allCars[j]);
      }
    }

    // --- Projectiles ---
    projectilesRef.current.forEach(p => {
      p.position.x += p.velocity.x;
      p.position.y += p.velocity.y;
    });
    projectilesRef.current = projectilesRef.current.filter(p => 
      p.position.x > 0 && p.position.x < CANVAS_WIDTH && p.position.y > 0 && p.position.y < CANVAS_HEIGHT
    );
    projectilesRef.current = projectilesRef.current.filter(p => {
       let hit = false;
       const targets = [player, ...enemiesRef.current].filter(c => c.id !== p.ownerId);
       
       for (const car of targets) {
         if (checkCollision({position: p.position, radius: PROJECTILE_RADIUS}, car)) {
           if (car.shieldTimer <= 0) {
             car.health -= 20;
             if (p.type === 'FREEZE') {
               car.frozenTimer = FREEZE_DURATION_FRAMES;
               playSound('freeze');
             } else {
               playSound('hit');
             }
           }
           hit = true;
           createExplosion(p.position.x, p.position.y, p.type === 'FREEZE' ? '#06b6d4' : '#f97316');
           
           if (p.ownerId === 'player') {
             statsRef.current.score += 10; 
             onStatsUpdate({...statsRef.current});
           }
         }
       }
       return !hit;
    });

    // --- PowerUps ---
    powerUpTimerRef.current += deltaTime;
    if (powerUpTimerRef.current > 8000) { 
      if (powerUpsRef.current.length < 3) spawnPowerUp(currentTime);
      powerUpTimerRef.current = 0;
    }
    powerUpsRef.current = powerUpsRef.current.filter(p => currentTime - p.spawnTime < p.duration);
    powerUpsRef.current = powerUpsRef.current.filter(p => {
      if (checkCollision({position: p.position, radius: POWERUP_RADIUS}, player)) {
        playSound('powerup');
        onGameEvent('powerup');
        if (p.type === 'AMMO') { player.ammo = 5; player.ammoType = 'NORMAL'; }
        if (p.type === 'FREEZE') { player.ammo = 3; player.ammoType = 'FREEZE'; }
        if (p.type === 'SHIELD') { player.shieldTimer = SHIELD_DURATION_FRAMES; }
        if (p.type === 'HEALTH') { player.health = Math.min(player.maxHealth, player.health + 30); }
        window.dispatchEvent(new CustomEvent('player-ammo', { detail: { ammo: player.ammo, ammoType: player.ammoType } }));
        return false;
      }
      return true;
    });

    // --- Game Logic ---
    if (player.health <= 0) {
      onGameOver(statsRef.current);
    }

    const prevEnemyCount = enemiesRef.current.length;
    enemiesRef.current = enemiesRef.current.filter(e => {
      if (e.health <= 0) {
        createExplosion(e.position.x, e.position.y, e.color);
        statsRef.current.score += 100;
        statsRef.current.eliminations += 1;
        onStatsUpdate({...statsRef.current});
        return false; 
      }
      return true;
    });

    if (enemiesRef.current.length < prevEnemyCount) onGameEvent('elimination');

    statsRef.current.timeSurvived += deltaTime / 1000;
    statsRef.current.timeLeft = Math.max(0, statsRef.current.timeLeft - (deltaTime / 1000));
    onStatsUpdate({...statsRef.current});

    if (enemiesRef.current.length === 0 && !isMultiplayer) {
      onLevelComplete(statsRef.current);
    }
    if (statsRef.current.timeLeft <= 0) {
        if (player.health > 0) {
            onLevelComplete(statsRef.current);
        } else {
            onGameOver(statsRef.current);
        }
    }

    particlesRef.current.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.05;
    });
    particlesRef.current = particlesRef.current.filter(p => p.life > 0);
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = COLORS.FLOOR;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for(let x=0; x<=CANVAS_WIDTH; x+=100) { ctx.moveTo(x, 0); ctx.lineTo(x, CANVAS_HEIGHT); }
    for(let y=0; y<=CANVAS_HEIGHT; y+=100) { ctx.moveTo(0, y); ctx.lineTo(CANVAS_WIDTH, y); }
    ctx.stroke();

    // Obstacles
    obstaclesRef.current.forEach(obs => {
      ctx.fillStyle = COLORS.OBSTACLE;
      ctx.beginPath();
      ctx.arc(obs.position.x, obs.position.y, obs.radius, 0, Math.PI*2);
      ctx.fill();
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#4b5563';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(obs.position.x - 10, obs.position.y - 10);
      ctx.lineTo(obs.position.x + 10, obs.position.y + 10);
      ctx.moveTo(obs.position.x + 10, obs.position.y - 10);
      ctx.lineTo(obs.position.x - 10, obs.position.y + 10);
      ctx.stroke();
    });

    // PowerUps
    powerUpsRef.current.forEach(p => {
       const timeLeft = (p.duration - (performance.now() - p.spawnTime)) / p.duration;
       const scale = 1 + Math.sin(performance.now() / 200) * 0.1;
       
       let color = COLORS.POWERUP_AMMO;
       if (p.type === 'FREEZE') color = COLORS.POWERUP_FREEZE;
       if (p.type === 'SHIELD') color = COLORS.POWERUP_SHIELD;
       if (p.type === 'HEALTH') color = COLORS.POWERUP_HEALTH;

       ctx.save();
       ctx.translate(p.position.x, p.position.y);
       ctx.scale(scale * timeLeft, scale * timeLeft); 
       ctx.fillStyle = color;
       ctx.shadowColor = color;
       ctx.shadowBlur = 20;
       ctx.beginPath();
       ctx.arc(0, 0, POWERUP_RADIUS, 0, Math.PI*2);
       ctx.fill();
       ctx.fillStyle = 'white';
       ctx.font = '12px Arial';
       ctx.textAlign = 'center';
       ctx.textBaseline = 'middle';
       let label = '?';
       if (p.type === 'AMMO') label = '🔫';
       if (p.type === 'FREEZE') label = '❄️';
       if (p.type === 'SHIELD') label = '🛡️';
       if (p.type === 'HEALTH') label = '❤️';
       ctx.fillText(label, 0, 0);
       ctx.restore();
    });

    // Projectiles
    projectilesRef.current.forEach(p => {
      ctx.fillStyle = p.type === 'FREEZE' ? '#06b6d4' : '#f97316';
      ctx.beginPath();
      ctx.arc(p.position.x, p.position.y, PROJECTILE_RADIUS, 0, Math.PI*2);
      ctx.fill();
    });

    // Helper to draw a single car/player
    const drawCarShape = (x: number, y: number, angle: number, radius: number, color: string, skin: SkinType, isFrozen: boolean, isShielded: boolean) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      if (isFrozen) {
        ctx.strokeStyle = '#06b6d4';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 5, 0, Math.PI*2);
        ctx.stroke();
      }

      if (isShielded) {
        ctx.strokeStyle = '#8b5cf6';
        ctx.lineWidth = 4;
        ctx.globalAlpha = 0.5 + Math.sin(performance.now()/100)*0.5;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 8, 0, Math.PI*2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 15;

      if (skin === 'SPORT') {
         ctx.beginPath();
         ctx.moveTo(radius + 5, 0);
         ctx.lineTo(-radius, -radius + 5);
         ctx.lineTo(-radius + 5, 0);
         ctx.lineTo(-radius, radius - 5);
         ctx.closePath();
         ctx.fill();
         ctx.strokeStyle = '#111';
         ctx.lineWidth = 3;
         ctx.stroke();
         ctx.fillStyle = 'rgba(0,0,0,0.5)';
         ctx.beginPath();
         ctx.moveTo(10, 0);
         ctx.lineTo(-10, -8);
         ctx.lineTo(-10, 8);
         ctx.fill();

      } else if (skin === 'TANK') {
         ctx.fillRect(-radius, -radius, radius*2, radius*2);
         ctx.strokeStyle = '#111';
         ctx.lineWidth = 3;
         ctx.strokeRect(-radius, -radius, radius*2, radius*2);
         ctx.fillStyle = '#333';
         ctx.beginPath();
         ctx.arc(0, 0, radius * 0.6, 0, Math.PI*2);
         ctx.fill();
         ctx.fillRect(0, -4, radius + 5, 8);

      } else if (skin === 'FUTURE') {
         ctx.beginPath();
         ctx.arc(0, 0, radius, 0, Math.PI * 2);
         ctx.fill();
         ctx.strokeStyle = 'rgba(255,255,255,0.8)';
         ctx.lineWidth = 3;
         ctx.beginPath();
         ctx.arc(0, 0, radius * 0.7, 0, Math.PI * 2);
         ctx.stroke();
         ctx.strokeStyle = color;
         ctx.lineWidth = 2;
         ctx.beginPath();
         ctx.arc(0, 0, radius + 2, 0, Math.PI * 2);
         ctx.stroke();

      } else {
         // Classic
         ctx.beginPath();
         ctx.arc(0, 0, radius, 0, Math.PI * 2);
         ctx.fill();
         ctx.fillStyle = 'rgba(255,255,255,0.6)';
         ctx.beginPath();
         ctx.arc(10, 0, radius * 0.4, -Math.PI/2, Math.PI/2);
         ctx.fill();
         ctx.strokeStyle = '#111';
         ctx.lineWidth = 4;
         ctx.beginPath();
         ctx.arc(0, 0, radius + 2, 0, Math.PI * 2);
         ctx.stroke();
      }

      ctx.restore();
    }

    const drawEntity = (car: CarEntity) => {
      const activeSkin = car.isPlayer ? playerSkin : 'CLASSIC';
      drawCarShape(car.position.x, car.position.y, car.angle, car.radius, car.color, activeSkin, car.frozenTimer > 0, car.shieldTimer > 0);

      // Health Bar
      const hpPercent = Math.max(0, car.health / car.maxHealth);
      const barWidth = 50;
      const barHeight = 6;
      const barX = car.position.x - barWidth / 2;
      const barY = car.position.y - 45;

      ctx.fillStyle = '#1f2937'; 
      ctx.fillRect(barX, barY, barWidth, barHeight);
      
      const r = 255 * (1 - hpPercent);
      const g = 255 * hpPercent;
      ctx.fillStyle = `rgb(${r}, ${g}, 0)`;
      ctx.fillRect(barX, barY, barWidth * hpPercent, barHeight);
      
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      ctx.strokeRect(barX, barY, barWidth, barHeight);
    };

    if (playerRef.current) drawEntity(playerRef.current);
    enemiesRef.current.forEach(drawEntity);

    // Draw Remote Players (Multiplayer)
    remotePlayersRef.current.forEach(p => {
       // Interpolate or just draw direct for simplicity in this version
       drawCarShape(p.position.x, p.position.y, p.angle, PLAYER_RADIUS, COLORS.REMOTE_PLAYER, p.skin, false, false);
       
       // Draw Name/ID
       ctx.fillStyle = 'white';
       ctx.font = '10px Arial';
       ctx.textAlign = 'center';
       ctx.fillText("Player", p.position.x, p.position.y - 35);
    });

    particlesRef.current.forEach(p => {
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
  };

  const gameLoop = (time: number) => {
    if (status !== GameStatus.PLAYING) return;
    const deltaTime = time - lastTimeRef.current;
    lastTimeRef.current = time;
    update(deltaTime, time);
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) draw(ctx);
    }
    requestRef.current = requestAnimationFrame(gameLoop);
  };

  useEffect(() => {
    if (status === GameStatus.PLAYING) {
      if (!lastTimeRef.current) lastTimeRef.current = performance.now();
      lastTimeRef.current = performance.now();
      requestRef.current = requestAnimationFrame(gameLoop);
    } else {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [status]); 

  // Initial Setup
  useEffect(() => {
     setupLevel();
  }, [setupLevel]); 

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => keysRef.current.add(e.key);
    const handleKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.key);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const handleTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    joystickRef.current.active = true;
    joystickRef.current.dx = 0;
    joystickRef.current.dy = 0;
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    e.preventDefault();
    if (!joystickRef.current.active) return;
    const touch = e.touches[0];
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    joystickRef.current.dx = touch.clientX - rect.left - centerX;
    joystickRef.current.dy = touch.clientY - rect.top - centerY;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
     joystickRef.current.active = false;
  };
  
  useEffect(() => {
    const handleFire = () => { joystickRef.current.fire = true; };
    window.addEventListener('trigger-fire', handleFire);
    return () => window.removeEventListener('trigger-fire', handleFire);
  }, []);

  return (
    <div className="relative w-full h-full bg-gray-900 overflow-hidden flex items-center justify-center">
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="w-full h-full object-contain"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      />
    </div>
  );
};