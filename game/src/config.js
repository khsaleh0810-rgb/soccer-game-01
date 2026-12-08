// Kickoff Clash — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. The pitch sits under a scoreboard bar, with stands above and below it.

export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle, inside the stands. Goals sit on its left and right edges. */
export const PITCH = { left: 70, right: 1210, top: 104, bottom: 656 };

/** The goal mouth, centred on the pitch's middle line. */
export const GOAL = { halfHeight: 82, depth: 26, crossbar: 56, postRadius: 6 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts two minutes of play; the clock stops during goal celebrations. */
export const MATCH_SECONDS = 120;

/** Seconds the goal banner and crowd cheer run before the next kickoff. */
export const GOAL_CELEBRATION = 2.6;

export const TEAM_HOME = 0;
export const TEAM_AWAY = 1;

export const TEAMS = [
  { name: 'Ember FC', short: 'EMB', kit: '#e23b3b', trim: '#ffd23f', gkKit: '#f2a007' },
  { name: 'Azure Rovers', short: 'AZR', kit: '#2f6fd6', trim: '#ffffff', gkKit: '#19b36b' },
];

export const PLAYER = {
  radius: 15,
  speed: 258,
  sprintSpeed: 342,
  dribbleFactor: 0.92,
  /** Seconds an opponent must stay on the ball carrier to win a tackle. */
  tackleTime: 0.32,
  /** Seconds after a tackle during which the ball cannot be stolen again. */
  stealCooldown: 0.9,
  staminaDrain: 26,
  staminaRegen: 13,
  /** Below this stamina a player runs at tiredSpeed of their normal pace. */
  tiredBelow: 22,
  tiredSpeed: 0.84,
};

export const BALL = {
  radius: 9,
  /** Exponential slowdown per second while rolling. */
  friction: 0.9,
  /** Speed kept after bouncing off a wall or a post. */
  bounce: 0.72,
  /** How fast a shot leaves the boot at full charge. */
  shotMax: 980,
  shotMin: 520,
  /** Seconds of holding Space to reach full shot power. */
  chargeTime: 0.8,
  /** How fast a clicked pass travels, by how far the cursor is. */
  passMin: 300,
  passMax: 720,
  /** Upward speed a hard shot gets, so it rises off the turf. */
  lift: 260,
  gravity: 980,
  /** A player can only touch the ball while it is below this height. */
  touchHeight: 28,
};

export const AI = {
  /** Home teammates react this often; the away side is a touch slower on purpose. */
  homeThink: 0.12,
  awayThink: 0.18,
  homeSpeed: 0.97,
  awaySpeed: 0.9,
  /** Shoot from inside this range of the goal. */
  homeShootRange: 300,
  awayShootRange: 320,
  /** How hard the away side's shots are, relative to a full-power human shot. */
  awayShotPower: 0.85,
  homeShotPower: 0.8,
};

/** How many crowd dots fill each stand. */
export const CROWD = { rows: 3, perRow: 96 };

export const PALETTE = {
  backdrop: '#0d1f14',
  pitchA: '#2f9e4f',
  pitchB: '#2a8f47',
  line: '#f4fbf4',
  stand: '#12291a',
  board: '#123a22',
  boardText: '#ffd23f',
  panel: '#0b1a10',
  panelEdge: '#1f4d2e',
  text: '#f4fbf4',
  muted: '#b8d6bd',
  ball: '#ffffff',
  ballMark: '#1c1c1c',
  shadow: 'rgba(0, 0, 0, 0.35)',
  highlight: '#ffd23f',
  goalFlash: '#ffd23f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
