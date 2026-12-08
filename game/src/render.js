// All canvas drawing: pitch, goals, crowd, players, ball, scoreboard and
// screens. One clear job: turn match state into a picture each frame.

import {
  BALL_R, GOAL_DEPTH, GOAL_HALF, MATCH_SECONDS, PITCH_H, PITCH_W,
  PLAYER_R, TEAMS, TUNING,
} from './config.js';
import { PHASES, formatClock } from './match.js';

// Layout: the canvas is wider than the pitch so the crowd has somewhere to sit.
export const VIEW = { w: 1280, h: 800 };
export const PITCH_OFFSET_X = 115;
export const PITCH_OFFSET_Y = 100;
export const SCALE = 1; // pitch units map 1:1 to canvas pixels

function pitchToCanvas(x, y) {
  return { x: PITCH_OFFSET_X + x, y: PITCH_OFFSET_Y + y };
}

export function makeCrowd() {
  const crowd = [];
  for (let i = 0; i < TUNING.crowdSize; i++) {
    const side = i % 4; // 0 top, 1 bottom, 2 left, 3 right
    let x; let y;
    if (side === 0) { x = 20 + Math.random() * 1240; y = 8 + Math.random() * 58; }
    else if (side === 1) { x = 20 + Math.random() * 1240; y = 728 + Math.random() * 58; }
    else if (side === 2) { x = 10 + Math.random() * 62; y = 110 + Math.random() * 580; }
    else { x = 1208 + Math.random() * 62; y = 110 + Math.random() * 580; }
    crowd.push({
      x, y,
      color: ['#ffd166', '#ef476f', '#8ecae6', '#ffffff', '#06d6a0'][i % 5],
      phase: Math.random() * Math.PI * 2,
      jump: 0,
    });
  }
  return crowd;
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(PITCH_OFFSET_X + (i * PITCH_W) / 10, PITCH_OFFSET_Y, PITCH_W / 10, PITCH_H);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH_OFFSET_X, PITCH_OFFSET_Y, PITCH_W, PITCH_H);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH_OFFSET_X + PITCH_W / 2, PITCH_OFFSET_Y);
  ctx.lineTo(PITCH_OFFSET_X + PITCH_W / 2, PITCH_OFFSET_Y + PITCH_H);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_OFFSET_X + PITCH_W / 2, PITCH_OFFSET_Y + PITCH_H / 2, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH_OFFSET_X + PITCH_W / 2, PITCH_OFFSET_Y + PITCH_H / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, penalty spots and arcs, both ends.
  for (const left of [true, false]) {
    const bx = left ? PITCH_OFFSET_X : PITCH_OFFSET_X + PITCH_W;
    const dir = left ? 1 : -1;
    ctx.strokeRect(bx, PITCH_OFFSET_Y + PITCH_H / 2 - 190, dir * 150, 380);
    ctx.strokeRect(bx, PITCH_OFFSET_Y + PITCH_H / 2 - 110, dir * 64, 220);
    const spotX = bx + dir * 108;
    ctx.beginPath();
    ctx.arc(spotX, PITCH_OFFSET_Y + PITCH_H / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, PITCH_OFFSET_Y + PITCH_H / 2, 62, left ? -0.93 : Math.PI - 0.93, left ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    // Corner arcs.
    const cornerY = left ? PITCH_OFFSET_Y : PITCH_OFFSET_Y + PITCH_H;
    ctx.beginPath();
    ctx.arc(bx, cornerY, 14, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const left of [true, false]) {
    const gx = left ? PITCH_OFFSET_X - GOAL_DEPTH : PITCH_OFFSET_X + PITCH_W;
    const gy = PITCH_OFFSET_Y + PITCH_H / 2;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, PITCH_OFFSET_X + (left ? 0 : PITCH_W)), gy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, gy - GOAL_HALF + (i * GOAL_HALF * 2) / 6);
      ctx.lineTo(gx + (left ? GOAL_DEPTH : -GOAL_DEPTH), gy - GOAL_HALF + (i * GOAL_HALF * 2) / 6);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(gx - 3, gy - GOAL_HALF - 4, 6, 8);
    ctx.fillRect(gx - 3, gy + GOAL_HALF - 4, 6, 8);
    ctx.fillRect(gx - 3, gy - GOAL_HALF - 4, 6, GOAL_HALF * 2 + 8);
  }
}

function drawCrowd(ctx, crowd, excitement, time) {
  for (const fan of crowd) {
    const bounce = excitement > 0.6
      ? Math.abs(Math.sin(time * 9 + fan.phase)) * 10 * excitement
      : Math.sin(time * 2 + fan.phase) * 1.5;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - bounce, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Arms up when the crowd is roaring.
    if (excitement > 0.6) {
      ctx.strokeStyle = fan.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fan.x - 4, fan.y - bounce - 2);
      ctx.lineTo(fan.x - 7, fan.y - bounce - 9);
      ctx.moveTo(fan.x + 4, fan.y - bounce - 2);
      ctx.lineTo(fan.x + 7, fan.y - bounce - 9);
      ctx.stroke();
    }
  }
}

