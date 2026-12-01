/**
 * SnapshotRenderer.js — Zero-Dependency Canvas Snapshot Generator
 * Renders crisp 400x225 social/card game thumbnails (scaled from 640x360 layout) for GameBridge.commitTurn({ canvas }).
 */

function roundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function hexToRgba(hex, alpha = 1) {
  if (typeof hex !== 'string') return `rgba(16, 185, 129, ${alpha})`;
  const cleaned = hex.replace('#', '').trim();
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  } else if (cleaned.length === 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  }
  return `rgba(16, 185, 129, ${alpha})`;
}

function wrapTextLines(ctx, text, maxWidth, maxLines = 3) {
  if (!text) return [];
  const words = String(text).trim().split(/\s+/);
  const lines = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        // Single long word fallback
        lines.push(word);
        current = '';
      }
      if (lines.length === maxLines) {
        break;
      }
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (current && lines.length === maxLines) {
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}...`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = `${last}...`;
  }

  return lines;
}

function drawPill(ctx, x, y, text, opts = {}) {
  const {
    font = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif',
    textColor = '#f4f4f5',
    bgColor = 'rgba(255, 255, 255, 0.08)',
    borderColor = 'rgba(255, 255, 255, 0.14)',
    padX = 12,
    height = 28,
    radius = 9,
    align = 'left',
  } = opts;

  ctx.save();
  ctx.font = font;
  const label = String(text);
  const textW = ctx.measureText(label).width;
  const boxW = Math.ceil(textW + padX * 2);
  const drawX = align === 'right' ? x - boxW : x;

  roundedRectPath(ctx, drawX, y, boxW, height, radius);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, drawX + padX, y + height / 2 + 0.5);
  ctx.restore();

  return boxW;
}

export const SnapshotRenderer = {
  /**
   * Renders a 400x225 offscreen <canvas> studio snapshot card (scaled from 640x360 logical coordinates).
   *
   * @param {Object} opts
   * @param {string} [opts.bgStart]
   * @param {string} [opts.bgEnd]
   * @param {string} [opts.accentColor]
   * @param {string} [opts.title]
   * @param {string} [opts.badgeText]
   * @param {string} [opts.promptText]
   * @param {string} [opts.subText]
   * @param {string} [opts.leftPill]
   * @param {string} [opts.rightPill]
   * @param {number} [opts.progressRatio]
   * @returns {HTMLCanvasElement}
   */
  renderSnapshot(opts = {}) {
    const W = 640;
    const H = 360;
    const outW = 400;
    const outH = 225;
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;

    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    ctx.scale(outW / W, outH / H);

    const bgStart = opts.bgStart || '#141722';
    const bgEnd = opts.bgEnd || '#090b10';
    const accent = opts.accentColor || '#10b981';

    // 1. Studio radial + linear dark background
    const linearBg = ctx.createLinearGradient(0, 0, 0, H);
    linearBg.addColorStop(0, bgStart);
    linearBg.addColorStop(1, bgEnd);
    ctx.fillStyle = linearBg;
    ctx.fillRect(0, 0, W, H);

    const radialBg = ctx.createRadialGradient(W * 0.5, H * 0.35, 20, W * 0.5, H * 0.5, W * 0.65);
    radialBg.addColorStop(0, hexToRgba(accent, 0.12));
    radialBg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = radialBg;
    ctx.fillRect(0, 0, W, H);

    // 2. Centered rounded card frame (rx=20) with accent glow & 1px top specular highlight
    const cardX = 36;
    const cardY = 30;
    const cardW = W - cardX * 2;
    const cardH = H - cardY * 2;
    const cardR = 20;

    ctx.save();
    ctx.shadowColor = hexToRgba(accent, 0.24);
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 8;
    roundedRectPath(ctx, cardX, cardY, cardW, cardH, cardR);
    ctx.fillStyle = '#12141c';
    ctx.fill();
    ctx.restore();

    // Card inner gradient
    const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    cardGrad.addColorStop(0, '#181b26');
    cardGrad.addColorStop(1, '#101219');
    roundedRectPath(ctx, cardX, cardY, cardW, cardH, cardR);
    ctx.fillStyle = cardGrad;
    ctx.fill();

    // Accent border glow
    roundedRectPath(ctx, cardX + 0.5, cardY + 0.5, cardW - 1, cardH - 1, cardR);
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = hexToRgba(accent, 0.42);
    ctx.stroke();

    // 1px top-edge specular highlight
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cardX + cardR, cardY + 1);
    ctx.lineTo(cardX + cardW - cardR, cardY + 1);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    const innerPad = 24;
    const contentLeft = cardX + innerPad;
    const contentRight = cardX + cardW - innerPad;
    const contentW = cardW - innerPad * 2;

    // 3. Top row inside card: Game title pill (left) + Round/Score badge (right)
    const topY = cardY + innerPad;
    if (opts.title) {
      drawPill(ctx, contentLeft, topY, opts.title, {
        bgColor: hexToRgba(accent, 0.16),
        borderColor: hexToRgba(accent, 0.48),
        textColor: '#f4f4f5',
        font: '700 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif',
      });
    }

    if (opts.badgeText) {
      drawPill(ctx, contentRight, topY, opts.badgeText, {
        align: 'right',
        bgColor: 'rgba(255, 255, 255, 0.06)',
        borderColor: 'rgba(255, 255, 255, 0.12)',
        textColor: '#d4d4d8',
        font: '600 12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      });
    }

    // 4. Center area: Auto-wrapped headline (20px bold, max 3 lines) + optional subtitle/verdict
    const promptFont =
      '700 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif';
    ctx.font = promptFont;
    const promptLines = wrapTextLines(ctx, opts.promptText || '', contentW, 3);

    const hasSub = Boolean(opts.subText);
    const hasBottom = Boolean(opts.leftPill || opts.rightPill || typeof opts.progressRatio === 'number');

    const centerTop = topY + 38;
    const centerBottom = hasBottom ? cardY + cardH - innerPad - 40 : cardY + cardH - innerPad;
    const lineHeight = 28;
    const subHeight = hasSub ? 26 : 0;
    const totalTextBlockH = promptLines.length * lineHeight + subHeight;
    let textY = Math.max(centerTop + 10, centerTop + (centerBottom - centerTop - totalTextBlockH) / 2);

    ctx.save();
    ctx.font = promptFont;
    ctx.fillStyle = '#fafafa';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (let i = 0; i < promptLines.length; i++) {
      ctx.fillText(promptLines[i], contentLeft, textY + i * lineHeight);
    }
    ctx.restore();

    if (hasSub) {
      const subY = textY + promptLines.length * lineHeight + (promptLines.length > 0 ? 10 : 0);
      ctx.save();
      ctx.font =
        '500 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif';
      ctx.fillStyle = hexToRgba(accent, 0.92);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const subLines = wrapTextLines(ctx, opts.subText, contentW, 1);
      if (subLines[0]) {
        ctx.fillText(subLines[0], contentLeft, subY);
      }
      ctx.restore();
    }

    // 5. Bottom row: Optional left/right player verdict pills OR progress bar
    const bottomY = cardY + cardH - innerPad - 28;
    if (opts.leftPill || opts.rightPill) {
      if (opts.leftPill) {
        drawPill(ctx, contentLeft, bottomY, opts.leftPill, {
          bgColor: 'rgba(255, 255, 255, 0.06)',
          borderColor: 'rgba(255, 255, 255, 0.14)',
          textColor: '#e4e4e7',
          font: '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif',
        });
      }
      if (opts.rightPill) {
        drawPill(ctx, contentRight, bottomY, opts.rightPill, {
          align: 'right',
          bgColor: hexToRgba(accent, 0.14),
          borderColor: hexToRgba(accent, 0.42),
          textColor: '#f4f4f5',
          font: '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif',
        });
      }
    } else if (typeof opts.progressRatio === 'number') {
      const ratio = Math.max(0, Math.min(1, opts.progressRatio));
      const barH = 8;
      const barY = cardY + cardH - innerPad - barH - 6;

      roundedRectPath(ctx, contentLeft, barY, contentW, barH, 4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fill();

      if (ratio > 0) {
        const fillW = Math.max(barH, Math.round(contentW * ratio));
        roundedRectPath(ctx, contentLeft, barY, fillW, barH, 4);
        ctx.fillStyle = accent;
        ctx.fill();
      }
    }

    return canvas;
  },

  render(opts = {}) {
    return this.renderSnapshot(opts);
  },
};

if (typeof window !== 'undefined') {
  window.SnapshotRenderer = SnapshotRenderer;
}

export default SnapshotRenderer;
