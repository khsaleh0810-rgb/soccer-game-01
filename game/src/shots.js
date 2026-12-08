// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world, steered by a simple autopilot (chase the ball, dribble upfield, shoot in
// range), so the frame is what a short game really looks like and the same seed always gives
// the same frame. The play scene keeps the liveliest moment it passes through; the end scene
// plays a whole match to full time.

import { GOAL, PITCH, STEP, TEAM_HOME } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL, PHASE_FULLTIME } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 1;
const PLAY_SECONDS = 40;
const MATCH_LIMIT_SECONDS = 200;
const CENTRE_X = (PITCH.left + PITCH.right) / 2;
const CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;

/** A plain copy of the state, so the play scene can rewind to its liveliest moment. */
function snapshot(state) {
  return {
    ball: { ...state.ball, owner: state.ball.owner ? state.ball.owner.id : null },
    players: state.players.map((player) => ({ ...player, kick: null })),
    timeLeft: state.timeLeft,
    score: [...state.score],
    shots: [...state.shots],
    phase: state.phase,
    goalTimer: state.goalTimer,
    goalTeam: state.goalTeam,
    goalText: state.goalText,
    crowd: state.crowd,
    charge: state.charge,
    elapsed: state.elapsed,
  };
}

function restore(state, snap) {
  Object.assign(state.ball, snap.ball);
  state.ball.owner = snap.ball.owner === null ? null : state.players[snap.ball.owner];
  for (let index = 0; index < state.players.length; index += 1) {
    Object.assign(state.players[index], snap.players[index]);
  }
  state.timeLeft = snap.timeLeft;
  state.score = [...snap.score];
  state.shots = [...snap.shots];
  state.phase = snap.phase;
  state.goalTimer = snap.goalTimer;
  state.goalTeam = snap.goalTeam;
  state.goalText = snap.goalText;
  state.crowd = snap.crowd;
  state.charge = snap.charge;
  state.elapsed = snap.elapsed;
}

/**
 * The autopilot's input for one step: chase the ball, carry it toward the away goal, and
 * charge a shot once inside range. It steers the same controlled player the keys would.
 * With `casual` set the pilot plays like a tired Sunday-league player — no sprinting, and
 * it only shoots from close in — so a whole staged match ends with a scoreline that looks
 * like a match, not a training drill.
 */
function autopilot(state, casual) {
  const input = { mx: 0, my: 0, sprint: false, shootHeld: false, shootReleased: false, pass: null };
  const controlled = state.players.find((player) => player.controlled);
  if (!controlled) return input;
  const ball = state.ball;
  let targetX = ball.x;
  let targetY = ball.y;
  if (ball.owner === controlled) {
    const shootRange = casual ? 220 : 300;
    const goalDist = Math.hypot(PITCH.right - ball.x, CENTRE_Y - ball.y);
    // The casual pilot only shoots when it has a clear look: a marker tight on the
    // ball makes it pass instead, so its matches stay close.
    let nearestFoe = Infinity;
    for (const other of state.players) {
      if (other.team !== TEAM_HOME) nearestFoe = Math.min(nearestFoe, Math.hypot(other.x - ball.x, other.y - ball.y));
    }
    if (goalDist < shootRange && (!casual || nearestFoe >= 80)) {
      // Charge briefly and shoot: standing still to wind up gets tackled, so keep
      // driving at the goal (sprinting, which a tackle cannot stop) and let fly early.
      if (state.charge >= 0.35) input.shootReleased = true;
      else input.shootHeld = true;
      const dx = PITCH.right - controlled.x;
      const dy = CENTRE_Y - controlled.y;
      const length = Math.hypot(dx, dy) || 1;
      input.mx = dx / length;
      input.my = dy / length;
      input.sprint = !casual;
      return input;
    }
    // Closed down far from goal: pass to the most advanced teammate with room, but
    // only after holding the ball a beat and only to a mate worth passing to.
    if (nearestFoe < 55 && controlled.holdTime > 0.25) {
      let mate = null;
      let mateScore = -Infinity;
      for (const other of state.players) {
        if (other.team !== TEAM_HOME || other === controlled || other.role === 'GK') continue;
        const mateDist = Math.hypot(other.x - ball.x, other.y - ball.y);
        if (mateDist < 120) continue;
        let foeDist = Infinity;
        for (const foe of state.players) {
          if (foe.team === TEAM_HOME) continue;
          foeDist = Math.min(foeDist, Math.hypot(foe.x - other.x, foe.y - other.y));
        }
        const score = other.x + foeDist;
        if (score > mateScore) {
          mateScore = score;
          mate = other;
        }
      }
      if (mate) {
        input.pass = { x: mate.x, y: mate.y };
        return input;
      }
    }
    targetX = PITCH.right;
    targetY = CENTRE_Y + (controlled.y < CENTRE_Y ? 60 : -60);
    input.sprint = !casual;
  } else if (ball.owner && ball.owner.team !== TEAM_HOME) {
    targetX = ball.owner.x;
    targetY = ball.owner.y;
    input.sprint = !casual;
  }
  const dx = targetX - controlled.x;
  const dy = targetY - controlled.y;
  const length = Math.hypot(dx, dy);
  if (length > 8) {
    input.mx = dx / length;
    input.my = dy / length;
  }
  return input;
}

/** How lively a frame is: the ball close to the away goal and moving fast scores highest. */
function actionScore(state) {
  const ball = state.ball;
  const goalDist = Math.hypot(PITCH.right - ball.x, CENTRE_Y - ball.y);
  const speed = Math.hypot(ball.vx, ball.vy);
  const nearGoal = Math.max(0, 420 - goalDist);
  const inFlight = ball.owner === null && speed > 300 ? 120 : 0;
  const crowded = state.players.filter((p) => Math.hypot(p.x - ball.x, p.y - ball.y) < 200).length * 15;
  return nearGoal + inFlight + crowded + speed * 0.15;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, null, true);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    let best = snapshot(state);
    let bestScore = -1;
    for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
      const events = world.step(STEP, autopilot(state), false);
      const score = actionScore(state);
      if (score > bestScore && state.phase !== PHASE_FULLTIME) {
        bestScore = score;
        best = snapshot(state);
      }
      if (events & EVENT_GOAL) break;
    }
    restore(state, best);
    return { screen: SCREEN_PLAY };
  }
  // End: a whole match, a casual autopilot on the keys, until the whistle.
  for (let index = 0; index < MATCH_LIMIT_SECONDS / STEP; index += 1) {
    const events = world.step(STEP, autopilot(state, true), false);
    if (events & EVENT_FULLTIME) break;
    if (state.phase === PHASE_FULLTIME) break;
  }
  state.phase = PHASE_FULLTIME;
  return { screen: SCREEN_OVER };
}