function drawPlayers(ctx, players, controlled, ball) {
  for (const p of players) {
    const team = TEAMS[p.team];
    const { x, y } = pitchToCanvas(p.x, p.y);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 5, PLAYER_R, PLAYER_R * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    // Shirt.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(x, y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.shirtDark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + p.facing * (PLAYER_R + 4), y);
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), x, y + 0.5);
    // Controlled player: ring + stamina arc.
    if (p === controlled) {
      ctx.strokeStyle = '#ffe66d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, PLAYER_R + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = p.stamina > 0.3 ? '#7CFC98' : '#ff6b6b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, PLAYER_R + 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.stamina);
      ctx.stroke();
    }
    // Ball carrier: small marker.
    if (ball.owner === p) {
      ctx.fillStyle = '#ffe66d';
      ctx.beginPath();
      ctx.arc(x, y - PLAYER_R - 8, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBall(ctx, ball) {
  const { x, y } = pitchToCanvas(ball.x, ball.y);
  // Shadow stays on the ground; the ball lifts with z, so a shot reads.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 4, BALL_R, BALL_R * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = y - ball.z * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(x, by, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(x - 5, by - 4, 1.8, 0, Math.PI * 2);
  ctx.arc(x + 5, by - 4, 1.8, 0, Math.PI * 2);
  ctx.arc(x - 5, by + 5, 1.8, 0, Math.PI * 2);
  ctx.arc(x + 5, by + 5, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, match) {
  const w = 560;
  const x = (VIEW.w - w) / 2;
  const y = 14;
  ctx.fillStyle = 'rgba(10,20,35,0.92)';
  roundRect(ctx, x, y, w, 58, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, 58, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Home (Rovers, blue).
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillRect(x + 12, y + 10, 10, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HARBOR ROVERS', x + 30, y + 22);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#9fc3ee';
  ctx.fillText('You — blue', x + 30, y + 44);
  // Away (Foxes, red).
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillRect(x + w - 22, y + 10, 10, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('EMBER FOXES', x + w - 30, y + 22);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#f0a896';
  ctx.fillText('CPU — red', x + w - 30, y + 44);
  // Score in the middle.
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${match.score[0]} – ${match.score[1]}`, VIEW.w / 2, y + 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(formatClock(match.clock), VIEW.w / 2, y + 48);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBanner(ctx, title, subtitle) {
  const w = 620;
  const x = (VIEW.w - w) / 2;
  const y = 300;
  ctx.fillStyle = 'rgba(10,20,35,0.88)';
  roundRect(ctx, x, y, w, 130, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffe66d';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, 130, 14);
  ctx.stroke();
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 56px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, VIEW.w / 2, y + 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px sans-serif';
  ctx.fillText(subtitle, VIEW.w / 2, y + 100);
}

function drawControlsHint(ctx) {
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(
    'WASD / arrows — move    SPACE — pass    K — shoot    L — chip    SHIFT — sprint    Mouse click — pass to point    P — pause    M — mute',
    VIEW.w / 2,
    VIEW.h - 10,
  );
}

export function render(ctx, match, crowd, controlled, time, paused) {
  ctx.fillStyle = '#12351d';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawCrowd(ctx, crowd, match.crowdExcitement, time);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, match.players, match.phase === PHASES.PLAY ? controlled : null, match.ball);
  drawBall(ctx, match.ball);
  drawScoreboard(ctx, match);
  drawControlsHint(ctx);

  if (match.phase === PHASES.TITLE) {
    ctx.fillStyle = 'rgba(6,14,8,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DERBY UNDER LIGHTS', VIEW.w / 2, 250);
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('Harbor Rovers  vs  Ember Foxes', VIEW.w / 2, 310);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.fillText('A 5-a-side derby. Two minutes on the clock. Most goals wins.', VIEW.w / 2, 356);
    ctx.font = '18px sans-serif';
    ctx.fillText('Move with WASD or arrows — SPACE to pass, K to shoot, L to chip, SHIFT to sprint.', VIEW.w / 2, 392);
    ctx.fillText('Click the pitch to pass toward the mouse. Press ENTER or click to kick off.', VIEW.w / 2, 420);
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(match.clock === MATCH_SECONDS ? '▶  KICK OFF' : '▶  PLAY AGAIN', VIEW.w / 2, 480);
  } else if (match.phase === PHASES.GOAL) {
    drawBanner(ctx, 'GOAL!', `${TEAMS[match.lastGoalTeam].name} score — ${match.score[0]}–${match.score[1]}`);
  } else if (match.phase === PHASES.FULLTIME) {
    ctx.fillStyle = 'rgba(6,14,8,0.6)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FULL TIME', VIEW.w / 2, 270);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(`Harbor Rovers ${match.score[0]} – ${match.score[1]} Ember Foxes`, VIEW.w / 2, 340);
    ctx.font = '22px sans-serif';
    ctx.fillText(match.winnerText, VIEW.w / 2, 392);
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Press R to play again', VIEW.w / 2, 460);
  }

  if (paused && match.phase === PHASES.PLAY) {
    drawBanner(ctx, 'PAUSED', 'Press P to resume');
  }
}
