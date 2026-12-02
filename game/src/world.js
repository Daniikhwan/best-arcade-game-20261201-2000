// VOID RUSH — the arena's entities: the player ship, enemy types, bullets,
// pickups and particles, plus spawning and collision. No rendering here;
// render.js draws what this file simulates.
import {
  BOSS_BURST_COUNT, BOSS_BURST_INTERVAL, BULLET_DAMAGE, BULLET_RADIUS,
  BULLET_SPEED, DASH_COOLDOWN, DASH_INVULN, DASH_SPEED, DASH_TIME,
  DROP_CHANCE, ENEMY_BULLET_RADIUS, ENEMY_BULLET_SPEED, ENEMY_TYPES,
  LIFE_DROP_CHANCE, MAX_ALIVE, PICKUP_MAGNET, PICKUP_RADIUS, PLAYER_ACCEL,
  PLAYER_FIRE_INTERVAL, PLAYER_RADIUS, PLAYER_SPEED, POWERUP_DURATION,
  RESPAWN_INVULN, SPAWN_INTERVAL, STAR_COUNT, STAR_LAYERS, VIEW_H, VIEW_W,
  WAVE_BASE_COUNT, WAVE_PER_WAVE, WEAVER_SHOT_INTERVAL,
} from './config.js';
import { makeRng, pick, range } from './random.js';

export class Player {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = VIEW_W / 2;
    this.y = VIEW_H / 2;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2;
    this.radius = PLAYER_RADIUS;
    this.fireTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashX = 0;
    this.dashY = 0;
    this.invuln = 0;
    this.shield = false;
    this.spreadTimer = 0;
    this.rapidTimer = 0;
    this.thrust = 0;
  }

  get fireInterval() {
    return this.rapidTimer > 0 ? PLAYER_FIRE_INTERVAL * 0.55 : PLAYER_FIRE_INTERVAL;
  }

  get spread() {
    return this.spreadTimer > 0;
  }

  update(input, dt, game) {
    const mv = input.moveVector();
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.vx = this.dashX * DASH_SPEED;
      this.vy = this.dashY * DASH_SPEED;
    } else {
      this.vx += mv.x * PLAYER_ACCEL * dt;
      this.vy += mv.y * PLAYER_ACCEL * dt;
      const sp = Math.hypot(this.vx, this.vy);
      if (sp > PLAYER_SPEED) {
        this.vx = (this.vx / sp) * PLAYER_SPEED;
        this.vy = (this.vy / sp) * PLAYER_SPEED;
      }
      // Drag so the ship stops crisply when the keys lift.
      this.vx *= Math.pow(0.0015, dt);
      this.vy *= Math.pow(0.0015, dt);
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.x = Math.max(this.radius, Math.min(VIEW_W - this.radius, this.x));
    this.y = Math.max(this.radius, Math.min(VIEW_H - this.radius, this.y));
    this.thrust = Math.hypot(mv.x, mv.y);
    if (input.mouseX !== undefined) {
      this.angle = Math.atan2(input.mouseY - this.y, input.mouseX - this.x);
    }
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.spreadTimer > 0) this.spreadTimer -= dt;
    if (this.rapidTimer > 0) this.rapidTimer -= dt;
    // Dash on Shift or right mouse, in the direction of travel (or aim).
    const wantDash = input.hit('ShiftLeft') || input.hit('ShiftRight') || input.rightPressed;
    if (wantDash && this.dashCooldown <= 0 && this.dashTimer <= 0) {
      let dx = mv.x;
      let dy = mv.y;
      if (dx === 0 && dy === 0) {
        dx = Math.cos(this.angle);
        dy = Math.sin(this.angle);
      }
      const len = Math.hypot(dx, dy);
      this.dashX = dx / len;
      this.dashY = dy / len;
      this.dashTimer = DASH_TIME;
      this.dashCooldown = DASH_COOLDOWN;
      this.invuln = Math.max(this.invuln, DASH_INVULN);
      game.audio.dash();
      game.spawnDashGhosts();
    }
    // Fire while the mouse or Space is held.
    this.fireTimer -= dt;
    if ((input.mouseDown || input.down('Space')) && this.fireTimer <= 0) {
      this.fireTimer = this.fireInterval;
      game.firePlayerBullets();
      game.audio.shoot();
    }
  }
}

