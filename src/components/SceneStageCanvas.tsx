import { useEffect, useRef } from 'react';
import type { CharacterMood, EnvironmentType, ScenePlan } from '../types/studio';

interface SceneStageCanvasProps {
  scene: ScenePlan;
  localProgress?: number; // 0..1 within scene
  isPlaying?: boolean;
  showSafeZoneGuides?: boolean;
  className?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawEnvironment(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  env: EnvironmentType,
  signs: string[],
  t: number,
) {
  // Sky / Backdrop
  if (env === 'bedroom' || env === 'bank_phone') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#131927');
    grad.addColorStop(1, '#262e3d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // City window on left
    ctx.fillStyle = '#0e1624';
    ctx.strokeStyle = '#0b0f17';
    ctx.lineWidth = 4;
    ctx.fillRect(w * 0.08, h * 0.16, w * 0.22, h * 0.36);
    ctx.strokeRect(w * 0.08, h * 0.16, w * 0.22, h * 0.36);
    // City glow dots
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#60a5fa';
      ctx.fillRect(w * (0.1 + i * 0.03), h * (0.28 + (i % 3) * 0.05), w * 0.015, h * 0.08);
    }

    // Bed headboard on right
    ctx.fillStyle = '#536278';
    drawRoundedRect(ctx, w * 0.44, h * 0.34, w * 0.48, h * 0.42, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    drawRoundedRect(ctx, w * 0.48, h * 0.43, w * 0.18, h * 0.11, 10);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, w * 0.69, h * 0.43, w * 0.18, h * 0.11, 10);
    ctx.fill();
    ctx.stroke();

    if (env === 'bank_phone') {
      // Dark spotlight overlay + large Smartphone in center
      ctx.fillStyle = 'rgba(8, 12, 20, 0.68)';
      ctx.fillRect(0, 0, w, h);

      const px = w * 0.39;
      const py = h * 0.12;
      const pw = w * 0.22;
      const ph = h * 0.68;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 5;
      drawRoundedRect(ctx, px, py, pw, ph, 24);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1e293b';
      drawRoundedRect(ctx, px + 10, py + 12, pw - 20, ph - 24, 16);
      ctx.fill();

      ctx.fillStyle = '#94a3b8';
      ctx.font = `600 ${Math.round(h * 0.024)}px Cairo, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('الرصيد المتاح', px + pw / 2, py + ph * 0.24);

      ctx.fillStyle = '#f8fafc';
      ctx.font = `800 ${Math.round(h * 0.058)}px "IBM Plex Mono", monospace`;
      ctx.fillText('$100.00', px + pw / 2, py + ph * 0.38);

      ctx.fillStyle = '#10b981';
      drawRoundedRect(ctx, px + pw * 0.18, py + ph * 0.46, pw * 0.64, ph * 0.08, 99);
      ctx.fill();
      ctx.fillStyle = '#042217';
      ctx.font = `700 ${Math.round(h * 0.022)}px Cairo, sans-serif`;
      ctx.fillText('انتهت مهلة العرض', px + pw / 2, py + ph * 0.515);
    }
    return;
  }

  if (env === 'office') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#c7e3f7');
    grad.addColorStop(1, '#e2eef8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Window mullions + city towers
    ctx.fillStyle = '#94b8d4';
    ctx.fillRect(w * 0.05, h * 0.25, w * 0.1, h * 0.45);
    ctx.fillRect(w * 0.82, h * 0.2, w * 0.12, h * 0.5);

    // Office wall & desk
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, h * 0.58, w, h * 0.42);
    ctx.strokeStyle = '#0b0f17';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, h * 0.58, w, h * 0.42);

    // Monitors
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(w * 0.12, h * 0.42, w * 0.14, h * 0.16);
    ctx.strokeRect(w * 0.12, h * 0.42, w * 0.14, h * 0.16);
    ctx.fillRect(w * 0.72, h * 0.42, w * 0.14, h * 0.16);
    ctx.strokeRect(w * 0.72, h * 0.42, w * 0.14, h * 0.16);

    // Trash bin on right
    ctx.fillStyle = '#64748b';
    drawRoundedRect(ctx, w * 0.77, h * 0.62, w * 0.12, h * 0.22, 10);
    ctx.fill();
    ctx.stroke();

    // Flying white papers
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(w * (0.62 + i * 0.04), h * (0.28 + Math.sin(t * 4 + i) * 0.04));
      ctx.rotate((i - 1.5) * 0.25);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-18, -22, 36, 44);
      ctx.strokeRect(-18, -22, 36, 44);
      ctx.restore();
    }
    return;
  }

  if (env === 'mall') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#fef3c7');
    grad.addColorStop(1, '#f5e1c0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Upper mall shops
    const colors = ['#ec4899', '#d97706', '#0d9488'];
    for (let i = 0; i < 3; i++) {
      const sx = w * (0.06 + i * 0.31);
      ctx.fillStyle = '#fffbeb';
      ctx.strokeStyle = '#0b0f17';
      ctx.lineWidth = 4;
      ctx.fillRect(sx, h * 0.18, w * 0.27, h * 0.44);
      ctx.strokeRect(sx, h * 0.18, w * 0.27, h * 0.44);

      ctx.fillStyle = colors[i];
      ctx.fillRect(sx, h * 0.12, w * 0.27, h * 0.09);
      ctx.strokeRect(sx, h * 0.12, w * 0.27, h * 0.09);

      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${Math.round(h * 0.036)}px Cairo, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(signs[i] || (i === 1 ? 'مجوهرات' : 'عطور'), sx + w * 0.135, h * 0.18);
    }

    // Polished mall floor
    ctx.fillStyle = '#e7d5be';
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
    return;
  }

  // City street / grocery / split_stage
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.6);
  skyGrad.addColorStop(0, '#60a5fa');
  skyGrad.addColorStop(1, '#bae6fd');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Skyline buildings
  const bldgColors = ['#fde68a', '#bae6fd', '#fed7aa', '#a7f3d0', '#fbcfe8'];
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = bldgColors[i % bldgColors.length];
    ctx.strokeStyle = '#0b0f17';
    ctx.lineWidth = 3;
    const bx = w * (i * 0.15);
    const bh = h * (0.28 + (i % 3) * 0.08);
    ctx.fillRect(bx, h * 0.42 - bh, w * 0.13, bh);
    ctx.strokeRect(bx, h * 0.42 - bh, w * 0.13, bh);
  }

  // Sidewalk
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, h * 0.66, w, h * 0.34);

  // Three colorful Arabic shopfronts
  const signColors = ['#dc2626', '#f59e0b', '#10b981'];
  const defaultSigns = ['شاورما الحي', 'مخبز الحارة', 'بقالة السعادة'];
  for (let i = 0; i < 3; i++) {
    const sx = w * (0.04 + i * 0.315);
    ctx.fillStyle = i === 1 ? '#fef9c3' : '#e2e8f0';
    ctx.strokeStyle = '#0b0f17';
    ctx.lineWidth = 4;
    ctx.fillRect(sx, h * 0.36, w * 0.29, h * 0.32);
    ctx.strokeRect(sx, h * 0.36, w * 0.29, h * 0.32);

    ctx.fillStyle = signColors[i % signColors.length];
    ctx.fillRect(sx, h * 0.26, w * 0.29, h * 0.1);
    ctx.strokeRect(sx, h * 0.26, w * 0.29, h * 0.1);

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(h * 0.036)}px Cairo, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(signs[i] || defaultSigns[i], sx + w * 0.145, h * 0.325);
  }
}

function drawCartoonCharacter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  mood: CharacterMood,
  env: EnvironmentType,
  t: number,
  isPlaying: boolean,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const bob = isPlaying ? Math.sin(t * 5) * 4 : 0;
  ctx.translate(0, bob);

  const outline = '#0b0f17';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Shirt / Outfit based on environment
  const shirtColor =
    env === 'office'
      ? '#1e293b'
      : env === 'grocery'
        ? '#16a34a'
        : env === 'mall'
          ? '#f97316'
          : '#2563eb';

  // Body
  ctx.fillStyle = shirtColor;
  drawRoundedRect(ctx, -62, 42, 124, 150, 28);
  ctx.fill();
  ctx.stroke();

  if (env === 'office') {
    // White shirt V & red tie
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-24, 42);
    ctx.lineTo(0, 105);
    ctx.lineTo(24, 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-8, 56);
    ctx.lineTo(8, 56);
    ctx.lineTo(10, 125);
    ctx.lineTo(0, 140);
    ctx.lineTo(-10, 125);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Waving Arms
  const waveAngle = isPlaying ? Math.sin(t * 6) * 0.22 : 0.08;
  ctx.save();
  ctx.translate(-58, 72);
  ctx.rotate(-0.4 + waveAngle);
  ctx.fillStyle = shirtColor;
  drawRoundedRect(ctx, -20, -10, 28, 78, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e2a778';
  ctx.beginPath();
  ctx.arc(-6, 72, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(58, 72);
  ctx.rotate(0.4 - waveAngle);
  ctx.fillStyle = shirtColor;
  drawRoundedRect(ctx, -8, -10, 28, 78, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e2a778';
  ctx.beginPath();
  ctx.arc(6, 72, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Neck & Head
  ctx.fillStyle = '#d49566';
  ctx.fillRect(-16, 18, 32, 30);
  ctx.strokeRect(-16, 18, 32, 30);

  // Ears
  ctx.fillStyle = '#e2a778';
  ctx.beginPath();
  ctx.arc(-58, -38, 14, 0, Math.PI * 2);
  ctx.arc(58, -38, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = '#eab388';
  drawRoundedRect(ctx, -56, -110, 112, 134, 48);
  ctx.fill();
  ctx.stroke();

  // Hair
  ctx.fillStyle = env === 'office' ? '#475569' : '#1e1b18';
  ctx.beginPath();
  ctx.arc(0, -88, 56, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eyes (with blink)
  const blink = Math.sin(t * 2.3) > 0.96;
  [-21, 21].forEach((ex) => {
    if (blink) {
      ctx.beginPath();
      ctx.moveTo(ex - 11, -46);
      ctx.lineTo(ex + 11, -46);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, -46, 12, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0b0f17';
      ctx.beginPath();
      ctx.arc(ex, -45, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Eyebrows
  ctx.lineWidth = 4;
  ctx.beginPath();
  const browLift = mood === 'shocked' ? -8 : mood === 'sad' ? 4 : -2;
  ctx.moveTo(-33, -68 + browLift);
  ctx.lineTo(-10, -70 + browLift);
  ctx.moveTo(10, -70 + browLift);
  ctx.lineTo(33, -68 + browLift);
  ctx.stroke();

  // Mouth
  ctx.lineWidth = 4;
  if (mood === 'happy' || mood === 'smug') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -12, 22, 0.1, Math.PI - 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (mood === 'shocked') {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(0, -6, 14, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-16, -6);
    ctx.quadraticCurveTo(0, mood === 'sad' ? -16 : -2, 16, -6);
    ctx.stroke();
  }

  ctx.restore();
}

function drawMoneyParticles(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  for (let i = 0; i < 14; i++) {
    const px = ((i * 137 + t * 40) % (w * 1.1)) - w * 0.05;
    const py = ((i * 89 + t * 180) % (h * 1.1)) - h * 0.05;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(t * 1.5 + i);
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#0b0f17';
    ctx.lineWidth = 2.5;
    ctx.fillRect(-16, -9, 32, 18);
    ctx.strokeRect(-16, -9, 32, 18);
    ctx.fillStyle = '#dcfce7';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('$', 0, 4);
    ctx.restore();
  }
}

export function drawCartoonScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: ScenePlan,
  localProgress = 0.5,
  isPlaying = false,
  showSafeZoneGuides = false,
) {
  const dur = Math.max(1, scene.end - scene.start);
  const t = localProgress * dur;

  ctx.clearRect(0, 0, w, h);

  // Apply Camera Motion
  ctx.save();
  let scale = 1;
  let tx = 0;
  if (scene.cameraMotion === 'zoom_in') {
    scale = 1 + localProgress * 0.08;
  } else if (scene.cameraMotion === 'zoom_out') {
    scale = 1.08 - localProgress * 0.08;
  } else if (scene.cameraMotion === 'pan_left') {
    scale = 1.06;
    tx = -localProgress * w * 0.03;
  } else if (scene.cameraMotion === 'pan_right') {
    scale = 1.06;
    tx = localProgress * w * 0.03;
  }

  ctx.translate(w / 2 + tx, h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-w / 2, -h / 2);

  if (scene.cameraMotion === 'split_3way' || scene.environment === 'split_stage') {
    drawEnvironment(ctx, w, h, 'city_street', scene.shopSigns, t);
    // Diagonal comic dividers
    ctx.strokeStyle = '#0b0f17';
    ctx.lineWidth = Math.max(6, w * 0.006);
    ctx.beginPath();
    ctx.moveTo(w * 0.36, 0);
    ctx.lineTo(w * 0.31, h);
    ctx.moveTo(w * 0.69, 0);
    ctx.lineTo(w * 0.64, h);
    ctx.stroke();

    drawCartoonCharacter(ctx, w * 0.18, h * 0.56, (h / 1080) * 1.15, 'happy', 'mall', t, isPlaying);
    drawCartoonCharacter(ctx, w * 0.5, h * 0.56, (h / 1080) * 1.25, 'happy', 'grocery', t + 0.5, isPlaying);
    drawCartoonCharacter(ctx, w * 0.82, h * 0.56, (h / 1080) * 1.15, 'smug', 'office', t + 1.0, isPlaying);
  } else {
    drawEnvironment(ctx, w, h, scene.environment, scene.shopSigns, t);
    if (scene.environment !== 'bank_phone') {
      drawCartoonCharacter(
        ctx,
        w * 0.5,
        h * 0.58,
        (h / 1080) * 1.35,
        scene.characterMood,
        scene.environment,
        t,
        isPlaying,
      );
    }
  }

  if (scene.particles === 'money') {
    drawMoneyParticles(ctx, w, h, t);
  } else if (scene.particles === 'sparkles') {
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(((i * 173 + t * 50) % w), ((i * 97 + t * 70) % (h * 0.75)), 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  // Floating Character Tag (Safe-Zone respected)
  if (scene.characterName && scene.cameraMotion !== 'split_3way') {
    const tagW = w * 0.14;
    const tagH = h * 0.068;
    const tagX = w * 0.24;
    const tagY = h * 0.43;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, tagX, tagY, tagW, tagH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(h * 0.025)}px Cairo, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(scene.characterName, tagX + tagW / 2, tagY + tagH * 0.48);
    if (scene.characterAge) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = `500 ${Math.round(h * 0.018)}px Cairo, sans-serif`;
      ctx.fillText(scene.characterAge, tagX + tagW / 2, tagY + tagH * 0.82);
    }
  }

  // Callout Pop-In Banner / Bubble
  if (scene.calloutText) {
    const popAlpha = Math.min(1, localProgress * 3 + 0.8);
    ctx.save();
    ctx.globalAlpha = popAlpha;
    const isClosed = scene.calloutText.includes('مغلق');
    const bw = w * 0.22;
    const bh = h * 0.088;
    const bx = isClosed ? w * 0.56 : w * 0.39;
    const by = isClosed ? h * 0.44 : h * 0.115;

    ctx.fillStyle = isClosed ? '#dc2626' : '#facc15';
    ctx.strokeStyle = '#0b0f17';
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, bx, by, bw, bh, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isClosed ? '#ffffff' : '#0b0f17';
    ctx.font = `800 ${Math.round(h * 0.04)}px Cairo, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(scene.calloutText, bx + bw / 2, by + bh * 0.66);
    ctx.restore();
  }

  // Top-Left Live HUD Badge
  const hudText = `● مباشر | ${scene.hudLabel}`;
  ctx.font = `700 ${Math.round(h * 0.022)}px Cairo, sans-serif`;
  const hudMeasured = ctx.measureText(hudText).width;
  const hudW = Math.min(w * 0.42, hudMeasured + w * 0.045);
  ctx.fillStyle = 'rgba(11, 15, 23, 0.88)';
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, w * 0.024, h * 0.03, hudW, h * 0.054, 99);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.fillText(hudText, w * 0.042, h * 0.065);

