// Kickoff Clash's painting: the striped pitch and its markings, the two goals with nets, the
// stands full of a crowd that jumps when a goal goes in, the two kits, a ball that reads at
// speed with a shadow and a trail, and the scoreboard, clock and screens on top. Everything is
// drawn from the world state, so a screenshot is exactly what a player sees.

import { BALL, CROWD, FIELD, FONT, GOAL, PALETTE, PITCH, TEAMS } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CENTRE_X = (PITCH.left + PITCH.right) / 2;
const CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;
const GOAL_TOP = CENTRE_Y - GOAL.halfHeight;
const GOAL_BOTTOM = CENTRE_Y + GOAL.halfHeight;
const HUD_HEIGHT = 64;

/** A stable pseudo-random value in [0, 1) from an index, so the crowd never flickers. */
function hash(index) {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

const CROWD_COLOURS = ['#ffd23f', '#f4fbf4', '#e23b3b', '#2f6fd6', '#ff9d5c', '#7ddb8a', '#c9a7ff'];

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');
  let time = 0;

  function drawCrowdRow(y, count, offset, excitement) {
    for (let index = 0; index < count; index += 1) {
      const x = PITCH.left + 14 + ((index + offset) % count) * ((PITCH.right - PITCH.left - 28) / count);
      const bounce = excitement > 0.05 ? Math.abs(Math.sin(time * 9 + index * 1.7)) * excitement * 7 : 0;
      ctx.fillStyle = CROWD_COLOURS[Math.floor(hash(index + offset * 7) * CROWD_COLOURS.length)];
      ctx.beginPath();
      ctx.arc(x, y - bounce, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawStands(excitement) {
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, HUD_HEIGHT, FIELD.width, PITCH.top - HUD_HEIGHT);
    ctx.fillRect(0, PITCH.bottom, FIELD.width, FIELD.height - PITCH.bottom);
    drawCrowdRow(PITCH.top - 26, CROWD.perRow, 0, excitement);
    drawCrowdRow(PITCH.top - 12, CROWD.perRow, 3, excitement);
    drawCrowdRow(PITCH.bottom + 16, CROWD.perRow, 5, excitement);
    drawCrowdRow(PITCH.bottom + 30, CROWD.perRow, 8, excitement);
    // Advertising boards between the stands and the touchlines.
    ctx.fillStyle = PALETTE.board;
    ctx.fillRect(0, PITCH.top - 4, FIELD.width, 4);
    ctx.fillRect(0, PITCH.bottom, FIELD.width, 4);
    // A dark strip at the very bottom carries the stamina bar and the controls hint.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, FIELD.height - 26, FIELD.width, 26);
  }

  function drawPitch() {
    const stripes = 10;
    const stripeWidth = (PITCH.right - PITCH.left) / stripes;
    for (let index = 0; index < stripes; index += 1) {
      ctx.fillStyle = index % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      ctx.fillRect(PITCH.left + index * stripeWidth, PITCH.top, stripeWidth + 1, PITCH.bottom - PITCH.top);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(CENTRE_X, PITCH.top);
    ctx.lineTo(CENTRE_X, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTRE_X, CENTRE_Y, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(CENTRE_X, CENTRE_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, goal areas, spots and corner arcs, both ends.
    for (const side of [-1, 1]) {
      const edge = side === -1 ? PITCH.left : PITCH.right;
      const dir = -side;
      ctx.strokeRect(Math.min(edge, edge + dir * 168), CENTRE_Y - 158, 168, 316);
      ctx.strokeRect(Math.min(edge, edge + dir * 72), CENTRE_Y - 96, 72, 192);
      ctx.beginPath();
      ctx.arc(edge + dir * 118, CENTRE_Y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(edge, PITCH.top, 18, side === -1 ? 0 : Math.PI / 2, side === -1 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(edge, PITCH.bottom, 18, side === -1 ? -Math.PI / 2 : Math.PI, side === -1 ? 0 : Math.PI * 1.5);
      ctx.stroke();
    }
  }

  function drawGoal(side) {
    const edge = side === -1 ? PITCH.left : PITCH.right;
    const outer = edge + side * GOAL.depth;
    ctx.strokeStyle = 'rgba(244, 251, 244, 0.55)';
    ctx.lineWidth = 1;
    for (let index = 1; index < 4; index += 1) {
      const x = edge + side * (GOAL.depth * index) / 4;
      ctx.beginPath();
      ctx.moveTo(x, GOAL_TOP);
      ctx.lineTo(x, GOAL_BOTTOM);
      ctx.stroke();
    }
    for (let index = 1; index < 6; index += 1) {
      const y = GOAL_TOP + (GOAL_BOTTOM - GOAL_TOP) * index / 6;
      ctx.beginPath();
      ctx.moveTo(edge, y);
      ctx.lineTo(outer, y);
      ctx.stroke();
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 2;
    ctx.strokeRect(Math.min(edge, outer), GOAL_TOP, GOAL.depth, GOAL_BOTTOM - GOAL_TOP);
    // The posts, bright white so a shot off the woodwork reads.
    ctx.fillStyle = '#ffffff';
    for (const y of [GOAL_TOP, GOAL_BOTTOM]) {
      ctx.beginPath();
      ctx.arc(edge, y, GOAL.postRadius + 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer(player, state) {
    const team = TEAMS[player.team];
    const kit = player.role === 'GK' ? team.gkKit : team.kit;
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(player.x + 2, player.y + 13, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (player.controlled) {
      const pulse = 3 + Math.sin(time * 6) * 1.5;
      ctx.strokeStyle = PALETTE.highlight;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 22 + pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.highlight;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - 34);
      ctx.lineTo(player.x - 7, player.y - 44);
      ctx.lineTo(player.x + 7, player.y - 44);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = kit;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Facing tick, so a dribble's direction reads.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + player.faceX * 15, player.y + player.faceY * 15);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.num), player.x, player.y + 0.5);
    // Shot-charge bar over the controlled player.
    if (player.controlled && state.charge > 0) {
      const width = 44;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(player.x - width / 2, player.y - 52, width, 7);
      ctx.fillStyle = state.charge > 0.66 ? '#ff5a3c' : PALETTE.highlight;
      ctx.fillRect(player.x - width / 2 + 1, player.y - 51, (width - 2) * state.charge, 5);
    }
    // Tired legs: a thin stamina arc under a sprinting player running low.
    if (player.sprinting && player.stamina < 30) {
      ctx.strokeStyle = 'rgba(255, 90, 60, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (player.stamina / 100));
      ctx.stroke();
    }
  }

  function drawBall(ball) {
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 420 && !ball.owner) {
      for (let index = 3; index >= 1; index -= 1) {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.1 * (4 - index)})`;
        ctx.beginPath();
        ctx.arc(ball.x - (ball.vx / speed) * index * 12, ball.y - (ball.vy / speed) * index * 12, BALL.radius - 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 2, 10 - Math.min(4, ball.z * 0.06), 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const drawY = ball.y - ball.z;
    ctx.fillStyle = PALETTE.ball;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ball.x, drawY, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.ballMark;
    ctx.beginPath();
    ctx.arc(ball.x, drawY, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x - 5.5, drawY - 3.5, 1.8, 0, Math.PI * 2);
    ctx.arc(ball.x + 5.5, drawY - 3.5, 1.8, 0, Math.PI * 2);
    ctx.arc(ball.x - 5, drawY + 4.5, 1.8, 0, Math.PI * 2);
    ctx.arc(ball.x + 5, drawY + 4.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(state, screen) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, HUD_HEIGHT);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, HUD_HEIGHT);
    ctx.lineTo(FIELD.width, HUD_HEIGHT);
    ctx.stroke();

    ctx.textBaseline = 'middle';
    // Home team chip, score, away team chip.
    ctx.textAlign = 'left';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillStyle = TEAMS[0].kit;
    const homeW = ctx.measureText(TEAMS[0].name).width;
    ctx.fillRect(28, 14, homeW + 24, 36);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(TEAMS[0].name, 40, 33);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(`${state.score[0]}  —  ${state.score[1]}`, 28 + homeW + 24 + 78, 33);
    ctx.textAlign = 'left';
    ctx.fillStyle = TEAMS[1].kit;
    const awayX = 28 + homeW + 24 + 156 + 16;
    const awayW = ctx.measureText(TEAMS[1].name).width;
    ctx.fillRect(awayX, 14, awayW + 24, 36);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(TEAMS[1].name, awayX + 12, 33);

    // The clock in the middle, with the match state under it.
    ctx.textAlign = 'center';
    ctx.fillStyle = state.timeLeft <= 10 && state.phase !== PHASE_FULLTIME ? '#ff5a3c' : PALETTE.text;
    ctx.font = `bold 32px ${FONT}`;
    ctx.fillText(formatClock(state.timeLeft), FIELD.width / 2, 26);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    const phaseText =
      state.phase === PHASE_FULLTIME ? 'FULL TIME' : state.phase === PHASE_GOAL ? 'GOAL!' : screen === SCREEN_PAUSED ? 'PAUSED' : state.timeLeft > 60 ? '1ST HALF' : '2ND HALF';
    ctx.fillText(phaseText, FIELD.width / 2, 52);

    // Right side: shots and the mute hint.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText(`Shots  ${state.shots[0]} — ${state.shots[1]}`, FIELD.width - 28, 24);
    ctx.fillText('M mute  •  P pause', FIELD.width - 28, 46);
  }

  function drawBottomBar(state) {
    const controlled = state.players.find((player) => player.controlled);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (controlled) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(16, FIELD.height - 21, 220, 16);
      ctx.fillStyle = controlled.stamina < 30 ? '#ff5a3c' : '#7ddb8a';
      ctx.fillRect(18, FIELD.height - 19, 216 * (controlled.stamina / 100), 12);
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 12px ${FONT}`;
      ctx.fillText(`STAMINA  #${controlled.num}`, 24, FIELD.height - 12);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('WASD / arrows move  •  hold SPACE to shoot  •  click to pass  •  SHIFT sprint', FIELD.width - 16, FIELD.height - 12);
  }

  function overlay(dim) {
    ctx.fillStyle = `rgba(6, 18, 10, ${dim})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawTitle(state) {
    overlay(0.62);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.highlight;
    ctx.font = `bold 88px ${FONT}`;
    ctx.fillText('KICKOFF CLASH', FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('Ember FC  vs  Azure Rovers  •  5-a-side  •  2 minutes  •  most goals wins', FIELD.width / 2, 306);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `19px ${FONT}`;
    ctx.fillText('WASD or arrow keys — move (auto-switches to the player nearest the ball)', FIELD.width / 2, 372);
    ctx.fillText('Hold SPACE to charge a shot, release to shoot  •  Click to pass toward the cursor', FIELD.width / 2, 402);
    ctx.fillText('SHIFT sprint (drains stamina)  •  P pause  •  M mute  •  R restart at full time', FIELD.width / 2, 432);
    ctx.fillStyle = PALETTE.highlight;
    ctx.font = `bold 24px ${FONT}`;
    const blink = Math.sin(time * 4) > -0.2;
    if (blink) ctx.fillText('Press SPACE or click to kick off', FIELD.width / 2, 500);
  }

  function drawPaused() {
    overlay(0.55);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 56px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `20px ${FONT}`;
    ctx.fillText('Press P to resume', FIELD.width / 2, 384);
  }

  function drawGoalBanner(state) {
    const flash = 0.5 + Math.sin(time * 10) * 0.5;
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255, 210, 63, ${0.75 + flash * 0.25})`;
    ctx.font = `bold 84px ${FONT}`;
    ctx.fillText('GOAL!', FIELD.width / 2, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(state.goalText, FIELD.width / 2, 352);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `20px ${FONT}`;
    ctx.fillText(`${TEAMS[0].name} ${state.score[0]} — ${state.score[1]} ${TEAMS[1].name}`, FIELD.width / 2, 392);
  }

  function drawFullTime(state) {
    overlay(0.66);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.highlight;
    ctx.font = `bold 72px ${FONT}`;
    ctx.fillText('FULL TIME', FIELD.width / 2, 252);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 46px ${FONT}`;
    ctx.fillText(`${TEAMS[0].name}  ${state.score[0]} — ${state.score[1]}  ${TEAMS[1].name}`, FIELD.width / 2, 330);
    const result =
      state.score[0] > state.score[1]
        ? 'Ember FC win the match!'
        : state.score[1] > state.score[0]
          ? 'Azure Rovers win the match!'
          : 'It ends level — a hard-fought draw.';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `24px ${FONT}`;
    ctx.fillText(result, FIELD.width / 2, 388);
    ctx.fillText(`Shots  ${state.shots[0]} — ${state.shots[1]}`, FIELD.width / 2, 424);
    ctx.fillStyle = PALETTE.highlight;
    ctx.font = `bold 24px ${FONT}`;
    const blink = Math.sin(time * 4) > -0.2;
    if (blink) ctx.fillText('Press R to play again', FIELD.width / 2, 492);
  }

  function draw(state, screen) {
    time += 1 / 60;
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawStands(state.crowd);
    drawPitch();
    drawGoal(-1);
    drawGoal(1);
    for (const player of state.players) drawPlayer(player, state);
    drawBall(state.ball);
    drawScoreboard(state, screen);
    drawBottomBar(state);
    if (state.phase === PHASE_GOAL) drawGoalBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER || state.phase === PHASE_FULLTIME) drawFullTime(state);
  }

  return { draw };
}