let enemyId = 0;

export class Enemy {
  constructor(type, x, y, rng) {
    const def = ENEMY_TYPES[type];
    this.id = enemyId += 1;
    this.type = type;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.speed = def.speed * range(rng, 0.9, 1.12);
    this.radius = def.radius;
    this.score = def.score;
    this.color = def.color;
    this.angle = 0;
    this.wobble = rng() * Math.PI * 2;
    this.shootTimer = range(rng, 1, WEAVER_SHOT_INTERVAL);
    this.burstTimer = BOSS_BURST_INTERVAL;
    this.spawnTimer = 3;
    this.flash = 0;
    this.dead = false;
  }

  update(dt, game) {
    const p = game.player;
    const dx = p.x - this.x;
    const dy = p.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    this.wobble += dt * 2;
    if (this.flash > 0) this.flash -= dt;
    if (this.type === 'drifter' || this.type === 'mini') {
      this.vx = (dx / d) * this.speed;
      this.vy = (dy / d) * this.speed;
      this.angle = Math.atan2(dy, dx);
    } else if (this.type === 'weaver') {
      // Keep a firing distance: close in when far, back off when near,
      // strafing sideways the whole time.
      const want = 260;
      const radial = d > want + 40 ? 1 : d < want - 40 ? -0.7 : 0;
      const side = Math.sin(this.wobble) > 0 ? 1 : -1;
      const px = -dy / d;
      const py = dx / d;
      this.vx = (dx / d) * radial * this.speed + px * side * this.speed * 0.7;
      this.vy = (dy / d) * radial * this.speed + py * side * this.speed * 0.7;
      this.angle = Math.atan2(dy, dx);
      this.shootTimer -= dt;
      if (this.shootTimer <= 0 && d < 560) {
        this.shootTimer = WEAVER_SHOT_INTERVAL * range(game.world.rng, 0.85, 1.2);
        game.fireEnemyBullet(this.x, this.y, Math.atan2(dy, dx));
        game.audio.enemyShoot();
      }
    } else if (this.type === 'splitter') {
      this.vx = (dx / d) * this.speed + Math.cos(this.wobble) * 30;
      this.vy = (dy / d) * this.speed + Math.sin(this.wobble) * 30;
      this.angle = Math.atan2(dy, dx);
    } else if (this.type === 'boss') {
      this.vx = (dx / d) * this.speed;
      this.vy = (dy / d) * this.speed;
      this.angle += dt * 0.6;
      this.burstTimer -= dt;
      if (this.burstTimer <= 0) {
        this.burstTimer = BOSS_BURST_INTERVAL;
        for (let i = 0; i < BOSS_BURST_COUNT; i += 1) {
          const a = (i / BOSS_BURST_COUNT) * Math.PI * 2 + this.angle;
          game.fireEnemyBullet(this.x, this.y, a, ENEMY_BULLET_SPEED * 0.8);
        }
        game.audio.enemyShoot();
      }
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = 5;
        game.spawnEnemy('drifter');
      }
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.x = Math.max(this.radius, Math.min(VIEW_W - this.radius, this.x));
    this.y = Math.max(this.radius, Math.min(VIEW_H - this.radius, this.y));
  }

  takeDamage(amount) {
    this.hp -= amount;
    this.flash = 0.09;
    if (this.hp <= 0) this.dead = true;
  }
}

export class World {
  constructor(seed) {
    this.rng = null;
    this.seed = seed;
    this.enemies = [];
    this.bullets = [];
    this.enemyBullets = [];
    this.particles = [];
    this.pickups = [];
    this.texts = [];
    this.ghosts = [];
    this.stars = [];
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.reset(seed);
  }

