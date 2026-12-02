// VOID RUSH — the game itself: phases (title / play / paused / over),
// waves, scoring with combo multiplier, lives, pickups and collisions.
import { AudioSys } from './audio.js';
import {
  BULLET_DAMAGE, BULLET_RADIUS, BULLET_SPEED, COMBO_MAX_MULT,
  COMBO_PER_MULT, COMBO_WINDOW, DASH_KILL_BONUS, DROP_CHANCE,
  ENEMY_BULLET_RADIUS, ENEMY_BULLET_SPEED, HIT_CLEAR_RADIUS, PICKUP_RADIUS,
  POWERUP_DURATION, RESPAWN_INVULN, SCORE_PER_WAVE, SHAKE_DECAY,
  START_LIVES, STEP, VIEW_H, VIEW_W, WAVE_CLEAR_BONUS,
} from './config.js';
import { Enemy, Player, World } from './world.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_PAUSED = 'paused';
export const PHASE_OVER = 'over';

const BEST_KEY = 'void-rush-best';

export class Game {
  constructor(seed) {
    this.seed = seed;
    this.audio = new AudioSys();
    this.world = new World(seed);
    this.player = new Player();
    this.phase = PHASE_TITLE;
    this.time = 0;
    this.score = 0;
    this.best = 0;
    try {
      this.best = Number(localStorage.getItem(BEST_KEY) || 0) || 0;
    } catch {
      this.best = 0;
    }
    this.lives = START_LIVES;
    this.wave = 0;
    this.kills = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.shake = 0;
    this.banner = '';
    this.bannerTimer = 0;
    this.waveActive = false;
    this.demoTimer = 0;
    this.newBest = false;
    // Attract mode: a few enemies drift behind the title screen.
    this.world.spawnEnemy('drifter');
    this.world.spawnEnemy('weaver');
    this.world.spawnEnemy('splitter');
  }

  get multiplier() {
    return Math.min(COMBO_MAX_MULT, 1 + Math.floor(this.combo / COMBO_PER_MULT));
  }

  get state() {
    return {
      phase: this.phase,
      score: this.score,
      best: this.best,
      lives: this.lives,
      wave: this.wave,
      kills: this.kills,
      combo: this.combo,
      mult: this.multiplier,
      enemies: this.world.enemies.filter((e) => !e.dead).length,
      queue: this.world.spawnQueue.length,
      bullets: this.world.bullets.length,
      pickups: this.world.pickups.length,
      time: Math.round(this.time),
    };
  }

  start() {
    this.world.reset(this.seed);
    this.player.reset();
    this.phase = PHASE_PLAY;
    this.time = 0;
    this.score = 0;
    this.lives = START_LIVES;
    this.wave = 0;
    this.kills = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.shake = 0;
    this.banner = '';
    this.bannerTimer = 0;
    this.waveActive = false;
    this.newBest = false;
    this.nextWave();
    this.audio.ensure();
  }

  nextWave() {
    this.wave += 1;
    this.score += SCORE_PER_WAVE;
    this.world.planWave(this.wave);
    this.waveActive = true;
    this.banner = this.wave % 5 === 0 ? `WAVE ${this.wave} — VOID MAW APPROACHES` : `WAVE ${this.wave}`;
    this.bannerTimer = 2.2;
    if (this.wave % 5 === 0) this.audio.bossWarn();
  }

  addScore(base, x, y) {
    const gained = base * this.multiplier;
    this.score += gained;
    this.world.addText(x, y, `+${gained}`, '#ffe95e', this.multiplier >= 4);
    return gained;
  }

  firePlayerBullets() {
    const p = this.player;
    const angles = p.spread ? [-0.16, 0, 0.16] : [0];
    for (const off of angles) {
      const a = p.angle + off;
      this.world.bullets.push({
        x: p.x + Math.cos(a) * (p.radius + 6),
        y: p.y + Math.sin(a) * (p.radius + 6),
        vx: Math.cos(a) * BULLET_SPEED,
        vy: Math.sin(a) * BULLET_SPEED,
        radius: BULLET_RADIUS,
        damage: BULLET_DAMAGE,
        life: 1.2,
      });
    }
  }

  fireEnemyBullet(x, y, angle, speed) {
    this.world.enemyBullets.push({
      x, y,
      vx: Math.cos(angle) * (speed || ENEMY_BULLET_SPEED),
      vy: Math.sin(angle) * (speed || ENEMY_BULLET_SPEED),
      radius: ENEMY_BULLET_RADIUS,
      life: 6,
    });
  }

