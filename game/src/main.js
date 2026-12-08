// Game loop and wiring: input, AI, physics, match phases, screenshots.
// One clear job: own the frame — everything else is a module it calls.

import { GOAL_HALF, PITCH_H, PITCH_W, TEAMS, TUNING } from './config.js';
import { createInput, isDown, moveVector, pressedOnce } from './input.js';
import { updateAi, createAiState } from './ai.js';
import { makeCrowd, render, VIEW, PITCH_OFFSET_X, PITCH_OFFSET_Y } from './render.js';
import {
  checkGoal, chipBall, distance, nearestPlayer, passBall,
  shootBall, tryPickup, tryTackle, updateBall, movePlayer,
} from './physics.js';
import { createMatch, onGoal, PHASES, resetPositions, startMatch, updateGoalPhase, updateMatchClock } from './match.js';
import { initAudio, playCheer, playKick, playWhistle, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const input = createInput(canvas);
const match = createMatch();
const ai = createAiState();
const crowd = makeCrowd();

let controlled = match.players.find((p) => p.team === 0 && p.role === 'FW');
let paused = false;
let prevKeys = new Set();
let time = 0;
let lastTimestamp = 0;

// Best teammate in the direction the controlled player is facing,
// preferring one ahead of the ball carrier.
function bestPassTarget(carrier) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of match.players) {
    if (p.team !== carrier.team || p === carrier) continue;
    const dx = p.x - carrier.x;
    const dy = p.y - carrier.y;
    const d = Math.hypot(dx, dy);
    if (d < 50 || d > 560) continue;
    const ahead = dx * carrier.facing;
    const score = ahead * 0.8 - d * 0.3;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

function playerShoot() {
  const ball = match.ball;
  if (ball.owner !== controlled) return;
  const goalY = PITCH_H / 2 + (ball.y < PITCH_H / 2 ? -GOAL_HALF * 0.5 : GOAL_HALF * 0.5);
  shootBall(ball, controlled, goalY);
  playKick();
}

function playerChip() {
  const ball = match.ball;
  if (ball.owner !== controlled) return;
  const goalY = PITCH_H / 2 + (ball.y < PITCH_H / 2 ? -GOAL_HALF * 0.4 : GOAL_HALF * 0.4);
  chipBall(ball, controlled, goalY);
  playKick();
}

function playerPass() {
  const ball = match.ball;
  if (ball.owner !== controlled) return;
  const target = bestPassTarget(controlled);
  if (target && passBall(ball, controlled, target)) {
    controlled = target; // control follows the pass
    playKick();
  }
}

function playerPassToPoint(canvasX, canvasY) {
  const ball = match.ball;
  if (ball.owner !== controlled) return;
  const px = canvasX - PITCH_OFFSET_X;
  const py = canvasY - PITCH_OFFSET_Y;
  if (px < 0 || px > PITCH_W || py < 0 || py > PITCH_H) return;
  const dx = px - ball.x;
  const dy = py - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / len) * TUNING.passSpeed;
  ball.vy = (dy / len) * TUNING.passSpeed;
  ball.vz = 0;
  ball.lastTouch = controlled;
  playKick();
}

function switchControlToBall() {
  // Auto-switch: control the Rover nearest the ball whenever the
  // other team has it, or when nobody has it.
  const ball = match.ball;
  if (ball.owner && ball.owner.team === 0) {
    controlled = ball.owner;
    return;
  }
  if (!ball.owner || ball.owner.team === 1) {
    const next = nearestPlayer(match.players, 0, ball.x, ball.y);
    if (next && next !== controlled) controlled = next;
  }
}

