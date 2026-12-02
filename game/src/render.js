// VOID RUSH — everything the player sees: the neon arena, the ships and
// enemies, the HUD (score top-centre, ships top-left, wave top-right),
// and the title / pause / game-over screens. All drawing is canvas 2D.
import { PHASE_OVER, PHASE_PAUSED, PHASE_PLAY, PHASE_TITLE } from './game.js';
import { PICKUP_RADIUS, VIEW_H, VIEW_W } from './config.js';

function fmt(n) {
  return n.toLocaleString('en-US');
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.bg = null;
    this.buildBackground();
  }

  buildBackground() {
    const bg = document.createElement('canvas');
    bg.width = VIEW_W;
    bg.height = VIEW_H;
    const c = bg.getContext('2d');
    const grad = c.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, '#0a0618');
    grad.addColorStop(0.55, '#12082e');
    grad.addColorStop(1, '#05030c');
    c.fillStyle = grad;
    c.fillRect(0, 0, VIEW_W, VIEW_H);
    // Nebula blobs: soft radial glows in the void's own palette.
    const blobs = [
      [300, 160, 340, 'rgba(120, 40, 200, 0.20)'],
      [1020, 120, 300, 'rgba(20, 140, 220, 0.16)'],
      [980, 600, 360, 'rgba(255, 60, 160, 0.13)'],
      [180, 620, 280, 'rgba(40, 200, 180, 0.10)'],
      [640, 360, 420, 'rgba(90, 30, 160, 0.10)'],
    ];
    for (const [x, y, r, color] of blobs) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // A faint grid, so motion reads at a glance.
    c.strokeStyle = 'rgba(120, 90, 255, 0.05)';
    c.lineWidth = 1;
    for (let x = 0; x <= VIEW_W; x += 80) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, VIEW_H); c.stroke();
    }
    for (let y = 0; y <= VIEW_H; y += 80) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(VIEW_W, y); c.stroke();
    }
    this.bg = bg;
  }

  draw(game, input) {
    const ctx = this.ctx;
    const world = game.world;
    const shake = game.shake;
    ctx.save();
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    ctx.drawImage(this.bg, 0, 0);
    this.drawStars(world, game.time);
    this.drawPickups(world);
    this.drawGhosts(world);
    this.drawEnemies(world);
    this.drawBullets(world);
    if (game.phase === PHASE_PLAY || game.phase === PHASE_PAUSED || game.phase === PHASE_OVER) {
      this.drawPlayer(game);
    }
    this.drawParticles(world);
    this.drawTexts(world);
    ctx.restore();

    if (game.phase === PHASE_PLAY || game.phase === PHASE_PAUSED) this.drawHud(game);
    if (game.phase === PHASE_TITLE) this.drawTitle(game);
    if (game.phase === PHASE_PAUSED) this.drawPaused();
    if (game.phase === PHASE_OVER) this.drawGameOver(game);
    if (game.phase === PHASE_PLAY && game.bannerTimer > 0) this.drawBanner(game);
  }

  drawStars(world, time) {
    const ctx = this.ctx;
    for (const s of world.stars) {
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 2 + s.tw));
      const depth = 0.5 + s.layer * 0.35;
      ctx.globalAlpha = a * depth;
      ctx.fillStyle = s.layer === 2 ? '#cfe8ff' : '#8fa8d8';
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  drawShip(x, y, angle, color, radius, ghost) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = ghost ? 0.35 : 1;
    ctx.shadowColor = color;
    ctx.shadowBlur = ghost ? 0 : 16;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(radius + 6, 0);
    ctx.lineTo(-radius * 0.8, radius * 0.75);
    ctx.lineTo(-radius * 0.35, 0);
    ctx.lineTo(-radius * 0.8, -radius * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(radius * 0.25, 0, radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawPlayer(game) {
    const p = game.player;
    if (p.invuln > 0 && Math.floor(game.time * 12) % 2 === 0 && game.phase === PHASE_PLAY) {
      // Blink while invulnerable so the player can read the grace period.
      return;
    }
    this.drawShip(p.x, p.y, p.angle, '#7dff8a', p.radius, false);
    if (p.shield) {
      const ctx = this.ctx;
      ctx.save();
      ctx.strokeStyle = 'rgba(55, 230, 255, 0.8)';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#37e6ff';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawGhosts(world) {
    for (const g of world.ghosts) {
      this.drawShip(g.x, g.y, g.angle, '#7dff8a', 14, true);
    }
  }

  drawEnemies(world) {
    const ctx = this.ctx;
    for (const e of world.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.shadowColor = e.color;
      ctx.shadowBlur = 14;
      ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color;
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 2;
      if (e.type === 'drifter') {
        ctx.rotate(e.angle);
        ctx.beginPath();
        ctx.moveTo(e.radius, 0);
        ctx.lineTo(-e.radius * 0.7, e.radius * 0.8);
        ctx.lineTo(-e.radius * 0.7, -e.radius * 0.8);
        ctx.closePath();
        ctx.fill();
      } else if (e.type === 'weaver') {
        ctx.rotate(e.angle + Math.PI / 4);
        ctx.beginPath();
        ctx.rect(-e.radius * 0.7, -e.radius * 0.7, e.radius * 1.4, e.radius * 1.4);
        ctx.fill();
        ctx.fillStyle = '#06222b';
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 0.35, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'splitter') {
        ctx.rotate(e.wobble);
        for (let i = 0; i < 6; i += 1) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(e.radius, -e.radius * 0.45);
          ctx.lineTo(e.radius, e.radius * 0.45);
          ctx.closePath();
          ctx.fill();
        }
      } else if (e.type === 'mini') {
        ctx.rotate(e.angle);
        ctx.beginPath();
        ctx.moveTo(e.radius, 0);
        ctx.lineTo(-e.radius, e.radius * 0.8);
        ctx.lineTo(-e.radius, -e.radius * 0.8);
        ctx.closePath();
        ctx.fill();
      } else if (e.type === 'boss') {
        ctx.rotate(e.angle);
        ctx.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2;
          const x = Math.cos(a) * e.radius;
          const y = Math.sin(a) * e.radius;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#1a051f';
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff4f6d';
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 0.18, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      if (e.type === 'boss') {
        const w = 110;
        const ctx2 = this.ctx;
        ctx2.save();
        ctx2.fillStyle = 'rgba(0,0,0,0.5)';
        ctx2.fillRect(e.x - w / 2, e.y - e.radius - 20, w, 7);
        ctx2.fillStyle = '#c04dff';
        ctx2.fillRect(e.x - w / 2, e.y - e.radius - 20, w * Math.max(0, e.hp / e.maxHp), 7);
        ctx2.font = 'bold 13px system-ui, sans-serif';
        ctx2.textAlign = 'center';
        ctx2.fillStyle = '#e9b3ff';
        ctx2.fillText('VOID MAW', e.x, e.y - e.radius - 26);
        ctx2.restore();
      }
    }
  }

  drawBullets(world) {
    const ctx = this.ctx;
    ctx.save();
    ctx.shadowColor = '#ffe95e';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffe95e';
    for (const b of world.bullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowColor = '#ff4fd8';
    ctx.fillStyle = '#ff5ce1';
    for (const b of world.enemyBullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff5ce1';
    }
    ctx.restore();
  }

  drawPickups(world) {
    const ctx = this.ctx;
    for (const pk of world.pickups) {
      const bob = Math.sin(pk.bob) * 3;
      const colors = { spread: '#ffe95e', rapid: '#37e6ff', shield: '#7dff8a', life: '#ff8ab0' };
      const labels = { spread: 'S', rapid: 'R', shield: 'H', life: '★' };
      const color = colors[pk.kind];
      ctx.save();
      ctx.translate(pk.x, pk.y + bob);
      ctx.globalAlpha = pk.life < 3 ? (Math.floor(pk.life * 6) % 2 === 0 ? 0.35 : 1) : 1;
      ctx.shadowColor = color;
      ctx.shadowBlur = 14;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, PICKUP_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = color;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[pk.kind], 0, 1);
      ctx.restore();
    }
  }

  drawParticles(world) {
    const ctx = this.ctx;
    ctx.save();
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.restore();
  }

  drawTexts(world) {
    const ctx = this.ctx;
    ctx.save();
    ctx.textAlign = 'center';
    for (const t of world.texts) {
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.font = t.big ? 'bold 20px system-ui, sans-serif' : 'bold 15px system-ui, sans-serif';
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }

  drawHud(game) {
    const ctx = this.ctx;
    const p = game.player;
    ctx.save();
    // Top-left: ships (lives) as little ship icons.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#9db4d8';
    ctx.fillText('SHIPS', 24, 30);
    for (let i = 0; i < Math.max(0, game.lives); i += 1) {
      this.drawShip(44 + i * 30, 52, -Math.PI / 2, '#7dff8a', 11, false);
    }
    if (p.shield) {
      ctx.fillStyle = '#37e6ff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText('◉ SHIELD', 24, 82);
    }
    // Top-centre: the score, big and impossible to miss.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9db4d8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('SCORE', VIEW_W / 2, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.shadowColor = '#7d5cff';
    ctx.shadowBlur = 14;
    ctx.fillText(fmt(game.score), VIEW_W / 2, 64);
    ctx.shadowBlur = 0;
    if (game.multiplier > 1) {
      ctx.fillStyle = game.multiplier >= 4 ? '#ff9d2e' : '#ffe95e';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.fillText(`COMBO ×${game.multiplier}`, VIEW_W / 2, 88);
    }
    // Top-right: wave number and best score.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9db4d8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('WAVE', VIEW_W - 24, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(String(game.wave), VIEW_W - 24, 62);
    ctx.fillStyle = '#9db4d8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`BEST ${fmt(Math.max(game.best, game.score))}`, VIEW_W - 24, 86);
    // Bottom-left: dash cooldown + active power-up timers.
    const dashFrac = p.dashCooldown > 0 ? 1 - p.dashCooldown / 1.1 : 1;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9db4d8';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('DASH', 24, VIEW_H - 44);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(24, VIEW_H - 36, 110, 7);
    ctx.fillStyle = dashFrac >= 1 ? '#7dff8a' : '#37e6ff';
    ctx.fillRect(24, VIEW_H - 36, 110 * dashFrac, 7);
    let ty = VIEW_H - 44;
    if (p.spreadTimer > 0) {
      ctx.fillStyle = '#ffe95e';
      ctx.fillText(`SPREAD ${Math.ceil(p.spreadTimer)}s`, 150, ty);
      ty -= 0;
    }
    if (p.rapidTimer > 0) {
      ctx.fillStyle = '#37e6ff';
      ctx.fillText(`RAPID ${Math.ceil(p.rapidTimer)}s`, p.spreadTimer > 0 ? 250 : 150, VIEW_H - 44);
    }
    // Bottom-right: controls reminder.
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(157, 180, 216, 0.75)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('WASD move · mouse aim · click fire · SHIFT dash · P pause · M mute', VIEW_W - 24, VIEW_H - 24);
    ctx.restore();
  }

  drawBanner(game) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = Math.min(1, game.bannerTimer);
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#c04dff';
    ctx.shadowBlur = 22;
    ctx.fillText(game.banner, VIEW_W / 2, 200);
    ctx.restore();
  }

  overlay(alpha) {
    const ctx = this.ctx;
    ctx.fillStyle = `rgba(4, 2, 12, ${alpha})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  drawTitle(game) {
    const ctx = this.ctx;
    this.overlay(0.45);
    ctx.save();
    ctx.textAlign = 'center';
    const pulse = 0.75 + 0.25 * Math.sin(game.time * 3);
    // Logo.
    ctx.font = 'bold 92px system-ui, sans-serif';
    ctx.shadowColor = '#c04dff';
    ctx.shadowBlur = 34;
    ctx.fillStyle = '#f2e9ff';
    ctx.fillText('VOID RUSH', VIEW_W / 2, 218);
    ctx.shadowBlur = 0;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#37e6ff';
    ctx.fillText('— A NEON ARENA ARCADE —', VIEW_W / 2, 256);
    // How to play.
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#d7e2f5';
    const lines = [
      'WASD / arrows — fly your ship      Mouse — aim      Click / Space — fire',
      'SHIFT / right-click — dash through enemies      P — pause      M — mute',
      'Blast the void swarm, chain kills for COMBO ×8, grab S / R / H power-ups.',
      'Every 5th wave the VOID MAW arrives. Lose all 3 ships and the run ends.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 318 + i * 30));
    // Start prompt, pulsing.
    ctx.globalAlpha = pulse;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#ffe95e';
    ctx.shadowColor = '#ff9d2e';
    ctx.shadowBlur = 18;
    ctx.fillText('PRESS ENTER OR CLICK TO START', VIEW_W / 2, 500);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    if (game.best > 0) {
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillStyle = '#9db4d8';
      ctx.fillText(`BEST SCORE  ${fmt(game.best)}`, VIEW_W / 2, 546);
    }
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(157, 180, 216, 0.8)';
    ctx.fillText('An original game — art, sound and music made for this entry.', VIEW_W / 2, 640);
    ctx.restore();
  }

  drawPaused() {
    const ctx = this.ctx;
    this.overlay(0.55);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#37e6ff';
    ctx.shadowBlur = 20;
    ctx.fillText('PAUSED', VIEW_W / 2, 340);
    ctx.shadowBlur = 0;
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillStyle = '#d7e2f5';
    ctx.fillText('Press P or click to resume', VIEW_W / 2, 388);
    ctx.restore();
  }

  drawGameOver(game) {
    const ctx = this.ctx;
    this.overlay(0.62);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillStyle = '#ff4f6d';
    ctx.shadowColor = '#ff4f6d';
    ctx.shadowBlur = 28;
    ctx.fillText('GAME OVER', VIEW_W / 2, 210);
    ctx.shadowBlur = 0;
    if (game.newBest) {
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillStyle = '#ffe95e';
      ctx.fillText('★ NEW BEST SCORE ★', VIEW_W / 2, 258);
    }
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#9db4d8';
    ctx.fillText('FINAL SCORE', VIEW_W / 2, 316);
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#7d5cff';
    ctx.shadowBlur = 20;
    ctx.fillText(fmt(game.score), VIEW_W / 2, 384);
    ctx.shadowBlur = 0;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#d7e2f5';
    ctx.fillText(`Wave reached: ${game.wave}      Ships lost: 3      Enemies destroyed: ${game.kills}`, VIEW_W / 2, 436);
    ctx.fillText(`Best score: ${fmt(game.best)}`, VIEW_W / 2, 472);
    const pulse = 0.75 + 0.25 * Math.sin(game.time * 3);
    ctx.globalAlpha = pulse;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffe95e';
    ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', VIEW_W / 2, 548);
    ctx.restore();
  }
}