  spawnDashGhosts() {
    const p = this.player;
    this.world.ghosts.push({ x: p.x, y: p.y, angle: p.angle, life: 0.25, maxLife: 0.25 });
  }

  damagePlayer() {
    const p = this.player;
    if (p.invuln > 0 || this.phase !== PHASE_PLAY) return;
    if (p.shield) {
      p.shield = false;
      p.invuln = 1.2;
      this.world.burst(p.x, p.y, '#37e6ff', 26, 260);
      this.world.addText(p.x, p.y - 30, 'SHIELD DOWN', '#37e6ff', true);
      this.audio.hit();
      this.shake = Math.max(this.shake, 8);
      return;
    }
    this.lives -= 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.world.burst(p.x, p.y, '#ff4f6d', 40, 380);
    this.world.enemyBullets.length = 0;
    this.audio.hit();
    this.shake = 14;
    if (this.lives <= 0) {
      this.gameOver();
      return;
    }
    p.x = VIEW_W / 2;
    p.y = VIEW_H / 2;
    p.vx = 0;
    p.vy = 0;
    p.invuln = RESPAWN_INVULN;
    this.world.addText(p.x, p.y - 40, 'SHIP LOST', '#ff4f6d', true);
  }

  gameOver() {
    this.phase = PHASE_OVER;
    this.newBest = this.score > this.best;
    if (this.newBest) {
      this.best = this.score;
      try {
        localStorage.setItem(BEST_KEY, String(this.best));
      } catch {
        // Storage may be unavailable; the score still shows on screen.
      }
    }
    this.audio.gameOver();
  }

  killEnemy(e) {
    e.dead = true;
    this.kills += 1;
    this.combo += 1;
    this.comboTimer = COMBO_WINDOW;
    this.addScore(e.score, e.x, e.y);
    this.world.burst(e.x, e.y, e.color, e.type === 'boss' ? 70 : 22, e.type === 'boss' ? 420 : 300);
    this.audio.explosion(e.type === 'boss' || e.type === 'splitter');
    this.shake = Math.max(this.shake, e.type === 'boss' ? 18 : 5);
    if (e.type === 'splitter') {
      for (let i = 0; i < 2; i += 1) {
        const mini = new Enemy('mini', e.x + (i === 0 ? -14 : 14), e.y, this.world.rng);
        this.world.enemies.push(mini);
      }
    }
    if (e.type !== 'mini' && this.world.rng() < DROP_CHANCE) {
      this.world.dropPickup(e.x, e.y);
    }
  }

  applyPickup(pk) {
    const p = this.player;
    if (pk.kind === 'spread') {
      p.spreadTimer = POWERUP_DURATION;
      this.world.addText(p.x, p.y - 20, 'SPREAD SHOT!', '#ffe95e', true);
    } else if (pk.kind === 'rapid') {
      p.rapidTimer = POWERUP_DURATION;
      this.world.addText(p.x, p.y - 20, 'RAPID FIRE!', '#37e6ff', true);
    } else if (pk.kind === 'shield') {
      p.shield = true;
      this.world.addText(p.x, p.y - 20, 'SHIELD UP!', '#37e6ff', true);
    } else if (pk.kind === 'life') {
      this.lives += 1;
      this.world.addText(p.x, p.y - 20, '+1 SHIP!', '#7dff8a', true);
    }
    this.audio.powerup();
  }

  step(input, dt) {
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - SHAKE_DECAY * dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.phase === PHASE_TITLE) {
      // Attract mode: enemies drift, no player, no deaths.
      this.demoTimer += dt;
      if (this.demoTimer > 6 && this.world.enemies.length < 5) {
        this.demoTimer = 0;
        const types = ['drifter', 'weaver', 'splitter'];
        this.world.spawnEnemy(types[Math.floor(this.world.rng() * types.length)]);
      }
      for (const e of this.world.enemies) {
        e.wobble += dt * 2;
        e.x += Math.cos(e.wobble) * 40 * dt;
        e.y += Math.sin(e.wobble * 0.7) * 40 * dt;
      }
      this.world.updateParticles(dt);
      return;
    }
    if (this.phase !== PHASE_PLAY) {
      this.world.updateParticles(dt);
      return;
    }