function step(dt) {
  if (match.phase === PHASES.PLAY && !paused) {
    updateMatchClock(match, dt);
    if (match.phase !== PHASES.PLAY) return; // clock hit zero mid-frame

    // Controlled player movement.
    const mv = moveVector(input);
    movePlayer(controlled, mv.x, mv.y, isDown(input, 'sprint'), dt);

    // Actions on fresh key presses.
    if (pressedOnce(input, 'pass', prevKeys)) playerPass();
    if (pressedOnce(input, 'shoot', prevKeys)) playerShoot();
    if (pressedOnce(input, 'chip', prevKeys)) playerChip();

    // Mouse pass.
    if (input.mouseClicked) {
      playerPassToPoint(input.mouseClicked.x, input.mouseClicked.y);
      input.mouseClicked = null;
    }

    updateAi(ai, match.players, match.ball, controlled, dt);
    tryTackle(match.ball, match.players);
    updateBall(match.ball, dt);
    tryPickup(match.ball, match.players);
    switchControlToBall();

    const scorer = checkGoal(match.ball);
    if (scorer >= 0) {
      onGoal(match, scorer);
      playCheer();
      playWhistle();
    }
  } else if (match.phase === PHASES.GOAL) {
    updateGoalPhase(match, dt);
    updateBall(match.ball, dt);
  }
}

function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000 || 0.016);
  lastTimestamp = timestamp;
  time += dt;

  // Global keys.
  if (input.keys.has('KeyP') && !prevKeys.has('KeyP') && match.phase === PHASES.PLAY) {
    paused = !paused;
  }
  if (input.keys.has('KeyM') && !prevKeys.has('KeyM')) toggleMute();
  if (input.keys.has('KeyR') && !prevKeys.has('KeyR') && match.phase === PHASES.FULLTIME) {
    startMatch(match);
    playWhistle();
  }
  // Enter or Space kicks off from the title screen.
  const kickoffKey = (input.keys.has('Enter') && !prevKeys.has('Enter'))
    || (input.keys.has('Space') && !prevKeys.has('Space'));
  if (kickoffKey && match.phase === PHASES.TITLE) {
    initAudio();
    startMatch(match);
    playWhistle();
  }
  if (input.mouseClicked && match.phase === PHASES.TITLE) {
    initAudio();
    startMatch(match);
    playWhistle();
    input.mouseClicked = null;
  }
  if (match.phase === PHASES.FULLTIME && input.mouseClicked) {
    startMatch(match);
    playWhistle();
    input.mouseClicked = null;
  }

  step(dt);
  render(ctx, match, crowd, controlled, time, paused);
  prevKeys = new Set(input.keys);
  requestAnimationFrame(frame);
}

// Deterministic scenes for screenshots: ?shot=start | play | goal | end
function applyShotMode() {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (!shot) return;
  initAudio();
  if (shot === 'start') {
    match.phase = PHASES.TITLE;
  } else if (shot === 'play') {
    startMatch(match);
    match.score = [1, 0];
    match.clock = 84;
    // Mid-attack: Rovers driving at the Foxes' box, ball at a forward's feet.
    // (Use homeY: the kickoff reset parks one forward on the centre spot.)
    const fwd = match.players.find((p) => p.team === 0 && p.role === 'FW' && p.homeY < PITCH_H / 2);
    fwd.x = 640; fwd.y = 320;
    match.ball.owner = fwd;
    match.ball.lastTouch = fwd;
    controlled = fwd;
    const fox = match.players.find((p) => p.team === 1 && p.role === 'DF');
    fox.x = 780; fox.y = 430;
    match.crowdExcitement = 0.45;
  } else if (shot === 'goal') {
    startMatch(match);
    match.score = [1, 1];
    match.clock = 41;
    onGoal(match, 0); // Rovers score: 2–1, crowd roaring
    match.ball.x = PITCH_W + 12;
    match.ball.y = PITCH_H / 2 + 10;
    match.ball.z = 0;
    match.crowdExcitement = 1;
  } else if (shot === 'end') {
    startMatch(match);
    match.score = [2, 1];
    match.clock = 0;
    match.phase = PHASES.FULLTIME;
    match.winnerText = 'Harbor Rovers take the derby 2–1!';
  }
}

applyShotMode();
requestAnimationFrame(frame);

// Test hook for the maker: read-only state for automated play tests.
window.__derby = {
  match,
  get controlled() { return controlled; },
  get paused() { return paused; },
  start: () => startMatch(match),
};
