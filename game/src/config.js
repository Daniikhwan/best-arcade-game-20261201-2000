// VOID RUSH — tuning constants. One place for every number that shapes
// how the arcade feels: speeds, spawn rules, scoring, timers.
export const VIEW_W = 1280;
export const VIEW_H = 720;

// Fixed timestep: the whole simulation advances in 1/60 s steps so a
// replayed input sequence always produces the same game.
export const STEP = 1 / 60;

// The player ship.
export const PLAYER_SPEED = 350;
export const PLAYER_ACCEL = 2600;
export const PLAYER_RADIUS = 14;
export const PLAYER_FIRE_INTERVAL = 0.14;
export const BULLET_SPEED = 760;
export const BULLET_RADIUS = 4;
export const BULLET_DAMAGE = 1;

// Dash: a short burst of speed with brief invulnerability.
export const DASH_SPEED = 980;
export const DASH_TIME = 0.16;
export const DASH_COOLDOWN = 1.1;
export const DASH_INVULN = 0.35;

// Lives and damage.
export const START_LIVES = 3;
export const RESPAWN_INVULN = 2.0;
export const HIT_CLEAR_RADIUS = 420;

// Enemies: [health, speed, radius, score, colour].
export const ENEMY_TYPES = {
  drifter: { hp: 2, speed: 118, radius: 16, score: 50, color: '#ff4fd8' },
  weaver: { hp: 3, speed: 96, radius: 15, score: 100, color: '#37e6ff' },
  splitter: { hp: 4, speed: 84, radius: 19, score: 75, color: '#ffb02e' },
  mini: { hp: 1, speed: 178, radius: 9, score: 25, color: '#ff8a5c' },
  boss: { hp: 130, speed: 56, radius: 46, score: 1000, color: '#c04dff' },
};
export const WEAVER_SHOT_INTERVAL = 2.3;
export const ENEMY_BULLET_SPEED = 230;
export const ENEMY_BULLET_RADIUS = 6;
export const BOSS_BURST_INTERVAL = 2.6;
export const BOSS_BURST_COUNT = 12;

// Waves: wave n fields 5 + 3n enemies, trickled in, with a cap on how many
// may be alive at once. Boss waves are every 5th wave.
export const WAVE_BASE_COUNT = 5;
export const WAVE_PER_WAVE = 3;
export const SPAWN_INTERVAL = 0.65;
export const MAX_ALIVE = 16;
export const WAVE_CLEAR_BONUS = 250;

// Combo: each kill refreshes a 3 s window; every 4 chained kills raise the
// multiplier, up to x8.
export const COMBO_WINDOW = 3.0;
export const COMBO_PER_MULT = 4;
export const COMBO_MAX_MULT = 8;

// Power-ups: drop chance on a kill (minis never drop), durations.
export const DROP_CHANCE = 0.12;
export const LIFE_DROP_CHANCE = 0.02;
export const POWERUP_DURATION = 8;
export const PICKUP_RADIUS = 15;
export const PICKUP_MAGNET = 130;

// Scoring extras.
export const SCORE_PER_WAVE = 100;
export const DASH_KILL_BONUS = 10;

// Presentation.
export const SHAKE_DECAY = 26;
export const STAR_LAYERS = 3;
export const STAR_COUNT = 150;