    this.player.update(input, dt, this);
    this.world.updateSpawns(dt);
    for (const e of this.world.enemies) e.update(dt, this);

    // Player bullets vs enemies.
    for (const b of this.world.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      for (const e of this.world.enemies) {
        if (e.dead) continue;
        const dx = e.x - b.x;
        const dy = e.y - b.y;
        if (dx * dx + dy * dy < (e.radius + b.radius) * (e.radius + b.radius)) {
          e.takeDamage(b.damage);
          b.life = 0;
          this.world.burst(b.x, b.y, '#ffffff', 4, 160);
          if (e.dead) this.killEnemy(e);
          break;
        }
      }
    }
    this.world.bullets = this.world.bullets.filter(
      (b) => b.life > 0 && b.x > -20 && b.x < VIEW_W + 20 && b.y > -20 && b.y < VIEW_H + 20,
    );
    this.world.enemies = this.world.enemies.filter((e) => !e.dead);

    // Dash kills: ramming through an enemy while dashing destroys it.
    if (this.player.dashTimer > 0) {
      for (const e of this.world.enemies) {
        if (e.dead || e.type === 'boss') continue;
        const dx = e.x - this.player.x;
        const dy = e.y - this.player.y;
        if (dx * dx + dy * dy < (e.radius + this.player.radius + 6) ** 2) {
          this.killEnemy(e);
          this.score += DASH_KILL_BONUS;
        }
      }
      this.world.enemies = this.world.enemies.filter((e) => !e.dead);
    }

    // Enemy bullets vs player.
    for (const b of this.world.enemyBullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      const dx = this.player.x - b.x;
      const dy = this.player.y - b.y;
      if (this.player.invuln <= 0 && dx * dx + dy * dy < (this.player.radius + b.radius) ** 2) {
        b.life = 0;
        this.damagePlayer();
      }
    }
    this.world.enemyBullets = this.world.enemyBullets.filter(
      (b) => b.life > 0 && b.x > -20 && b.x < VIEW_W + 20 && b.y > -20 && b.y < VIEW_H + 20,
    );

    // Enemies touching the player.
    if (this.player.invuln <= 0 && this.player.dashTimer <= 0) {
      for (const e of this.world.enemies) {
        const dx = e.x - this.player.x;
        const dy = e.y - this.player.y;
        if (dx * dx + dy * dy < (e.radius + this.player.radius - 2) ** 2) {
          if (e.type !== 'boss') {
            e.takeDamage(999);
            if (e.dead) this.killEnemy(e);
            this.world.enemies = this.world.enemies.filter((en) => !en.dead);
          }
          this.damagePlayer();
          break;
        }
      }
    }

    // Pickups.
    this.world.updatePickups(dt, this.player);
    for (const pk of this.world.pickups) {
      const dx = this.player.x - pk.x;
      const dy = this.player.y - pk.y;
      if (dx * dx + dy * dy < (this.player.radius + PICKUP_RADIUS) ** 2) {
        pk.life = 0;
        this.applyPickup(pk);
      }
    }
    this.world.pickups = this.world.pickups.filter((pk) => pk.life > 0);

    // Wave cleared: nothing left to spawn and nothing alive.
    if (this.waveActive && this.world.spawnQueue.length === 0 && this.world.enemies.length === 0) {
      this.waveActive = false;
      this.score += WAVE_CLEAR_BONUS;
      this.banner = `WAVE ${this.wave} CLEAR  +${WAVE_CLEAR_BONUS}`;
      this.bannerTimer = 2.0;
      this.audio.waveClear();
      // A short breather, then the next wave.
      this.world.spawnTimer = 1.6;
      this.nextWavePending = 1.6;
    }
    if (this.nextWavePending !== undefined && this.nextWavePending > 0) {
      this.nextWavePending -= dt;
      if (this.nextWavePending <= 0) {
        this.nextWavePending = 0;
        this.nextWave();
      }
    }

    // Thrust particles while moving.
    if (this.player.thrust > 0.1 && Math.random() < 0.6) {
      const p = this.player;
      const back = p.angle + Math.PI;
      this.world.particles.push({
        x: p.x + Math.cos(back) * p.radius,
        y: p.y + Math.sin(back) * p.radius,
        vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 40,
        vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 40,
        life: 0.3,
        maxLife: 0.3,
        size: 2,
        color: '#37e6ff',
      });
    }
    this.world.updateParticles(dt);
    this.audio.update();
  }
}
