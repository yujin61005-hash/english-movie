import type {
  AnimationStyle,
  BeatLocation,
  CharacterLook,
  SceneConfig,
  StoryboardBeat,
} from '../types';
import type { ScheduledSubtitleCue } from './audioTimeline';

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  timeSec: number;
  beats: StoryboardBeat[];
  scene: SceneConfig;
  activeCue: ScheduledSubtitleCue | null;
  writerName?: string;
  showCreditSlate?: boolean;
}

function quantizeTime(timeSec: number, style: AnimationStyle): number {
  if (style === 'clay') {
    return Math.floor(timeSec * 12) / 12;
  }
  return timeSec;
}

function adjustHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (num & 0xff) + amount));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function drawStyledRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  style: AnimationStyle,
  strokeColor = '#2A2724',
  lineWidth = 2.6
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);

  if (style === 'clay') {
    const grad = ctx.createLinearGradient(x, y, x + w * 0.45, y + h);
    grad.addColorStop(0, adjustHex(fill, 28));
    grad.addColorStop(0.55, fill);
    grad.addColorStop(1, adjustHex(fill, -30));
    ctx.fillStyle = grad;
    ctx.shadowColor = 'rgba(28, 22, 16, 0.24)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;
    ctx.fill();
  } else if (style === 'watercolor') {
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = adjustHex(fill, -26);
    ctx.beginPath();
    ctx.roundRect(x + 3, y + 3, Math.max(2, w - 4), Math.max(2, h - 4), r);
    ctx.fill();
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.2, lineWidth * 0.6);
    ctx.stroke();
  } else if (style === 'live-action') {
    const grad = ctx.createLinearGradient(x, y, x + w * 0.2, y + h);
    grad.addColorStop(0, adjustHex(fill, 14));
    grad.addColorStop(1, adjustHex(fill, -24));
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(25, 22, 20, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else {
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnvironment(
  ctx: CanvasRenderingContext2D,
  location: BeatLocation,
  style: AnimationStyle,
  t: number
) {
  const W = CANVAS_WIDTH;
  const H = CANVAS_HEIGHT;

  const palettes: Record<
    BeatLocation,
    { wall: string; wainscot: string; floor: string; wood: string; sky: string }
  > = {
    bedroom: { wall: '#F3EDE1', wainscot: '#E4DCCB', floor: '#D8C7B0', wood: '#9E8064', sky: '#D6E7F2' },
    desk_pack: { wall: '#F0EAE0', wainscot: '#DFD6C5', floor: '#C9B398', wood: '#947458', sky: '#DCEAF2' },
    hallway: { wall: '#E8EDE6', wainscot: '#D4DDD3', floor: '#CFD5CD', wood: '#997A5C', sky: '#D8E8F0' },
    classroom: { wall: '#EAECE5', wainscot: '#D7DBD0', floor: '#C8B69D', wood: '#8B6D50', sky: '#D7E6EE' },
    courtyard: { wall: '#DCEAF0', wainscot: '#C8D8DF', floor: '#D3D6CC', wood: '#85694E', sky: '#C8DFEC' },
    cafe: { wall: '#F2E7D9', wainscot: '#E0CFBC', floor: '#C4A88B', wood: '#89694D', sky: '#F2DEC5' },
    library: { wall: '#ECE4D6', wainscot: '#D9CEBC', floor: '#C1AC92', wood: '#7F634A', sky: '#DCE8EE' },
  };

  const p = palettes[location] || palettes.bedroom;

  ctx.save();
  if (style === 'live-action') {
    ctx.filter = 'blur(2px)';
  }

  // Upper wall / outdoor sky
  const wallGrad = ctx.createLinearGradient(0, 0, 0, H * 0.7);
  wallGrad.addColorStop(0, style === 'watercolor' ? '#FBF8F1' : p.wall);
  wallGrad.addColorStop(1, adjustHex(p.wall, -12));
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, H * 0.7);

  // Wainscoting / architectural lower band for indoor scenes
  if (location !== 'courtyard') {
    ctx.fillStyle = p.wainscot;
    ctx.fillRect(0, H * 0.45, W, H * 0.25);
    ctx.fillStyle = adjustHex(p.wainscot, -16);
    ctx.fillRect(0, H * 0.45, W, 6);
  }

  // Floor with plank / tile perspective lines
  const floorGrad = ctx.createLinearGradient(0, H * 0.7, 0, H);
  floorGrad.addColorStop(0, p.floor);
  floorGrad.addColorStop(1, adjustHex(p.floor, -24));
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, H * 0.7, W, H * 0.3);

  ctx.strokeStyle = 'rgba(60, 50, 40, 0.14)';
  ctx.lineWidth = 2;
  for (let i = -3; i <= 9; i++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 110, H * 0.7);
    ctx.lineTo(W / 2 + i * 240, H);
    ctx.stroke();
  }
  ctx.fillStyle = adjustHex(p.floor, -36);
  ctx.fillRect(0, H * 0.695, W, 8);

  if (location === 'bedroom') {
    // Framed landscape wall art on left
    drawStyledRect(ctx, 110, 95, 165, 120, 8, '#FAF7F0', style, p.wood, 5);
    drawStyledRect(ctx, 124, 109, 137, 92, 4, '#CFE0D7', style, '#768F82', 1.5);
    ctx.fillStyle = '#8AA997';
    ctx.beginPath();
    ctx.moveTo(124, 201);
    ctx.lineTo(175, 148);
    ctx.lineTo(222, 184);
    ctx.lineTo(261, 156);
    ctx.lineTo(261, 201);
    ctx.closePath();
    ctx.fill();

    // Wall calendar with circled exam date
    drawStyledRect(ctx, 320, 100, 110, 125, 6, '#FCFBF8', style);
    drawStyledRect(ctx, 320, 100, 110, 28, 6, '#C96F5B', style);
    ctx.strokeStyle = '#C96F5B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(385, 180, 14, 0, Math.PI * 2);
    ctx.stroke();

    // Detailed Window + Curtains + Sunbeams
    drawStyledRect(ctx, 845, 72, 305, 258, 12, p.sky, style, p.wood, 5);
    // Distant hills/trees outside window
    ctx.fillStyle = '#9BB8A5';
    ctx.beginPath();
    ctx.arc(920, 325, 75, Math.PI, 0);
    ctx.arc(1040, 325, 90, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = p.wood;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(997, 72);
    ctx.lineTo(997, 330);
    ctx.moveTo(845, 200);
    ctx.lineTo(1150, 200);
    ctx.stroke();
    // Curtains
    drawStyledRect(ctx, 822, 66, 48, 280, 12, '#DDE4DC', style);
    drawStyledRect(ctx, 1126, 66, 48, 280, 12, '#DDE4DC', style);

    // Morning sunlight shaft + floating dust motes
    ctx.save();
    ctx.fillStyle = 'rgba(255, 245, 205, 0.25)';
    ctx.beginPath();
    ctx.moveTo(850, 72);
    ctx.lineTo(1145, 72);
    ctx.lineTo(800, H);
    ctx.lineTo(390, H);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = 'rgba(255, 250, 230, 0.55)';
      ctx.beginPath();
      ctx.arc(620 + Math.sin(t + i * 2) * 140, 190 + i * 50, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Woven bedside rug
    ctx.save();
    ctx.fillStyle = '#B8C4BA';
    ctx.beginPath();
    ctx.ellipse(360, 565, 230, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#95A699';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Detailed Bed (headboard, mattress, rumpled sage duvet, pillow)
    drawStyledRect(ctx, 56, 305, 26, 225, 8, p.wood, style);
    drawStyledRect(ctx, 74, 415, 345, 105, 14, '#EDE7DA', style);
    drawStyledRect(ctx, 88, 355, 115, 58, 18, '#FAF8F2', style);
    drawStyledRect(ctx, 188, 392, 235, 108, 20, '#9EB5A8', style);

    // Nightstand + Lampshade + Vibrating Ringing Alarm Clock
    drawStyledRect(ctx, 455, 405, 145, 122, 12, p.wood, style);
    drawStyledRect(ctx, 470, 425, 115, 38, 6, adjustHex(p.wood, 16), style);
    drawStyledRect(ctx, 470, 472, 115, 38, 6, adjustHex(p.wood, 16), style);
    // Desk lamp
    drawStyledRect(ctx, 558, 365, 10, 40, 4, '#565A58', style);
    drawStyledRect(ctx, 536, 330, 54, 38, 12, '#F4E5C2', style);

    const ringShake = Math.sin(t * 38) * 5;
    ctx.save();
    ctx.translate(502 + ringShake, 372 + Math.abs(Math.cos(t * 24)) * -4);
    drawStyledRect(ctx, -28, -36, 18, 15, 8, '#C87D32', style);
    drawStyledRect(ctx, 10, -36, 18, 15, 8, '#C87D32', style);
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#FCF9F2';
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#C87D32';
    ctx.stroke();
    // Clock tick marks
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 20, Math.sin(ang) * 20);
      ctx.lineTo(Math.cos(ang) * 25, Math.sin(ang) * 25);
      ctx.strokeStyle = '#6A655D';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.strokeStyle = '#2A2724';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-13, -5);
    ctx.moveTo(0, 0);
    ctx.lineTo(7, -19);
    ctx.stroke();
    // Ringing waves
    ctx.strokeStyle = '#D66543';
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      for (let r = 0; r < 2; r++) {
        ctx.beginPath();
        ctx.arc(
          side * 36,
          -18,
          10 + r * 8 + (Math.sin(t * 22) + 1) * 3,
          side === 1 ? -0.9 : 2.2,
          side === 1 ? 0.6 : 3.8
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  } else if (location === 'desk_pack') {
    // Bookshelf full of varied colorful books + framed photo
    drawStyledRect(ctx, 100, 95, 360, 250, 12, p.wood, style);
    drawStyledRect(ctx, 114, 110, 332, 104, 6, adjustHex(p.wood, -24), style);
    drawStyledRect(ctx, 114, 226, 332, 104, 6, adjustHex(p.wood, -24), style);
    const bookColors = ['#5B8273', '#D49B54', '#5F7C95', '#C87860', '#86966E', '#B58969'];
    for (let i = 0; i < 9; i++) {
      const h = 76 + (i % 3) * 8;
      drawStyledRect(ctx, 126 + i * 34, 212 - h, 28, h, 4, bookColors[i % bookColors.length], style);
    }
    for (let i = 0; i < 6; i++) {
      drawStyledRect(ctx, 130 + i * 36, 245, 30, 82, 4, bookColors[(i + 2) % bookColors.length], style);
    }

    // Window
    drawStyledRect(ctx, 810, 80, 330, 230, 12, p.sky, style, p.wood, 5);
    ctx.strokeStyle = p.wood;
    ctx.lineWidth = 4;
    ctx.strokeRect(810, 80, 330, 230);

    // Study Desk with drawers, lamp, pencil cup, laptop
    drawStyledRect(ctx, 130, 395, 1020, 34, 10, p.wood, style);
    drawStyledRect(ctx, 170, 429, 220, 140, 8, adjustHex(p.wood, -14), style);
    drawStyledRect(ctx, 1060, 429, 32, 145, 6, adjustHex(p.wood, -20), style);
    // Pen mug
    drawStyledRect(ctx, 975, 338, 42, 57, 8, '#7A9A8B', style);
    drawStyledRect(ctx, 984, 315, 7, 26, 2, '#D99B4E', style);
    drawStyledRect(ctx, 998, 310, 7, 31, 2, '#C86D5B', style);
    // Open Laptop
    drawStyledRect(ctx, 780, 318, 128, 76, 8, '#D5D8D3', style);
    drawStyledRect(ctx, 790, 326, 108, 58, 4, '#EBF2F5', style);

    // Flying spiral notebook pages & pens while rummaging!
    for (let i = 0; i < 6; i++) {
      const px = 470 + Math.sin(t * 3.4 + i * 1.5) * 155 + i * 38;
      const py = 235 + Math.cos(t * 4.2 + i * 1.2) * 55 + (i % 2) * 32;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.sin(t * 5 + i) * 0.45);
      drawStyledRect(ctx, -26, -18, 52, 36, 4, '#FCFBF6', style);
      ctx.strokeStyle = '#9BA8B4';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-18, -6);
      ctx.lineTo(18, -6);
      ctx.moveTo(-18, 4);
      ctx.lineTo(12, 4);
      ctx.stroke();
      ctx.restore();
    }
  } else if (location === 'hallway' || location === 'classroom') {
    if (location === 'classroom') {
      // Framed Green Chalkboard with chalk tray & diagram
      drawStyledRect(ctx, 310, 88, 660, 265, 14, '#325144', style, p.wood, 6);
      drawStyledRect(ctx, 300, 344, 680, 18, 6, p.wood, style);
      // Chalk writing & diagram
      ctx.strokeStyle = 'rgba(246, 248, 243, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(365, 155);
      ctx.lineTo(630, 155);
      ctx.moveTo(365, 195);
      ctx.lineTo(545, 195);
      ctx.moveTo(365, 245);
      ctx.lineTo(485, 245);
      // Small graph on chalkboard
      ctx.moveTo(730, 285);
      ctx.lineTo(730, 145);
      ctx.lineTo(900, 285);
      ctx.stroke();

      // Wall Clock above door
      ctx.beginPath();
      ctx.arc(1075, 145, 40, 0, Math.PI * 2);
      ctx.fillStyle = '#FAF8F2';
      ctx.fill();
      ctx.strokeStyle = '#3B3935';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(1075, 145);
      ctx.lineTo(1075, 120);
      ctx.moveTo(1075, 145);
      ctx.lineTo(1095, 152);
      ctx.stroke();

      // Student desks & chairs in foreground/midground
      for (const dx of [120, 1020]) {
        drawStyledRect(ctx, dx, 415, 145, 22, 6, p.wood, style);
        drawStyledRect(ctx, dx + 18, 437, 16, 95, 4, '#6E7470', style);
        drawStyledRect(ctx, dx + 110, 437, 16, 95, 4, '#6E7470', style);
      }
    } else {
      // Corridor Lockers, Cork Notice Board, Tall Windows & Double Wooden Doors
      for (let i = 0; i < 4; i++) {
        const lx = 75 + i * 74;
        drawStyledRect(ctx, lx, 140, 68, 345, 8, '#97AEA1', style);
        // Locker vents
        ctx.strokeStyle = '#566A5E';
        ctx.lineWidth = 2;
        for (let v = 0; v < 3; v++) {
          ctx.beginPath();
          ctx.moveTo(lx + 16, 172 + v * 9);
          ctx.lineTo(lx + 52, 172 + v * 9);
          ctx.stroke();
        }
      }
      // Cork board with pinned flyers
      drawStyledRect(ctx, 410, 125, 210, 150, 10, '#CFA67C', style, p.wood, 4);
      drawStyledRect(ctx, 432, 145, 65, 52, 4, '#FBF9F2', style);
      drawStyledRect(ctx, 514, 154, 78, 64, 4, '#F5E2B8', style);
      drawStyledRect(ctx, 455, 212, 85, 46, 4, '#DCE9E2', style);

      // Tall Window
      drawStyledRect(ctx, 660, 95, 170, 260, 10, p.sky, style, p.wood, 4);
      // Lecture Hall Double Doors
      drawStyledRect(ctx, 880, 120, 240, 375, 10, p.wood, style);
      drawStyledRect(ctx, 902, 148, 86, 120, 6, p.sky, style);
      drawStyledRect(ctx, 1012, 148, 86, 120, 6, p.sky, style);
      // Potted Ficus Plant
      drawStyledRect(ctx, 1145, 420, 64, 72, 10, '#C78A6A', style);
      ctx.fillStyle = '#6A8E6E';
      ctx.beginPath();
      ctx.arc(1177, 385, 42, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (location === 'courtyard') {
    // Distant university clock tower & arch
    drawStyledRect(ctx, 550, 90, 180, 220, 10, '#D7CEBE', style);
    drawStyledRect(ctx, 460, 200, 360, 290, 16, '#CEC4B2', style);
    ctx.beginPath();
    ctx.arc(640, 350, 95, Math.PI, 0);
    ctx.fillStyle = p.sky;
    ctx.fill();
    // Clock on tower
    ctx.beginPath();
    ctx.arc(640, 165, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#FAF8F2';
    ctx.fill();
    ctx.strokeStyle = '#565048';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Lush layered trees
    for (const tx of [165, 1105]) {
      drawStyledRect(ctx, tx - 20, 285, 40, 215, 8, p.wood, style);
      for (const [ox, oy, rad, col] of [
        [0, 245, 88, '#6F9373'],
        [-45, 265, 58, '#80A383'],
        [48, 262, 62, '#628566'],
      ] as const) {
        ctx.beginPath();
        ctx.arc(tx + ox + Math.sin(t * 1.4) * 4, oy, rad, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
      }
    }
    // Campus bench
    drawStyledRect(ctx, 840, 420, 165, 18, 6, p.wood, style);
    drawStyledRect(ctx, 840, 452, 165, 18, 6, p.wood, style);
  } else {
    // Library / Cafe warm wood shelves, arched windows & cafe counter
    drawStyledRect(ctx, 115, 105, 340, 325, 12, p.wood, style);
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 8; i++) {
        drawStyledRect(
          ctx,
          136 + i * 38,
          135 + row * 125,
          30,
          92,
          4,
          ['#5B8273', '#D49B54', '#728CA3', '#C97B63'][i % 4],
          style
        );
      }
    }
    drawStyledRect(ctx, 785, 95, 355, 235, 14, p.sky, style, p.wood, 5);
    drawStyledRect(ctx, 470, 415, 410, 28, 8, p.wood, style);
    // Steaming coffee cup
    drawStyledRect(ctx, 645, 372, 42, 43, 8, '#FAF8F2', style);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(662, 362);
    ctx.quadraticCurveTo(654 + Math.sin(t * 4) * 6, 342, 668, 326);
    ctx.stroke();
  }

  ctx.restore();
}

interface DrawCharacterOptions {
  x: number;
  y: number;
  scale?: number;
  facing: 1 | -1 | 0;
  hairColor: string;
  topColor: string;
  bottomColor: string;
  bagColor?: string;
  action: string;
  emotion: string;
  isSpeaking: boolean;
  isFriend?: boolean;
  style: AnimationStyle;
  t: number;
}

function drawCharacter(ctx: CanvasRenderingContext2D, opts: DrawCharacterOptions) {
  const {
    x,
    y,
    scale = 1,
    facing,
    hairColor,
    topColor,
    bottomColor,
    bagColor,
    action,
    emotion,
    isSpeaking,
    isFriend = false,
    style,
    t,
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  let bobY = Math.sin(t * 3.5) * 3;
  let tilt = 0;
  let legSwing = 0;
  let armRaise = 0;

  if (action === 'running_rush') {
    bobY = Math.abs(Math.sin(t * 11)) * -14;
    tilt = 0.15 * (facing || 1);
    legSwing = Math.sin(t * 11) * 0.58;
    armRaise = Math.cos(t * 11) * 0.52;
  } else if (action === 'wake_up_panic') {
    bobY = Math.abs(Math.sin(t * 9)) * -15;
    tilt = Math.sin(t * 14) * 0.06;
    armRaise = -0.92 + Math.sin(t * 12) * 0.25;
  } else if (action === 'search_backpack') {
    bobY = Math.sin(t * 8) * 5;
    tilt = 0.16;
    armRaise = -0.45 + Math.sin(t * 14) * 0.48;
  } else if (action === 'freeze_shock') {
    bobY = 0;
    tilt = 0;
    armRaise = -0.22;
  } else if (action === 'laughing') {
    bobY = Math.abs(Math.sin(t * 8)) * -7;
    tilt = -0.05;
    armRaise = -0.35;
  } else if (action === 'walking_relaxed' || action === 'walking_campus') {
    bobY = Math.abs(Math.sin(t * 5)) * -4;
    legSwing = Math.sin(t * 5) * 0.28;
  } else if (action === 'waving') {
    armRaise = -1.25 + Math.sin(t * 8) * 0.35;
  } else if (action === 'talking_animated' && isSpeaking) {
    armRaise = -0.5 + Math.sin(t * 9) * 0.2;
  }

  // Ground shadow
  ctx.save();
  ctx.fillStyle = 'rgba(26, 32, 29, 0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 134, 52, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.translate(0, bobY);
  ctx.rotate(tilt);

  // Detailed multi-pocket backpack (or tote bag for friend)
  if (bagColor && !isFriend) {
    const bx = facing >= 0 ? -50 : 14;
    drawStyledRect(ctx, bx, -26, 38, 68, 14, bagColor, style);
    drawStyledRect(ctx, bx + 6, 4, 26, 26, 8, adjustHex(bagColor, -18), style);
    // Backpack strap over shoulder
    drawStyledRect(ctx, facing >= 0 ? -18 : 6, -34, 12, 62, 6, adjustHex(bagColor, -34), style);
  } else if (isFriend) {
    // Canvas shoulder tote bag
    drawStyledRect(ctx, 18, 12, 34, 44, 6, '#F2EDE2', style);
    ctx.strokeStyle = '#D5CCB9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24, 12);
    ctx.lineTo(24, -18);
    ctx.moveTo(42, 12);
    ctx.lineTo(42, -18);
    ctx.stroke();
  }

  // Articulated Legs + Detailed Sneakers
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 15, 52);
    ctx.rotate(side * legSwing);
    drawStyledRect(ctx, -11, 0, 22, 68, 10, bottomColor, style);
    // Rolled cuff
    drawStyledRect(ctx, -12, 56, 24, 8, 3, adjustHex(bottomColor, 18), style);
    // Sneaker body + white sole + laces
    drawStyledRect(ctx, -13, 62, 29, 15, 7, '#F6F3EC', style);
    drawStyledRect(ctx, -13, 72, 29, 5, 3, '#DCD7CB', style);
    ctx.strokeStyle = '#8B877E';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-2, 65);
    ctx.lineTo(7, 65);
    ctx.moveTo(-2, 68);
    ctx.lineTo(7, 68);
    ctx.stroke();
    ctx.restore();
  }

  // Torso (Hoodie with pocket & hood collar, OR cardigan with collar & buttons)
  drawStyledRect(ctx, -35, -36, 70, 94, 22, topColor, style);
  if (!isFriend) {
    // Hoodie collar fold
    drawStyledRect(ctx, -22, -40, 44, 16, 8, adjustHex(topColor, -14), style);
    // Kangaroo pocket
    drawStyledRect(ctx, -22, 18, 44, 26, 10, adjustHex(topColor, -16), style);
    // Ribbed hem
    drawStyledRect(ctx, -34, 48, 68, 10, 5, adjustHex(topColor, -22), style);
    // Drawstrings
    ctx.strokeStyle = '#EFECE4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-9, -26);
    ctx.lineTo(-9, 2);
    ctx.moveTo(9, -26);
    ctx.lineTo(9, 2);
    ctx.stroke();
  } else {
    // White shirt collar + cardigan placket + buttons
    drawStyledRect(ctx, -14, -38, 28, 14, 4, '#FAF8F4', style);
    ctx.strokeStyle = adjustHex(topColor, -28);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(0, 54);
    ctx.stroke();
    for (const by of [-8, 12, 32]) {
      ctx.beginPath();
      ctx.arc(0, by, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#F7F3EA';
      ctx.fill();
    }
  }

  // Articulated Arms + Cuffs + Hands
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 35, -24);
    const angle = side === 1 ? armRaise : -armRaise * 0.45;
    ctx.rotate(angle);
    drawStyledRect(ctx, -10, 0, 20, 54, 10, topColor, style);
    drawStyledRect(ctx, -10, 44, 20, 10, 4, adjustHex(topColor, -18), style);
    // Hand & thumb detail
    ctx.beginPath();
    ctx.arc(0, 59, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#F6D6BF';
    ctx.fill();
    if (style === '2d') {
      ctx.strokeStyle = '#2A2724';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Neck & Head
  drawStyledRect(ctx, -10, -52, 20, 22, 6, '#EDC7AC', style);
  ctx.save();
  ctx.translate(0, -86);

  // Friend back hair volume
  if (isFriend) {
    drawStyledRect(ctx, -40, -30, 80, 82, 30, hairColor, style);
  }

  // Ears
  for (const side of [-1, 1]) {
    drawStyledRect(ctx, side * 32 - 5, -6, 10, 16, 5, '#F2CCB1', style);
  }

  // Face oval
  drawStyledRect(ctx, -34, -34, 68, 70, 32, '#F8DAC4', style);

  // Detailed layered hair + bangs + subtle highlight
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, -12, 36, Math.PI, 0);
  ctx.lineTo(36, 0);
  ctx.quadraticCurveTo(22, -14, 10, -3);
  ctx.quadraticCurveTo(0, -18, -10, -3);
  ctx.quadraticCurveTo(-22, -16, -36, 0);
  ctx.closePath();
  ctx.fillStyle = hairColor;
  ctx.fill();
  if (style === '2d' || style === 'watercolor') {
    ctx.strokeStyle = '#2A2724';
    ctx.lineWidth = style === '2d' ? 2.5 : 1.5;
    ctx.stroke();
  }
  // Hair highlight arc
  ctx.strokeStyle = adjustHex(hairColor, 42);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-4, -22, 18, Math.PI * 1.15, Math.PI * 1.75);
  ctx.stroke();
  ctx.restore();

  // Facial Features
  const eyeShiftX = facing === 0 ? 0 : facing * 5;
  const blink = Math.sin(t * 2.1) > 0.97;
  const shocked = emotion === 'panicked' || emotion === 'shocked' || emotion === 'frantic';

  for (const side of [-1, 1]) {
    const ex = side * 13 + eyeShiftX;
    const ey = 0;

    if (emotion === 'relieved' || emotion === 'happy' || action === 'laughing') {
      ctx.strokeStyle = '#2A2724';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(ex, ey + 2, 6, Math.PI, 0);
      ctx.stroke();
    } else if (blink) {
      ctx.strokeStyle = '#2A2724';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(ex - 6, ey);
      ctx.lineTo(ex + 6, ey);
      ctx.stroke();
    } else {
      // Sclera & iris
      ctx.beginPath();
      ctx.arc(ex, ey, shocked ? 6.5 : 5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex, ey, shocked ? 4.4 : 4, 0, Math.PI * 2);
      ctx.fillStyle = '#2B2420';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex - 1.5, ey - 1.6, 1.6, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }

    // Eyebrows
    ctx.strokeStyle = hairColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const browSlope = shocked ? side * -3.5 : 0;
    ctx.moveTo(ex - 7, -11 + browSlope);
    ctx.lineTo(ex + 7, -11 - browSlope);
    ctx.stroke();
  }

  // Subtle nose bridge hint
  ctx.strokeStyle = '#DCAC8E';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(eyeShiftX, 5);
  ctx.lineTo(eyeShiftX + (facing === 0 ? 2 : facing * 3), 10);
  ctx.stroke();

  // Warm cheek blush
  if (emotion === 'embarrassed' || emotion === 'happy' || isFriend) {
    ctx.fillStyle = 'rgba(224, 118, 102, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-18 + eyeShiftX, 11, 7, 3.8, 0, 0, Math.PI * 2);
    ctx.ellipse(18 + eyeShiftX, 11, 7, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive Mouth (synced to isSpeaking)
  const mouthX = eyeShiftX;
  const mouthY = 19;
  ctx.fillStyle = '#B85B52';
  ctx.strokeStyle = '#2A2724';
  ctx.lineWidth = 2.2;
  if (isSpeaking) {
    const openH = 4.5 + Math.abs(Math.sin(t * 24)) * 6.5;
    ctx.beginPath();
    ctx.ellipse(mouthX, mouthY, 6.5, openH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (shocked) {
    ctx.beginPath();
    ctx.ellipse(mouthX, mouthY + 1, 5.5, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (emotion === 'happy' || emotion === 'relieved' || action === 'laughing') {
    ctx.beginPath();
    ctx.arc(mouthX, mouthY - 2, 8, 0.1, Math.PI - 0.1);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(mouthX - 6, mouthY);
    ctx.lineTo(mouthX + 6, mouthY);
    ctx.stroke();
  }

  // Sweat drop / Shock lines
  if (shocked) {
    ctx.fillStyle = '#89C4E1';
    ctx.beginPath();
    ctx.moveTo(30, -24);
    ctx.quadraticCurveTo(38, -11, 30, -6);
    ctx.quadraticCurveTo(22, -11, 30, -24);
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}

function drawStyleOverlay(ctx: CanvasRenderingContext2D, style: AnimationStyle, t: number) {
  const W = CANVAS_WIDTH;
  const H = CANVAS_HEIGHT;

  if (style === 'watercolor') {
    ctx.save();
    ctx.strokeStyle = 'rgba(246, 243, 234, 0.92)';
    ctx.lineWidth = 24;
    ctx.strokeRect(12, 12, W - 24, H - 24);
    ctx.restore();
  } else if (style === 'clay') {
    const vig = ctx.createRadialGradient(W / 2, H / 2, W * 0.28, W / 2, H / 2, W * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(32, 24, 18, 0.24)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  } else if (style === 'live-action') {
    const flare = ctx.createRadialGradient(W * 0.82, H * 0.14, 10, W * 0.82, H * 0.14, 360);
    flare.addColorStop(0, 'rgba(255, 236, 188, 0.26)');
    flare.addColorStop(1, 'rgba(255, 236, 188, 0)');
    ctx.fillStyle = flare;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    for (let i = 0; i < 8; i++) {
      const rx = ((Math.sin(t * 7 + i * 31) + 1) * 0.5) * W;
      const ry = ((Math.cos(t * 5 + i * 19) + 1) * 0.5) * H;
      ctx.fillRect(rx, ry, 2, 2);
    }
  }
}

function drawBurnedInSubtitles(ctx: CanvasRenderingContext2D, lines: string[]) {
  if (lines.length === 0) return;

  const W = CANVAS_WIDTH;
  const H = CANVAS_HEIGHT;

  // Dedicated subtle dark bottom gradient scrim for rock-solid white bold legibility
  const scrim = ctx.createLinearGradient(0, H - 170, 0, H);
  scrim.addColorStop(0, 'rgba(12, 18, 16, 0)');
  scrim.addColorStop(0.45, 'rgba(12, 18, 16, 0.58)');
  scrim.addColorStop(1, 'rgba(12, 18, 16, 0.82)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, H - 170, W, 170);

  ctx.save();
  ctx.font = '700 34px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const visibleLines = lines.slice(0, 2); // Strictly max 2 lines
  const lineHeight = 44;
  const baseY = visibleLines.length === 2 ? H - 84 : H - 44;

  visibleLines.forEach((line, idx) => {
    const y = baseY + idx * lineHeight;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(12, 16, 14, 0.92)';
    ctx.lineWidth = 7;
    ctx.strokeText(line, W / 2, y);

    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(line, W / 2, y);
  });

  ctx.restore();
}

export function drawCreditSlate(ctx: CanvasRenderingContext2D, writerName: string) {
  const W = CANVAS_WIDTH;
  const H = CANVAS_HEIGHT;
  ctx.fillStyle = '#1E2A26';
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#E8EDE8';
  ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Running Late', W / 2, H / 2 - 24);

  ctx.fillStyle = '#B7C7BF';
  ctx.font = '500 24px "DM Sans", sans-serif';
  ctx.fillText(`Made with Google AI Studio · Script by ${writerName || 'Choi Yun Hwa'}`, W / 2, H / 2 + 28);
}

export function renderClipFrame({
  ctx,
  timeSec,
  beats,
  scene,
  activeCue,
  writerName = 'Choi Yun Hwa',
  showCreditSlate = false,
}: RenderFrameParams) {
  if (showCreditSlate || timeSec > 30) {
    drawCreditSlate(ctx, writerName);
    return;
  }

  const beat =
    beats.find((b) => timeSec >= b.startSec && timeSec < b.endSec) ||
    beats[beats.length - 1];
  if (!beat) return;

  const t = quantizeTime(timeSec, scene.style);
  const beatLocalProgress = Math.max(
    0,
    Math.min(1, (t - beat.startSec) / Math.max(1, beat.endSec - beat.startSec))
  );

  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.save();

  const cam = beat.visualCues.cameraMotion;
  let camScale = 1;
  let camX = 0;
  let camY = 0;
  if (cam === 'zoom_in') {
    camScale = 1 + beatLocalProgress * 0.06;
  } else if (cam === 'pull_back') {
    camScale = 1.07 - beatLocalProgress * 0.07;
  } else if (cam === 'pan_right') {
    camX = -beatLocalProgress * 28;
    camScale = 1.04;
  } else if (cam === 'pan_left') {
    camX = beatLocalProgress * 28;
    camScale = 1.04;
  } else if (cam === 'shake_light') {
    camX = Math.sin(t * 28) * 3.5;
    camY = Math.cos(t * 24) * 2.5;
  }

  ctx.translate(CANVAS_WIDTH / 2 + camX, CANVAS_HEIGHT / 2 + camY);
  ctx.scale(camScale, camScale);
  ctx.translate(-CANVAS_WIDTH / 2, -CANVAS_HEIGHT / 2);

  // 1. Rich Detailed Environment
  drawEnvironment(ctx, beat.visualCues.location, scene.style, t);

  // 2. Consistent Detailed Characters
  const look: CharacterLook = scene.characterLook;
  const speakingMain = activeCue?.speaker === 'main';
  const speakingFriend = activeCue?.speaker === 'friend';

  let mainX = 460;
  const mainY = 466;
  let mainFacing: 1 | -1 | 0 = 1;

  if (beat.visualCues.mainAction === 'running_rush') {
    mainX = 270 + beatLocalProgress * 320;
    mainFacing = 1;
  } else if (beat.visualCues.mainAction === 'freeze_shock') {
    mainX = 460;
    mainFacing = beatLocalProgress > 0.35 ? 0 : 1;
  } else if (!beat.visualCues.friendPresent) {
    mainX = 635;
    mainFacing = beat.visualCues.mainAction === 'wake_up_panic' ? 0 : 1;
  }

  if (beat.visualCues.friendPresent) {
    const friendX = beat.visualCues.mainAction === 'running_rush' ? 885 : 815;
    drawCharacter(ctx, {
      x: friendX,
      y: 468,
      scale: 1.06,
      facing: -1,
      hairColor: look.friendHairColor,
      topColor: look.friendTopColor,
      bottomColor: look.friendBottomColor,
      action: beat.visualCues.friendAction,
      emotion: beat.visualCues.friendAction === 'laughing' ? 'happy' : 'relieved',
      isSpeaking: speakingFriend,
      isFriend: true,
      style: scene.style,
      t,
    });
  }

  drawCharacter(ctx, {
    x: mainX,
    y: mainY,
    scale: 1.09,
    facing: mainFacing,
    hairColor: look.mainHairColor,
    topColor: look.mainTopColor,
    bottomColor: look.mainBottomColor,
    bagColor: look.mainBagColor,
    action: beat.visualCues.mainAction,
    emotion: beat.visualCues.mainEmotion,
    isSpeaking: speakingMain,
    isFriend: false,
    style: scene.style,
    t,
  });

  if (scene.style === '2d' && beat.visualCues.mainAction === 'running_rush') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const ly = 160 + i * 85;
      const lx = (t * 900 + i * 210) % 1280;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - 135, ly);
      ctx.stroke();
    }
  }

  ctx.restore();

  // 3. Style overlay
  drawStyleOverlay(ctx, scene.style, t);

  // 4. Burned-in English subtitles at the bottom (white bold, max 2 lines)
  if (activeCue) {
    drawBurnedInSubtitles(ctx, activeCue.lines);
  }
}
