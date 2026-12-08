// Pitch, teams, timing and tuning for Harbor Rovers vs Ember Foxes.
// One clear job: every number the rest of the game shares lives here.

export const PITCH_W = 1050;
export const PITCH_H = 680;
export const GOAL_HALF = 78; // half the width of the goal mouth, in pitch units
export const GOAL_DEPTH = 34;
export const CROSSBAR_Z = 46; // a shot must stay under this height to count
export const MATCH_SECONDS = 120;
export const PLAYER_R = 15;
export const BALL_R = 9;

export const TEAMS = [
  {
    id: 0,
    name: 'Harbor Rovers',
    short: 'HAR',
    shirt: '#2f7de1',
    shirtDark: '#1d5cb0',
    shorts: '#ffffff',
    sock: '#2f7de1',
    attacksRight: true,
  },
  {
    id: 1,
    name: 'Ember Foxes',
    short: 'EMB',
    shirt: '#e14b2f',
    shirtDark: '#b03018',
    shorts: '#222222',
    sock: '#e14b2f',
    attacksRight: false,
  },
];

// 5-a-side: goalkeeper + 2 defenders + 2 attackers, in home-half coordinates
// (x from own goal, y from top touchline). Mirrored for the away team.
export const FORMATION = [
  { role: 'GK', x: 44, y: PITCH_H / 2, home: true },
  { role: 'DF', x: 300, y: 190, home: false },
  { role: 'DF', x: 300, y: PITCH_H - 190, home: false },
  { role: 'FW', x: 560, y: 250, home: false },
  { role: 'FW', x: 560, y: PITCH_H - 250, home: false },
];

export const TUNING = {
  playerAccel: 1500,
  playerMaxSpeed: 235,
  sprintMultiplier: 1.45,
  staminaDrain: 0.34, // per second while sprinting
  staminaRegen: 0.16, // per second while not sprinting
  staminaMinSpeed: 0.62, // speed factor at zero stamina
  ballFriction: 0.62, // velocity kept per second on the ground
  ballStopSpeed: 8,
  passSpeed: 560,
  passLead: 0.22, // seconds of the receiver's motion to lead by
  shootSpeed: 780,
  shootRise: 300, // upward velocity of a shot, so it visibly rises
  chipSpeed: 520,
  chipRise: 420,
  tackleRadius: 30,
  dribbleOffset: 24, // ball sits this far ahead of its carrier
  aiReaction: 0.12, // seconds between AI decisions
  goalCelebrateSeconds: 2.6,
  crowdSize: 340,
};
