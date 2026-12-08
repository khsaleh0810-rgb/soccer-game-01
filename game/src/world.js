// Kickoff Clash's rules and state, with no drawing and no browser in it: the pitch, the ball
// with height and bounce, dribbling and tackling, two teams of five, teammate and opponent AI,
// stamina, the match clock and goals. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react (sounds, banners) without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns.

import { AI, BALL, FIELD, GOAL, GOAL_CELEBRATION, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAM_AWAY, TEAM_HOME, TEAMS } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_KICK = 4;
export const EVENT_SAVE = 8;
export const EVENT_TACKLE = 16;

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

const CENTRE_X = (PITCH.left + PITCH.right) / 2;
const CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;
const GOAL_TOP = CENTRE_Y - GOAL.halfHeight;
const GOAL_BOTTOM = CENTRE_Y + GOAL.halfHeight;

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where each role lines up at kickoff; the away side is the home side mirrored. */
function formationSpot(team, roleIndex) {
  const home = [
    { x: PITCH.left + 42, y: CENTRE_Y },
    { x: PITCH.left + 270, y: CENTRE_Y - 132 },
    { x: PITCH.left + 270, y: CENTRE_Y + 132 },
    { x: PITCH.left + 500, y: CENTRE_Y },
    { x: PITCH.left + 690, y: CENTRE_Y },
  ][roleIndex];
  if (team === TEAM_HOME) return home;
  return { x: FIELD.width - home.x, y: home.y };
}