  reset(seed) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.enemies = [];
    this.bullets = [];
    this.enemyBullets = [];
    this.particles = [];
    this.pickups = [];
    this.texts = [];
    this.ghosts = [];
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.stars = [];
    for (let layer = 0; layer < STAR_LAYERS; layer += 1) {
      for (let i = 0; i < STAR_COUNT / STAR_LAYERS; i += 1) {
        this.stars.push({
          x: this.rng() * VIEW_W,
          y: this.rng() * VIEW_H,
          layer,
          size: 0.6 + layer * 0.7 + this.rng() * 0.8,
          tw: this.rng() * Math.PI * 2,
        });
      }
    }
  }

  edgePoint() {
    const side = Math.floor(this.rng() * 4);
    const m = 30;
    if (side === 0) return { x: range(this.rng, m, VIEW_W - m), y: m };
    if (side === 1) return { x: range(this.rng, m, VIEW_W - m), y: VIEW_H - m };
    if (side === 2) return { x: m, y: range(this.rng, m, VIEW_H - m) };
    return { x: VIEW_W - m, y: range(this.rng, m, VIEW_H - m) };
  }

  /** Build the spawn list for a wave: mix shifts as waves climb. */
  planWave(wave) {
    const count = WAVE_BASE_COUNT + WAVE_PER_WAVE * wave;
    const list = [];
    for (let i = 0; i < count; i += 1) {
      const r = this.rng();
      if (wave >= 5 && i === 0) {
        list.push('boss');
        continue;
      }
      if (wave >= 3 && r < 0.22) list.push('splitter');
      else if (wave >= 2 && r < 0.48) list.push('weaver');
      else list.push('drifter');
    }
    this.spawnQueue = list;
    this.spawnTimer = 0.8;
  }

  spawnEnemy(type) {
    const pos = this.edgePoint();
    const e = new Enemy(type, pos.x, pos.y, this.rng);
    this.enemies.push(e);
    return e;
  }

  updateSpawns(dt) {
    if (this.spawnQueue.length === 0) return;
    if (this.enemies.length >= MAX_ALIVE) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = SPAWN_INTERVAL;
      const type = this.spawnQueue.shift();
      this.spawnEnemy(type);
    }
  }

  burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const s = speed * (0.3 + this.rng() * 0.7);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.4 + this.rng() * 0.5,
        maxLife: 0.9,
        size: 1.5 + this.rng() * 2.5,
        color,
      });
    }
  }

  addText(x, y, text, color, big) {
    this.texts.push({ x, y, text, color, life: 1.1, maxLife: 1.1, big: !!big });
  }

  dropPickup(x, y) {
    const r = this.rng();
    let kind;
    if (r < LIFE_DROP_CHANCE) kind = 'life';
    else if (r < 0.4) kind = 'spread';
    else if (r < 0.7) kind = 'rapid';
    else kind = 'shield';
    this.pickups.push({
      x, y, kind,
      vx: range(this.rng, -30, 30),
      vy: range(this.rng, -30, 30),
      life: 12,
      bob: this.rng() * Math.PI * 2,
    });
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.05, dt);
      p.vy *= Math.pow(0.05, dt);
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const t of this.texts) {
      t.y -= 34 * dt;
      t.life -= dt;
    }
    this.texts = this.texts.filter((t) => t.life > 0);
    for (const g of this.ghosts) g.life -= dt;
    this.ghosts = this.ghosts.filter((g) => g.life > 0);
  }

  updatePickups(dt, player) {
    for (const pk of this.pickups) {
      pk.bob += dt * 3;
      const dx = player.x - pk.x;
      const dy = player.y - pk.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < PICKUP_MAGNET) {
        pk.vx += (dx / d) * 900 * dt;
        pk.vy += (dy / d) * 900 * dt;
      } else {
        pk.vx *= Math.pow(0.1, dt);
        pk.vy *= Math.pow(0.1, dt);
      }
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      pk.life -= dt;
    }
    this.pickups = this.pickups.filter((pk) => pk.life > 0);
  }
}

export { BULLET_DAMAGE, BULLET_RADIUS, BULLET_SPEED };