  if (scene.hudCounter) {
    const cw = Math.min(w * 0.25, ctx.measureText(scene.hudCounter).width + w * 0.04);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
    ctx.strokeStyle = '#10b981';
    drawRoundedRect(ctx, w * 0.024, h * 0.095, cw, h * 0.046, 99);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#a7f3d0';
    ctx.fillText(scene.hudCounter, w * 0.036, h * 0.125);
  }

  // Top-Right Narrator Circular Frame
  const nr = h * 0.072;
  const nx = w - nr - w * 0.028;
  const ny = nr + h * 0.035;

  // Speaking pulse ring
  const pulse = isPlaying ? 4 + Math.sin(t * 10) * 3 : 0;
  ctx.beginPath();
  ctx.arc(nx, ny, nr + pulse, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(nx, ny, nr, 0, Math.PI * 2);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Simplified Narrator portrait inside circle
  ctx.fillStyle = '#e2a778';
  ctx.beginPath();
  ctx.arc(nx, ny - nr * 0.05, nr * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0b0f17';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Headphones arc
  ctx.beginPath();
  ctx.arc(nx, ny - nr * 0.08, nr * 0.52, Math.PI, Math.PI * 2);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Narrator pill tag below circle
  ctx.fillStyle = '#0b0f17';
  drawRoundedRect(ctx, nx - nr * 0.65, ny + nr * 0.64, nr * 1.3, nr * 0.42, 99);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 ${Math.round(h * 0.02)}px Cairo, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('الراوي', nx, ny + nr * 0.92);

  // Bottom Lower-Third Subtitle Box with Highlighted Yellow Keywords
  const boxW = w * 0.76;
  const boxH = h * 0.125;
  const boxX = (w - boxW) / 2;
  const boxY = h * 0.838;

  ctx.fillStyle = 'rgba(11, 15, 23, 0.9)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 16);
  ctx.fill();
  ctx.stroke();

  // Speaker badge above subtitle box
  ctx.fillStyle = '#926c15';
  drawRoundedRect(ctx, boxX + boxW - w * 0.095, boxY - h * 0.036, w * 0.082, h * 0.038, 8);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.font = `700 ${Math.round(h * 0.02)}px Cairo, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('الراوي', boxX + boxW - w * 0.054, boxY - h * 0.01);

  // Render RTL Arabic narration with yellow keywords
  const fontSize = Math.round(h * 0.033);
  ctx.font = `800 ${fontSize}px Cairo, sans-serif`;
  const words = scene.narration.split(/\s+/);
  const kwSet = new Set(scene.highlightedKeywords.map((k) => k.replace(/[،.!؟]/g, '')));
  const spaceW = ctx.measureText(' ').width;
  const totalTextW = words.reduce((acc, word) => acc + ctx.measureText(word).width + spaceW, 0);

  let cursorX = w / 2 + Math.min(boxW * 0.46, totalTextW / 2);
  ctx.textAlign = 'right';
  for (const word of words) {
    const cleanWord = word.replace(/[،.!؟]/g, '');
    const isHighlighted =
      kwSet.has(cleanWord) ||
      scene.highlightedKeywords.some((kw) => cleanWord.includes(kw) && kw.length >= 2);
    ctx.fillStyle = isHighlighted ? '#FACC15' : '#F8FAFC';
    ctx.fillText(word, cursorX, boxY + boxH * 0.62);
    cursorX -= ctx.measureText(word).width + spaceW;
  }

  // Optional Safe-Zone Overlay Guides (for Step 4 QA view)
  if (showSafeZoneGuides) {
    const m = (scene.safeZoneMarginPct || 6) / 100;
    ctx.save();
    ctx.strokeStyle = '#10b981';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.strokeRect(w * m, h * 0.11, w * (1 - m * 2), h * 0.68);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.06)';
    ctx.fillRect(w * m, h * 0.11, w * (1 - m * 2), h * 0.68);
    ctx.restore();
  }
}

export function captureScenePngBase64(
  scene: ScenePlan,
  width = 1280,
  height = 720,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  drawCartoonScene(ctx, width, height, scene, 0.45, false, false);
  return canvas.toDataURL('image/png');
}

export function SceneStageCanvas({
  scene,
  localProgress = 0.5,
  isPlaying = false,
  showSafeZoneGuides = false,
  className = '',
}: SceneStageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawCartoonScene(ctx, canvas.width, canvas.height, scene, localProgress, isPlaying, showSafeZoneGuides);
  }, [scene, localProgress, isPlaying, showSafeZoneGuides]);

  return (
    <canvas
      ref={canvasRef}
      width={960}
      height={540}
      data-testid={`scene-canvas-${scene.index}`}
      className={`w-full aspect-video rounded-xl border border-[var(--border-subtle)] bg-[#0b0f17] ${className}`}
    />
  );
}