const ROLES = ['GK', 'DF', 'DF', 'MF', 'FW'];
const NUMBERS = [
  [1, 4, 5, 8, 9],
  [1, 2, 3, 7, 10],
];

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let index = 0; index < 5; index += 1) {
      const spot = formationSpot(team, index);
      players.push({
        id: team * 5 + index,
        team,
        role: ROLES[index],
        num: NUMBERS[team][index],
        x: spot.x,
        y: spot.y,
        vx: 0,
        vy: 0,
        hx: spot.x,
        hy: spot.y,
        stamina: 100,
        sprinting: false,
        /** Seconds this player has held the ball without a break. */
        holdTime: 0,
        faceX: team === TEAM_HOME ? 1 : -1,
        faceY: 0,
        tx: spot.x,
        ty: spot.y,
        think: random() * 0.2,
        tackle: 0,
        controlled: false,
      });
    }
  }

  const ball = { x: CENTRE_X, y: CENTRE_Y, z: 0, vx: 0, vy: 0, vz: 0, owner: null, kickedBy: null, kickedTimer: 0, noTouch: 0 };
  const state = {
    players,
    ball,
    timeLeft: MATCH_SECONDS,
    score: [0, 0],
    phase: PHASE_KICKOFF,
    goalTimer: 0,
    goalTeam: -1,
    goalText: '',
    crowd: 0,
    charge: 0,
    stealCooldown: 0,
    elapsed: 0,
    shots: [0, 0],
  };

  /** Put everyone on their kickoff spots; `kickingTeam` takes the ball at the centre. */
  function kickoff(kickingTeam) {
    for (const player of players) {
      player.x = player.hx;
      player.y = player.hy;
      player.vx = 0;
      player.vy = 0;
      player.stamina = Math.min(100, player.stamina + 25);
      player.tackle = 0;
      player.kick = null;
      player.controlled = false;
      player.faceX = player.team === TEAM_HOME ? 1 : -1;
      player.faceY = 0;
    }
    const kicker = players.find((p) => p.team === kickingTeam && p.role === 'FW');
    kicker.x = CENTRE_X - (kickingTeam === TEAM_HOME ? 26 : -26);
    kicker.y = CENTRE_Y;
    ball.x = CENTRE_X;
    ball.y = CENTRE_Y;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.owner = kicker;
    state.phase = PHASE_PLAY;
    state.goalTimer = 0;
    state.goalTeam = -1;
    state.stealCooldown = 0;
    state.charge = 0;
  }

  function reset() {
    state.timeLeft = MATCH_SECONDS;
    state.score = [0, 0];
    state.shots = [0, 0];
    state.crowd = 0;
    state.elapsed = 0;
    kickoff(TEAM_HOME);
    state.phase = PHASE_KICKOFF;
  }

  /** The home outfield player who should answer the keys: the ball carrier, else the one nearest the ball. */
  function pickControlled() {
    if (ball.owner && ball.owner.team === TEAM_HOME) return ball.owner;
    let best = null;
    let bestDist = Infinity;
    for (const player of players) {
      if (player.team !== TEAM_HOME || player.role === 'GK') continue;
      const d = dist(player.x, player.y, ball.x, ball.y);
      if (player.controlled) d -= 50; // Hysteresis: do not flicker between two near players.
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    return best;
  }

  function goalCentreX(team) {
    return team === TEAM_HOME ? PITCH.right : PITCH.left;
  }

  function kickBall(player, dirX, dirY, power, lift) {
    const length = Math.hypot(dirX, dirY) || 1;
    const speed = BALL.shotMin + (BALL.shotMax - BALL.shotMin) * clamp(power, 0, 1);
    ball.owner = null;
    ball.vx = (dirX / length) * speed;
    ball.vy = (dirY / length) * speed;
    ball.vz = BALL.lift * lift * clamp(power, 0, 1);
    ball.z = Math.max(ball.z, 2);
    // The kicker cannot reclaim the ball for half a second: without this the shooter
    // stands on the ball's spot and picks their own shot straight back up. Nobody can
    // touch it for the first few hundredths, so a defender marking the shooter cannot
    // swallow the shot before it has travelled either.
    ball.kickedBy = player;
    ball.kickedTimer = 0.5;
    ball.noTouch = 0.08;
    state.stealCooldown = PLAYER.stealCooldown;
    return EVENT_KICK;
  }

  function shootAtGoal(player, power) {
    const gx = goalCentreX(player.team);
    // Aim for the corners, inside the posts: a shot straight at the keeper is saved,
    // a placed one beats him.
    const side = random() < 0.5 ? -1 : 1;
    const aimY = CENTRE_Y + side * (45 + random() * 20);
    state.shots[player.team] += 1;
    return kickBall(player, gx - ball.x, aimY - ball.y, power, 1);
  }

  function passTo(player, targetX, targetY, power) {
    return kickBall(player, targetX - ball.x, targetY - ball.y, power, 0.3);
  }

  /** Where a player should stand when play is settled: home spot pulled toward the ball. */
  function settledSpot(player) {
    const pull = 0.28;
    return {
      x: clamp(player.hx + (ball.x - player.hx) * pull, PITCH.left + 20, PITCH.right - 20),
      y: clamp(player.hy + (ball.y - player.hy) * pull, PITCH.top + 20, PITCH.bottom - 20),
    };
  }

  function nearestOpponent(player) {
    let best = null;
    let bestDist = Infinity;
    for (const other of players) {
      if (other.team === player.team) continue;
      const d = dist(player.x, player.y, other.x, other.y);
      if (d < bestDist) {
        bestDist = d;
        best = other;
      }
    }
    return { player: best, dist: bestDist };
  }

  /** Decide one AI player's target and, when it has the ball, its kick. Called on its think timer. */
  function think(player) {
    const ownGoalX = goalCentreX(1 - player.team);
    const attackX = goalCentreX(player.team);
    const ownerTeam = ball.owner ? ball.owner.team : -1;
    player.kick = null;

    if (player.role === 'GK') {
      if (ball.owner === player) {
        // A save ends with distribution, once the keeper has held the ball a beat:
        // pass upfield to the teammate with the most room.
        if (player.holdTime > 0.4) {
          let mate = null;
          let mateRoom = -1;
          for (const other of players) {
            if (other.team !== player.team || other === player || other.role === 'GK') continue;
            const ahead = (attackX - other.x) * (player.team === TEAM_HOME ? 1 : -1);
            // Room matters more than how far upfield the mate is: a pass to a marked
            // teammate just hands the press straight on.
            const room = nearestOpponent(other).dist * 2 + ahead * 0.25;
            if (room > mateRoom) {
              mateRoom = room;
              mate = other;
            }
          }
          if (mate) player.kick = { kind: 'pass', x: mate.x, y: mate.y, power: 0.7 };
        }
        player.tx = player.x;
        player.ty = player.y;
        return;
      }
      const danger = ball.owner && ball.owner.team !== player.team && Math.abs(ball.x - ownGoalX) < 90;
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      const shotIncoming = ball.owner === null && ballSpeed > 450 && (ownGoalX - ball.x) * ball.vx > 0;
      if (shotIncoming) {
        // A driven shot gives the keeper no time to read it: he holds the middle of
        // the mouth until the ball is close, then dives across. The late start is what
        // lets a placed shot to the corner beat him — and what lets him reach one
        // that is not placed well enough.
        const distToGoal = Math.abs(ball.x - ownGoalX);
        player.tx = ownGoalX + (player.team === TEAM_HOME ? 34 : -34);
        if (distToGoal > 220) {
          player.ty = CENTRE_Y;
        } else {
          player.ty = clamp(ball.y, GOAL_TOP - 30, GOAL_BOTTOM + 30);
        }
      } else if (danger || (ball.owner === null && Math.abs(ball.x - ownGoalX) < 170)) {
        player.tx = clamp(ball.x, PITCH.left + 24, PITCH.right - 24);
        player.ty = clamp(ball.y, GOAL_TOP - 30, GOAL_BOTTOM + 30);
      } else {
        // With the ball far away the keeper holds the middle of the mouth, shading
        // only slightly toward the ball: a well-placed shot can still beat him.
        player.tx = ownGoalX + (player.team === TEAM_HOME ? 34 : -34);
        player.ty = CENTRE_Y + (ball.y - CENTRE_Y) * 0.25;
      }
      player.kick = null;
      return;
    }

    if (ball.owner === player) {
      // Carry the ball upfield; shoot in range, pass when closed down.
      const goalDist = dist(ball.x, ball.y, attackX, CENTRE_Y);
      const range = player.team === TEAM_HOME ? AI.homeShootRange : AI.awayShootRange;
      const pressure = nearestOpponent(player).dist;
      if (goalDist < range && Math.abs(ball.y - CENTRE_Y) < 240) {
        player.kick = { kind: 'shoot', power: player.team === TEAM_HOME ? AI.homeShotPower : AI.awayShotPower };
      } else if (pressure < 46 && player.holdTime > 0.25) {
        let mate = null;
        let mateRoom = -1;
        for (const other of players) {
          if (other.team !== player.team || other === player || other.role === 'GK') continue;
          const ahead = (attackX - other.x) * (player.team === TEAM_HOME ? 1 : -1);
          // Room matters more than how far upfield the mate is: a pass to a marked
          // teammate just hands the press straight on.
          const room = nearestOpponent(other).dist * 2 + ahead * 0.25;
          if (room > mateRoom) {
            mateRoom = room;
            mate = other;
          }
        }
        if (mate) player.kick = { kind: 'pass', x: mate.x, y: mate.y, power: 0.55 };
        else {
          player.tx = attackX;
          player.ty = CENTRE_Y + (random() - 0.5) * 220;
        }
      } else {
        player.tx = attackX;
        player.ty = clamp(ball.y + (player.y < CENTRE_Y ? 90 : -90), PITCH.top + 30, PITCH.bottom - 30);
      }
      return;
    }

    if (ownerTeam === player.team) {
      // A teammate has it: spread out ahead of the ball for the pass.
      const ahead = ball.x + (player.team === TEAM_HOME ? 130 : -130);
      player.tx = clamp(ahead + (player.hx - CENTRE_X) * 0.5, PITCH.left + 24, PITCH.right - 24);
      player.ty = clamp(player.hy + (ball.y - CENTRE_Y) * 0.3, PITCH.top + 24, PITCH.bottom - 24);
      player.kick = null;
      return;
    }

    if (ownerTeam === -1) {
      // Loose ball: the closest outfield player of each side chases it.
      let closest = null;
      let closestDist = Infinity;
      for (const other of players) {
        if (other.team !== player.team || other.role === 'GK') continue;
        const d = dist(other.x, other.y, ball.x, ball.y);
        if (d < closestDist) {
          closestDist = d;
          closest = other;
        }
      }
      if (closest === player) {
        player.tx = ball.x;
        player.ty = ball.y;
      } else {
        const spot = settledSpot(player);
        player.tx = spot.x;
        player.ty = spot.y;
      }
      player.kick = null;
      return;
    }

    // The other side has it: the closest presses the carrier, the rest drop goal-side.
    let closest = null;
    let closestDist = Infinity;
    for (const other of players) {
      if (other.team !== player.team || other.role === 'GK') continue;
      const d = dist(other.x, other.y, ball.owner.x, ball.owner.y);
      if (d < closestDist) {
        closestDist = d;
        closest = other;
      }
    }
    if (closest === player) {
      player.tx = ball.owner.x + ball.owner.vx * 0.12;
      player.ty = ball.owner.y + ball.owner.vy * 0.12;
    } else {
      const spot = settledSpot(player);
      player.tx = clamp(spot.x * 0.6 + ownGoalX * 0.4, PITCH.left + 24, PITCH.right - 24);
      player.ty = spot.y;
    }
    player.kick = null;
  }

  function movePlayer(player, dt, mx, my, sprint) {
    const speedFactor = player.team === TEAM_HOME ? 1 : AI.awaySpeed;
    let speed = PLAYER.speed * speedFactor;
    if (player.role === 'GK') {
      // A keeper diving at a driven shot is slower than a keeper shuffling across
      // his line: he cannot cover the whole mouth from a standing start, which is
      // what lets a placed shot to the corner beat him.
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      const ownGoalX = player.team === TEAM_HOME ? PITCH.left : PITCH.right;
      const shotIncoming = ball.owner === null && ballSpeed > 450 && (ownGoalX - ball.x) * ball.vx > 0;
      speed *= shotIncoming ? 0.7 : 0.8;
    }
    if (ball.owner === player) speed *= PLAYER.dribbleFactor;
    if (player.stamina < PLAYER.tiredBelow) speed *= PLAYER.tiredSpeed;
    if (sprint && player.stamina > 0) {
      // Sprinting is full pace for either side: the away side is weaker in its
      // reactions and its shooting, not its legs, so a sprinting carrier can be caught
      // only by cutting the lane, never by running it down from behind.
      speed = PLAYER.sprintSpeed;
      player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
      player.sprinting = true;
    } else {
      player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegen * dt);
      player.sprinting = false;
    }
    const length = Math.hypot(mx, my);
    if (length > 0.01) {
      player.vx = (mx / length) * speed;
      player.vy = (my / length) * speed;
      player.faceX = mx / length;
      player.faceY = my / length;
    } else {
      player.vx = 0;
      player.vy = 0;
    }
    player.x = clamp(player.x + player.vx * dt, PITCH.left + 8, PITCH.right - 8);
    player.y = clamp(player.y + player.vy * dt, PITCH.top + 8, PITCH.bottom - 8);
  }

  function stepBall(dt, canScore) {
    if (ball.owner) {
      const owner = ball.owner;
      ball.x = owner.x + owner.faceX * 18;
      ball.y = owner.y + owner.faceY * 18;
      ball.z = 0;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      ball.vz = 0;
      return 0;
    }
    ball.vx *= 1 - BALL.friction * dt;
    ball.vy *= 1 - BALL.friction * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    if (ball.z > 0 || ball.vz > 0) {
      ball.vz -= BALL.gravity * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = Math.abs(ball.vz) > 120 ? -ball.vz * 0.3 : 0;
      }
    }
    // Top and bottom walls bounce.
    if (ball.y < PITCH.top + BALL.radius) {
      ball.y = PITCH.top + BALL.radius;
      ball.vy = Math.abs(ball.vy) * BALL.bounce;
    } else if (ball.y > PITCH.bottom - BALL.radius) {
      ball.y = PITCH.bottom - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * BALL.bounce;
    }
    // The posts bounce; the end walls bounce everywhere except inside the mouth.
    const posts = [
      { x: PITCH.left, y: GOAL_TOP },
      { x: PITCH.left, y: GOAL_BOTTOM },
      { x: PITCH.right, y: GOAL_TOP },
      { x: PITCH.right, y: GOAL_BOTTOM },
    ];
    for (const post of posts) {
      const d = dist(ball.x, ball.y, post.x, post.y);
      const min = BALL.radius + GOAL.postRadius;
      if (d < min && d > 0.01 && ball.z < GOAL.crossbar) {
        const nx = (ball.x - post.x) / d;
        const ny = (ball.y - post.y) / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= BALL.bounce;
          ball.vy *= BALL.bounce;
        }
        ball.x = post.x + nx * min;
        ball.y = post.y + ny * min;
      }
    }
    // Goal or end-wall bounce, left side (Azure's goal, Ember attacks right). While the
    // crowd celebrates the ball is already in the net: keep it there instead of scoring again.
    if (!canScore) {
      if (ball.x < PITCH.left - GOAL.depth) {
        ball.x = PITCH.left - GOAL.depth;
        ball.vx = Math.abs(ball.vx) * 0.3;
      } else if (ball.x > PITCH.right + GOAL.depth) {
        ball.x = PITCH.right + GOAL.depth;
        ball.vx = -Math.abs(ball.vx) * 0.3;
      }
      return 0;
    }
    if (ball.x < PITCH.left - BALL.radius) {
      if (ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM && ball.z < GOAL.crossbar) return scoreGoal(TEAM_AWAY);
      ball.x = PITCH.left - BALL.radius;
      ball.vx = Math.abs(ball.vx) * BALL.bounce;
    } else if (ball.x > PITCH.right + BALL.radius) {
      if (ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM && ball.z < GOAL.crossbar) return scoreGoal(TEAM_HOME);
      ball.x = PITCH.right + BALL.radius;
      ball.vx = -Math.abs(ball.vx) * BALL.bounce;
    }
    return 0;
  }

  function scoreGoal(scoringTeam) {
    state.score[scoringTeam] += 1;
    state.phase = PHASE_GOAL;
    state.goalTimer = GOAL_CELEBRATION;
    state.goalTeam = scoringTeam;
    state.goalText = `GOAL! ${TEAMS[scoringTeam].name} score!`;
    state.crowd = 1;
    state.charge = 0;
    return EVENT_GOAL;
  }

  /**
   * One fixed step. `input` steers the controlled home player: { mx, my, sprint, shootHeld,
   * shootReleased, pass } — pass is { x, y } in pitch coordinates, or null. With `attract`
   * set (the title screen's backdrop) players hold formation, the clock never runs and
   * nothing scores. Returns event flags.
   */
  function step(dt, input, attract) {
    let events = 0;
    state.elapsed += dt;
    if (state.crowd > 0) state.crowd = Math.max(0, state.crowd - dt * 0.25);
    if (state.stealCooldown > 0) state.stealCooldown -= dt;
    if (ball.kickedTimer > 0) ball.kickedTimer -= dt;
    if (ball.noTouch > 0) ball.noTouch -= dt;

    if (state.phase === PHASE_FULLTIME) return 0;
    if (state.phase === PHASE_GOAL) {
      state.goalTimer -= dt;
      events |= stepBall(dt, false);
      if (state.goalTimer <= 0) kickoff(1 - state.goalTeam);
      return events;
    }
    if (state.phase === PHASE_KICKOFF) state.phase = PHASE_PLAY;

    // How long the current carrier has held the ball: passes and distribution only
    // happen after a short hold, so the ball is never volleyed between two players
    // standing next to each other every step.
    for (const player of players) player.holdTime = player === ball.owner ? player.holdTime + dt : 0;

    if (!attract && state.phase === PHASE_PLAY) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        state.phase = PHASE_FULLTIME;
        state.crowd = 0.6;
        return EVENT_FULLTIME;
      }
    }

    // Who answers the keys this step.
    for (const player of players) player.controlled = false;
    const controlled = attract ? null : pickControlled();
    if (controlled) controlled.controlled = true;

    // The controlled player's shot charge builds while Space is held and fires on release.
    // A quick tap still shoots, weakly: holding longer only adds power.
    if (controlled && ball.owner === controlled) {
      if (input && input.shootHeld) state.charge = Math.min(1, state.charge + dt / 0.8);
      else if (input && input.shootReleased && state.charge > 0.02) {
        events |= shootAtGoal(controlled, 0.3 + state.charge * 0.7);
        state.charge = 0;
      } else if (!input || !input.shootHeld) state.charge = 0;
    } else {
      state.charge = 0;
    }
    // A click passes toward the cursor.
    if (controlled && ball.owner === controlled && input && input.pass) {
      const d = dist(ball.x, ball.y, input.pass.x, input.pass.y);
      events |= passTo(controlled, input.pass.x, input.pass.y, clamp(d / 700, 0.3, 1));
      state.charge = 0;
    }

    // Move every player: the controlled one by the keys, the rest by their AI target.
    for (const player of players) {
      if (player === controlled) {
        const mx = input ? input.mx : 0;
        const my = input ? input.my : 0;
        movePlayer(player, dt, mx, my, Boolean(input && input.sprint));
        continue;
      }
      player.think -= dt;
      if (player.think <= 0) {
        think(player);
        // Keepers read the game fastest: they have to react to a shot in a fraction
        // of a second, while outfield players can take a beat to pick their run.
        player.think = player.role === 'GK' ? 0.1 : player.team === TEAM_HOME ? AI.homeThink : AI.awayThink;
      }
      if (attract) {
        // The title screen's backdrop holds its shape instead of playing a real attack.
        const spot = settledSpot(player);
        player.tx = spot.x;
        player.ty = spot.y;
        player.kick = null;
      }
      if (player.kick && ball.owner === player && !attract) {
        if (player.kick.kind === 'shoot') events |= shootAtGoal(player, player.kick.power);
        else events |= passTo(player, player.kick.x, player.kick.y, player.kick.power);
        player.kick = null;
      }
      const dx = player.tx - player.x;
      const dy = player.ty - player.y;
      const d = Math.hypot(dx, dy);
      const chasing = d > 6 && (ball.owner === null || (ball.owner && ball.owner.team !== player.team));
      // A pressured carrier bursts away from the nearest opponent instead of letting
      // the tackle ping-pong in one spot.
      let pressured = false;
      if (ball.owner === player) {
        pressured = nearestOpponent(player).dist < 70;
      }
      movePlayer(player, dt, d > 6 ? dx / d : 0, d > 6 ? dy / d : 0, pressured || (chasing && d > 190));
    }

    // The ball: dribble, pickup, tackle, save, then physics.
    if (ball.owner) {
      for (const player of players) {
        if (player === ball.owner || player.team === ball.owner.team) continue;
        if (dist(player.x, player.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 2) {
          // A sprinting carrier cannot be tackled: the press has to catch a player
          // standing on the ball, so sprinting past a marker is a real way through.
          if (!ball.owner.sprinting) {
            player.tackle += dt;
            if (player.tackle >= PLAYER.tackleTime && state.stealCooldown <= 0) {
              ball.owner = player;
              player.tackle = 0;
              state.stealCooldown = PLAYER.stealCooldown;
              events |= EVENT_TACKLE;
            }
          }
        } else {
          player.tackle = 0;
        }
      }
    } else if (ball.z < BALL.touchHeight && ball.noTouch <= 0) {
      for (const player of players) {
        if (player === ball.kickedBy && ball.kickedTimer > 0) continue;
        if (dist(player.x, player.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 2) {
          const fastTowardGoal =
            Math.abs(ball.vx) > 500 &&
            ((ball.vx < 0 && player.team === TEAM_AWAY) || (ball.vx > 0 && player.team === TEAM_HOME));
          ball.owner = player;
          ball.z = 0;
          ball.vz = 0;
          if (player.role === 'GK' && fastTowardGoal) events |= EVENT_SAVE;
          break;
        }
      }
    }
    events |= stepBall(dt, !attract && state.phase === PHASE_PLAY);
    return events;
  }

  reset();
  return { state, reset, kickoff, step };
}
