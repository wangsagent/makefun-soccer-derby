// Team AI: pressing, shape, passing and shooting decisions.
// One clear job: decide what every non-controlled player does each frame.

import { GOAL_HALF, PITCH_H, PITCH_W, TUNING } from './config.js';
import { chipBall, distance, movePlayer, nearestPlayer, passBall, shootBall } from './physics.js';

export function createAiState() {
  return { timer: 0, decisions: new Map() };
}

// Where a player should stand when their team does not have the ball:
// their home spot, shifted toward the ball so the team presses as a unit.
export function defensiveSpot(player, ball) {
  const shift = 0.35;
  const x = player.homeX + (ball.x - PITCH_W / 2) * shift * 0.5;
  const y = player.homeY + (ball.y - PITCH_H / 2) * shift;
  return { x, y };
}

function goalTargetY(ball) {
  // Aim at the far post side of the goal the shooter is attacking.
  const center = PITCH_H / 2;
  const side = ball.y < center ? -1 : 1;
  return center + side * GOAL_HALF * 0.55;
}

function pickPassReceiver(carrier, players) {
  // Best teammate ahead of the carrier, preferring open ones.
  let best = null;
  let bestScore = -Infinity;
  const forward = carrier.team === 0 ? 1 : -1;
  for (const p of players) {
    if (p.team !== carrier.team || p === carrier) continue;
    const ahead = (p.x - carrier.x) * forward;
    if (ahead < -40) continue; // no backwards passes unless desperate
    const d = distance(carrier, p);
    if (d < 60 || d > 520) continue;
    let openness = 0;
    for (const o of players) {
      if (o.team === carrier.team) continue;
      if (distance(o, p) < 90) openness -= 1;
    }
    const score = ahead * 0.6 - d * 0.25 + openness * 60;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

function decideCarrier(ai, carrier, players, ball, dt) {
  const goalX = carrier.team === 0 ? PITCH_W : 0;
  const distToGoal = Math.hypot(goalX - carrier.x, PITCH_H / 2 - carrier.y);
  const key = carrier;
  const last = ai.decisions.get(key) || 0;
  ai.decisions.set(key, last + dt);
  if (last + dt < TUNING.aiReaction) return null; // think, then act
  ai.decisions.set(key, 0);

  // Shoot when close enough to threaten — not from distance, so a human
  // has time to get back and the keeper has a chance.
  if (distToGoal < 250) {
    shootBall(ball, carrier, goalTargetY(ball));
    return 'shoot';
  }
  // Chip over a keeper who has rushed out.
  const keeper = players.find((p) => p.team !== carrier.team && p.role === 'GK');
  if (keeper && distToGoal < 360 && Math.abs(keeper.x - goalX) > 130) {
    chipBall(ball, carrier, goalTargetY(ball));
    return 'chip';
  }
  // Pass when a marker is closing in and a teammate is open.
  const presser = nearestPlayer(players, carrier.team === 0 ? 1 : 0, carrier.x, carrier.y);
  if (presser && distance(presser, carrier) < 70) {
    const receiver = pickPassReceiver(carrier, players);
    if (receiver && passBall(ball, carrier, receiver)) return 'pass';
  }
  return null;
}

export function updateAi(ai, players, ball, controlled, dt) {
  ai.timer += dt;
  const carrier = ball.owner;
  const carrierTeam = carrier ? carrier.team : -1;

  for (const p of players) {
    if (p === controlled) continue;
    let mx = 0;
    let my = 0;
    let sprint = false;

    if (carrier && p.team === carrierTeam && p === carrier && p.role !== 'GK') {
      // The AI ball carrier dribbles toward goal, then decides.
      const goalX = p.team === 0 ? PITCH_W : 0;
      const dx = goalX - p.x;
      const dy = PITCH_H / 2 - p.y;
      const len = Math.hypot(dx, dy) || 1;
      mx = dx / len; my = dy / len;
      sprint = Math.hypot(goalX - p.x, PITCH_H / 2 - p.y) > 420;
      decideCarrier(ai, p, players, ball, dt);
    } else if (carrier && p.team !== carrierTeam) {
      // Defending: the nearest outfield player presses the carrier,
      // the rest hold a shifted shape. The keeper guards the goal line.
      if (p.role === 'GK') {
        const goalX = p.team === 0 ? 0 : PITCH_W;
        const targetX = goalX + (p.team === 0 ? 34 : -34);
        const targetY = PITCH_H / 2 + (ball.y - PITCH_H / 2) * 0.45;
        mx = (targetX - p.x) / 40; my = (targetY - p.y) / 40;
      } else {
        const presser = nearestPlayer(players, p.team, ball.x, ball.y);
        if (presser === p) {
          mx = (ball.x - p.x) / 60; my = (ball.y - p.y) / 60;
          sprint = distance(p, ball) > 200; // sprint only from distance: no instant swarm on kickoff
        } else {
          const spot = defensiveSpot(p, ball);
          mx = (spot.x - p.x) / 80; my = (spot.y - p.y) / 80;
        }
      }
    } else if (!carrier) {
      // Loose ball: the nearest player of each team chases it.
      const chaser = nearestPlayer(players, p.team, ball.x, ball.y);
      if (chaser === p) {
        mx = (ball.x - p.x) / 60; my = (ball.y - p.y) / 60;
        sprint = distance(p, ball) > 140;
      } else {
        const spot = defensiveSpot(p, ball);
        mx = (spot.x - p.x) / 80; my = (spot.y - p.y) / 80;
      }
    } else {
      // Attacking without the ball: make runs into space ahead of the ball.
      const forward = p.team === 0 ? 1 : -1;
      const spot = {
        x: p.homeX + forward * 90 + (ball.x - PITCH_W / 2) * 0.25,
        y: p.homeY + (ball.y - PITCH_H / 2) * 0.3,
      };
      mx = (spot.x - p.x) / 100; my = (spot.y - p.y) / 100;
    }

    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    if (len > 0.08) movePlayer(p, mx, my, sprint, dt);
    else { p.vx = 0; p.vy = 0; }
  }
}
