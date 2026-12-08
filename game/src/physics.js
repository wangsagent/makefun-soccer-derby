// Ball and player physics. One clear job: move things, resolve contact,
// and answer "who has the ball" — no rendering, no match rules here.

import { BALL_R, GOAL_DEPTH, GOAL_HALF, PITCH_H, PITCH_W, PLAYER_R, TUNING } from './config.js';

export function makeBall() {
  return {
    x: PITCH_W / 2, y: PITCH_H / 2, z: 0,
    vx: 0, vy: 0, vz: 0,
    owner: null, // the player dribbling it, or null when loose
    lastTouch: null,
  };
}

export function makePlayer(team, formationSlot, index) {
  const attacksRight = team.attacksRight;
  const x = attacksRight ? formationSlot.x : PITCH_W - formationSlot.x;
  return {
    team: team.id,
    role: formationSlot.role,
    number: index + 1,
    x, y: formationSlot.y,
    vx: 0, vy: 0,
    facing: attacksRight ? 1 : -1, // -1 left, +1 right, along the pitch
    stamina: 1,
    sprinting: false,
    homeX: x, homeY: formationSlot.y,
  };
}

export function clampToPitch(entity, radius) {
  entity.x = Math.max(radius, Math.min(PITCH_W - radius, entity.x));
  entity.y = Math.max(radius, Math.min(PITCH_H - radius, entity.y));
}

export function updateBall(ball, dt) {
  if (ball.owner) {
    // Dribble: the ball rides just ahead of its carrier.
    const p = ball.owner;
    ball.x = p.x + p.facing * TUNING.dribbleOffset;
    ball.y = p.y;
    ball.z = 0;
    ball.vx = 0; ball.vy = 0; ball.vz = 0;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) {
    ball.vz -= 900 * dt; // gravity pulls a rising shot back down
  }
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = 0;
    const keep = Math.pow(TUNING.ballFriction, dt);
    ball.vx *= keep;
    ball.vy *= keep;
  }
  if (Math.hypot(ball.vx, ball.vy) < TUNING.ballStopSpeed) {
    ball.vx = 0; ball.vy = 0;
  }
  // Touchlines: bounce back in, keep the game flowing.
  if (ball.y < BALL_R) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy) * 0.6; }
  if (ball.y > PITCH_H - BALL_R) { ball.y = PITCH_H - BALL_R; ball.vy = -Math.abs(ball.vy) * 0.6; }
  // Behind the goal line, outside the mouth: bounce off the back wall.
  const inMouth = Math.abs(ball.y - PITCH_H / 2) < GOAL_HALF;
  if (!inMouth) {
    if (ball.x < BALL_R) { ball.x = BALL_R; ball.vx = Math.abs(ball.vx) * 0.6; }
    if (ball.x > PITCH_W - BALL_R) { ball.x = PITCH_W - BALL_R; ball.vx = -Math.abs(ball.vx) * 0.6; }
  }
}

// A goal is scored when the ball crosses a goal line inside the mouth,
// below the crossbar. Returns the scoring team's id, or -1 when no goal.
// Rovers (team 0) attack right, Foxes (team 1) attack left.
export function checkGoal(ball) {
  if (ball.z > 46) return -1; // over the bar: no goal
  const inMouth = Math.abs(ball.y - PITCH_H / 2) < GOAL_HALF;
  if (!inMouth) return -1;
  if (ball.x < -GOAL_DEPTH) return 1; // Foxes score into the left goal
  if (ball.x > PITCH_W + GOAL_DEPTH) return 0; // Rovers score into the right goal
  return -1;
}

export function movePlayer(player, mx, my, sprint, dt) {
  const speedFactor = TUNING.staminaMinSpeed + (1 - TUNING.staminaMinSpeed) * player.stamina;
  const sprintFactor = sprint && player.stamina > 0.05 ? TUNING.sprintMultiplier : 1;
  const speed = TUNING.playerMaxSpeed * speedFactor * sprintFactor;
  player.vx = mx * speed;
  player.vy = my * speed;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
  player.sprinting = sprint && (mx !== 0 || my !== 0) && player.stamina > 0.05;
  if (player.sprinting) {
    player.stamina = Math.max(0, player.stamina - TUNING.staminaDrain * dt);
  } else {
    player.stamina = Math.min(1, player.stamina + TUNING.staminaRegen * dt);
  }
  clampToPitch(player, PLAYER_R);
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// The closest player of a team to a point.
export function nearestPlayer(players, teamId, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== teamId) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// A loose ball is picked up by the first player close enough to reach it.
export function tryPickup(ball, players) {
  if (ball.owner || ball.z > 26) return;
  for (const p of players) {
    if (distance(p, ball) < PLAYER_R + BALL_R + 6) {
      ball.owner = p;
      ball.lastTouch = p;
      return;
    }
  }
}

// A defender within tackling range knocks a loose dribble free.
export function tryTackle(ball, players) {
  if (!ball.owner) return;
  const carrier = ball.owner;
  for (const p of players) {
    if (p.team === carrier.team || p === carrier) continue;
    if (distance(p, ball) < TUNING.tackleRadius) {
      // The ball pops loose in the tackler's direction of travel.
      ball.owner = null;
      ball.vx = p.vx * 0.9 + (Math.random() - 0.5) * 120;
      ball.vy = p.vy * 0.9 + (Math.random() - 0.5) * 120;
      ball.lastTouch = p;
      return;
    }
  }
}

export function passBall(ball, from, target) {
  if (!target || target === from) return false;
  const tx = target.x + target.vx * TUNING.passLead;
  const ty = target.y + target.vy * TUNING.passLead;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / len) * TUNING.passSpeed;
  ball.vy = (dy / len) * TUNING.passSpeed;
  ball.vz = 0;
  ball.lastTouch = from;
  return true;
}

export function shootBall(ball, from, goalY) {
  const targetX = from.team === 0 ? PITCH_W + 40 : -40;
  const dx = targetX - ball.x;
  const dy = goalY - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / len) * TUNING.shootSpeed;
  ball.vy = (dy / len) * TUNING.shootSpeed;
  ball.vz = TUNING.shootRise;
  ball.lastTouch = from;
}

export function chipBall(ball, from, goalY) {
  const targetX = from.team === 0 ? PITCH_W + 20 : -20;
  const dx = targetX - ball.x;
  const dy = goalY - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / len) * TUNING.chipSpeed;
  ball.vy = (dy / len) * TUNING.chipSpeed;
  ball.vz = TUNING.chipRise;
  ball.lastTouch = from;
}
