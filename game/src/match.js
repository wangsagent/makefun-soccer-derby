// Match state: scoreboard, clock, phases and kickoffs.
// One clear job: know what phase the match is in and when it ends.

import { FORMATION, MATCH_SECONDS, PITCH_H, PITCH_W, TEAMS, TUNING } from './config.js';
import { makeBall, makePlayer } from './physics.js';

export const PHASES = {
  TITLE: 'title',
  PLAY: 'play',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
};

export function createMatch() {
  const players = [];
  TEAMS.forEach((team) => {
    FORMATION.forEach((slot, i) => players.push(makePlayer(team, slot, i)));
  });
  return {
    phase: PHASES.TITLE,
    players,
    ball: makeBall(),
    score: [0, 0],
    clock: MATCH_SECONDS, // seconds left
    phaseTimer: 0,
    lastGoalTeam: -1,
    goalScorerName: '',
    crowdExcitement: 0.25,
    winnerText: '',
  };
}

export function resetPositions(match) {
  match.players.forEach((p) => {
    p.x = p.homeX; p.y = p.homeY;
    p.vx = 0; p.vy = 0; p.stamina = 1;
  });
  match.ball = makeBall();
  // Kickoff goes to the team that conceded, from the centre spot.
  const conceding = match.lastGoalTeam === 0 ? 1 : 0;
  const kicker = match.players.find((p) => p.team === conceding && p.role === 'FW');
  if (kicker) {
    kicker.x = PITCH_W / 2 - (conceding === 0 ? 40 : -40);
    kicker.y = PITCH_H / 2;
    match.ball.owner = kicker;
    match.ball.lastTouch = kicker;
  }
}

export function startMatch(match) {
  match.score = [0, 0];
  match.clock = MATCH_SECONDS;
  match.lastGoalTeam = -1;
  match.crowdExcitement = 0.3;
  match.winnerText = '';
  resetPositions(match);
  match.phase = PHASES.PLAY;
  match.phaseTimer = 0;
}

export function onGoal(match, scoringTeam) {
  match.score[scoringTeam] += 1;
  match.lastGoalTeam = scoringTeam;
  match.phase = PHASES.GOAL;
  match.phaseTimer = 0;
  match.crowdExcitement = 1;
  const scorer = match.players.find((p) => p.team === scoringTeam && p.role === 'FW');
  match.goalScorerName = scorer ? `#${scorer.number} ${TEAMS[scoringTeam].name}` : TEAMS[scoringTeam].name;
}

export function updateMatchClock(match, dt) {
  if (match.phase !== PHASES.PLAY) return;
  match.clock = Math.max(0, match.clock - dt);
  match.crowdExcitement = Math.max(0.2, match.crowdExcitement - dt * 0.08);
  if (match.clock <= 0) {
    match.phase = PHASES.FULLTIME;
    match.phaseTimer = 0;
    const [a, b] = match.score;
    match.winnerText = a === b
      ? 'It ends all square — a draw under the lights.'
      : `${TEAMS[a > b ? 0 : 1].name} take the derby ${a}–${b}!`;
  }
}

export function updateGoalPhase(match, dt) {
  if (match.phase !== PHASES.GOAL) return;
  match.phaseTimer += dt;
  if (match.phaseTimer >= TUNING.goalCelebrateSeconds) {
    resetPositions(match);
    match.phase = PHASES.PLAY;
    match.phaseTimer = 0;
  }
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
