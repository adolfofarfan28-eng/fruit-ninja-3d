import * as THREE from 'three';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo obtener contexto 2D para textura procedural');
  }
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function createWatermelonTextures(anisotropy: number, size = 512) {
  const [canvas, ctx] = createCanvas(size, size);
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#1e5b22');
  grad.addColorStop(0.5, '#3d9e34');
  grad.addColorStop(1, '#194d1d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Seamless periodic dark green stripes around circumference
  const stripeCount = 12;
  const scale = size / 512;
  for (let i = 0; i < stripeCount; i++) {
    const baseX = (i / stripeCount) * size;
    ctx.beginPath();
    for (let y = 0; y <= size; y += 6) {
      const t = (y / size) * Math.PI * 2;
      const wave = (Math.sin(t * 4 + i * 1.7) * 8 + Math.cos(t * 9 + i) * 3) * scale;
      const w = (13 + Math.sin(t * 5 + i * 0.9) * 5) * scale;
      if (y === 0) ctx.moveTo(baseX + wave - w * 0.5, y);
      else ctx.lineTo(baseX + wave - w * 0.5, y);
    }
    for (let y = size; y >= 0; y -= 6) {
      const t = (y / size) * Math.PI * 2;
      const wave = (Math.sin(t * 4 + i * 1.7) * 8 + Math.cos(t * 9 + i) * 3) * scale;
      const w = (13 + Math.sin(t * 5 + i * 0.9) * 5) * scale;
      ctx.lineTo(baseX + wave + w * 0.5, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#0c2f10';
    ctx.fill();

    ctx.strokeStyle = 'rgba(138, 224, 108, 0.28)';
    ctx.lineWidth = Math.max(1, 2 * scale);
    ctx.stroke();
  }

  for (let i = 0; i < 500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = (0.8 + Math.random() * 1.5) * scale;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(175, 238, 136, 0.14)' : 'rgba(10, 35, 12, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: finalizeColorTexture(canvas, anisotropy),
  };
}

export function createOrangeTextures(anisotropy: number, size = 512) {
  const [colorCanvas, cCtx] = createCanvas(size, size);
  const [bumpCanvas, bCtx] = createCanvas(size, size);
  const scale = size / 512;

  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#ff941f');
  grad.addColorStop(0.5, '#ff6d00');
  grad.addColorStop(1, '#d94c00');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  const poreCount = Math.round(2400 * scale);
  for (let i = 0; i < poreCount; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = (1.1 + Math.random() * 1.9) * scale;

    cCtx.fillStyle = Math.random() > 0.35 ? 'rgba(195, 65, 0, 0.32)' : 'rgba(255, 185, 80, 0.26)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = '#363636';
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  return {
    map: finalizeColorTexture(colorCanvas, anisotropy),
    bumpMap: finalizeDataTexture(bumpCanvas, anisotropy),
  };
}

export function createAppleTextures(anisotropy: number, size = 512) {
  const [canvas, ctx] = createCanvas(size, size);
  const scale = size / 512;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#e31c2d');
  grad.addColorStop(0.38, '#c81422');
  grad.addColorStop(0.84, '#9b0c18');
  grad.addColorStop(1, '#7c2410');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Sun-kissed golden-amber blush on one side of the apple
  const blush = ctx.createRadialGradient(size * 0.35, size * 0.45, size * 0.04, size * 0.35, size * 0.45, size * 0.28);
  blush.addColorStop(0, 'rgba(255, 206, 72, 0.48)');
  blush.addColorStop(0.55, 'rgba(255, 130, 45, 0.24)');
  blush.addColorStop(1, 'rgba(220, 30, 30, 0)');
  ctx.fillStyle = blush;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 65; i++) {
    const x = Math.random() * size;
    const w = (4 + Math.random() * 12) * scale;
    const stripeGrad = ctx.createLinearGradient(x, 0, x, size);
    stripeGrad.addColorStop(0, 'rgba(255, 198, 74, 0.16)');
    stripeGrad.addColorStop(0.5, 'rgba(255, 90, 60, 0.1)');
    stripeGrad.addColorStop(1, 'rgba(115, 10, 16, 0.24)');
    ctx.fillStyle = stripeGrad;
    ctx.fillRect(x, 0, w, size);
  }

  for (let i = 0; i < 750; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = 'rgba(255, 228, 178, 0.34)';
    ctx.fillRect(x, y, 1.4 * scale, 2 * scale);
  }

  return {
    map: finalizeColorTexture(canvas, anisotropy),
  };
}

export function createPineappleTextures(anisotropy: number, size = 512) {
  const [colorCanvas, cCtx] = createCanvas(size, size);
  const [bumpCanvas, bCtx] = createCanvas(size, size);

  cCtx.fillStyle = '#c27914';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#4e4e4e';
  bCtx.fillRect(0, 0, size, size);

  const cols = 12;
  const rows = 10;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let row = -1; row <= rows + 1; row++) {
    for (let col = -1; col <= cols + 1; col++) {
      const offsetX = row % 2 === 0 ? 0 : cellW * 0.5;
      const cx = col * cellW + offsetX;
      const cy = row * cellH;

      const drawDiamond = (
        ctx: CanvasRenderingContext2D,
        scaleFactor: number,
        fill: string,
        stroke?: string
      ) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - cellH * 0.55 * scaleFactor);
        ctx.lineTo(cx + cellW * 0.52 * scaleFactor, cy);
        ctx.lineTo(cx, cy + cellH * 0.55 * scaleFactor);
        ctx.lineTo(cx - cellW * 0.52 * scaleFactor, cy);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        if (stroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = Math.max(1, size / 256);
          ctx.stroke();
        }
      };

      drawDiamond(cCtx, 0.94, '#e59d1e', '#793f07');
      drawDiamond(cCtx, 0.55, '#f6be3c');
      drawDiamond(cCtx, 0.22, '#8b4e0b');

      drawDiamond(bCtx, 0.92, '#cacaca', '#202020');
      drawDiamond(bCtx, 0.5, '#ffffff');
    }
  }

  return {
    map: finalizeColorTexture(colorCanvas, anisotropy),
    bumpMap: finalizeDataTexture(bumpCanvas, anisotropy),
  };
}

export function createStrawberryTextures(anisotropy: number, size = 512) {
  const [colorCanvas, cCtx] = createCanvas(size, size);
  const [bumpCanvas, bCtx] = createCanvas(size, size);
  const scale = size / 512;

  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#ff534d');
  grad.addColorStop(0.35, '#e0162b');
  grad.addColorStop(1, '#990b19');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#9a9a9a';
  bCtx.fillRect(0, 0, size, size);

  const cols = 16;
  const rows = 14;
  for (let r = 1; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const offsetX = r % 2 === 0 ? 0 : size / (cols * 2);
      const x = (c * size) / cols + offsetX;
      const y = (r * size) / rows;

      cCtx.fillStyle = 'rgba(110, 5, 12, 0.55)';
      cCtx.beginPath();
      cCtx.ellipse(x, y, 4.4 * scale, 6.0 * scale, 0, 0, Math.PI * 2);
      cCtx.fill();

      cCtx.fillStyle = '#ffda72';
      cCtx.beginPath();
      cCtx.ellipse(x, y + 0.5 * scale, 2.3 * scale, 3.6 * scale, 0, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle = '#2d2d2d';
      bCtx.beginPath();
      bCtx.ellipse(x, y, 4.4 * scale, 6.0 * scale, 0, 0, Math.PI * 2);
      bCtx.fill();

      bCtx.fillStyle = '#ffffff';
      bCtx.beginPath();
      bCtx.ellipse(x, y + 0.5 * scale, 2.1 * scale, 3.2 * scale, 0, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  return {
    map: finalizeColorTexture(colorCanvas, anisotropy),
    bumpMap: finalizeDataTexture(bumpCanvas, anisotropy),
  };
}

export function createBananaTextures(anisotropy: number, size = 512) {
  const [canvas, ctx] = createCanvas(size, size);
  const scale = size / 512;

  // TubeGeometry maps U along curve length (0 = blossom bottom, 1 = pedicel top)
  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0, '#6a4b15');
  grad.addColorStop(0.08, '#f0c419');
  grad.addColorStop(0.45, '#ffe338');
  grad.addColorStop(0.84, '#f5d220');
  grad.addColorStop(0.95, '#9ab526');
  grad.addColorStop(1, '#788522');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 36; i++) {
    const y = Math.random() * size;
    ctx.strokeStyle = 'rgba(175, 134, 14, 0.16)';
    ctx.lineWidth = Math.max(1, 2 * scale);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  for (let i = 0; i < 85; i++) {
    const x = size * 0.08 + Math.random() * size * 0.84;
    const y = Math.random() * size;
    ctx.fillStyle = 'rgba(105, 65, 12, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, (1 + Math.random() * 2.2) * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: finalizeColorTexture(canvas, anisotropy),
  };
}

export function createBombTexture(anisotropy: number, size = 512) {
  const [canvas, ctx] = createCanvas(size, size);
  const scale = size / 512;
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#1e222b');
  grad.addColorStop(0.45, '#0e1117');
  grad.addColorStop(1, '#05070a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Brushed cast-iron micro-grain
  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = (8 + Math.random() * 24) * scale;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, y, w, Math.max(1, scale));
  }

  // Crimson danger band around upper hemisphere
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, size * 0.22, size, 16 * scale);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0, size * 0.22 + 4 * scale, size, 6 * scale);

  // Dual red warning emblems (front & back on equirectangular sphere)
  const emblemCenters = [size * 0.25, size * 0.75];
  for (const cx of emblemCenters) {
    ctx.save();
    ctx.translate(cx, size * 0.52);

    ctx.fillStyle = 'rgba(220, 38, 38, 0.16)';
    ctx.beginPath();
    ctx.arc(0, 0, 68 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 16 * scale;
    ctx.lineCap = 'round';
    const offset = 36 * scale;
    ctx.beginPath();
    ctx.moveTo(-offset, -offset);
    ctx.lineTo(offset, offset);
    ctx.moveTo(offset, -offset);
    ctx.lineTo(-offset, offset);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(248, 113, 113, 0.75)';
    ctx.lineWidth = 6 * scale;
    ctx.beginPath();
    ctx.arc(0, 0, 66 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  return {
    map: finalizeColorTexture(canvas, anisotropy),
  };
}

export function createDojoFloorTextures(anisotropy: number, size = 1024) {
  const [colorCanvas, cCtx] = createCanvas(size, size);
  const [roughCanvas, rCtx] = createCanvas(size, size);

  cCtx.fillStyle = '#090d16';
  cCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#888888';
  rCtx.fillRect(0, 0, size, size);

  const tiles = 8;
  const step = size / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const shade = 11 + ((x + y) % 2) * 4;
      cCtx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 13})`;
      cCtx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);

      const roughShade = 115 + ((x * 3 + y) % 3) * 18;
      rCtx.fillStyle = `rgb(${roughShade}, ${roughShade}, ${roughShade})`;
      rCtx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
    }
  }

  cCtx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  cCtx.lineWidth = 2;
  for (let i = 0; i <= tiles; i++) {
    const pos = i * step;
    cCtx.beginPath();
    cCtx.moveTo(pos, 0);
    cCtx.lineTo(pos, size);
    cCtx.stroke();

    cCtx.beginPath();
    cCtx.moveTo(0, pos);
    cCtx.lineTo(size, pos);
    cCtx.stroke();
  }

  return {
    map: finalizeColorTexture(colorCanvas, anisotropy, 6, 6),
    roughnessMap: finalizeDataTexture(roughCanvas, anisotropy, 6, 6),
  };
}

export function createSoftGlowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 220, 140, 0.65)');
  grad.addColorStop(0.7, 'rgba(255, 120, 40, 0.18)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export type FruitFleshKind =
  | 'watermelon'
  | 'orange'
  | 'apple'
  | 'banana'
  | 'strawberry'
  | 'pineapple';

export function createFruitFleshTexture(
  kind: FruitFleshKind,
  anisotropy: number,
  size = 256
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.49;

  ctx.clearRect(0, 0, size, size);

  if (kind === 'watermelon') {
    // Outer green rind -> white pith -> juicy ruby flesh -> black seeds
    ctx.fillStyle = '#18541e';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d9f2b4';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.91, 0, Math.PI * 2);
    ctx.fill();

    const fleshGrad = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r * 0.85);
    fleshGrad.addColorStop(0, '#ff2e4c');
    fleshGrad.addColorStop(0.75, '#e81736');
    fleshGrad.addColorStop(1, '#c8122b');
    ctx.fillStyle = fleshGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
    ctx.fill();

    // Radial seeds
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + (i % 2) * 0.15;
      const dist = r * (i % 2 === 0 ? 0.52 : 0.38);
      const sx = cx + Math.cos(angle) * dist;
      const sy = cy + Math.sin(angle) * dist;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(angle);
      ctx.fillStyle = '#1d1412';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.045, r * 0.024, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (kind === 'orange') {
    ctx.fillStyle = '#ff6d00';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.91, 0, Math.PI * 2);
    ctx.fill();

    const segments = 9;
    for (let i = 0; i < segments; i++) {
      const a1 = (i / segments) * Math.PI * 2 + 0.05;
      const a2 = ((i + 1) / segments) * Math.PI * 2 - 0.05;
      ctx.fillStyle = i % 2 === 0 ? '#ff8c1a' : '#ff7b00';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r * 0.84, a1, a2);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#fff5dc';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'apple') {
    ctx.fillStyle = '#c81422';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    const fleshGrad = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r * 0.93);
    fleshGrad.addColorStop(0, '#fff7dc');
    fleshGrad.addColorStop(0.7, '#fff1c9');
    fleshGrad.addColorStop(1, '#e8e0a8');
    ctx.fillStyle = fleshGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.93, 0, Math.PI * 2);
    ctx.fill();

    // Star core & 2 seeds
    ctx.strokeStyle = 'rgba(180, 145, 95, 0.45)';
    ctx.lineWidth = Math.max(1.5, size * 0.01);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * r * 0.24, cy + Math.sin(a) * r * 0.24);
      ctx.stroke();
    }

    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(cx + side * r * 0.09, cy);
      ctx.rotate(side * 0.3);
      ctx.fillStyle = '#3e2112';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.032, r * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  } else if (kind === 'strawberry') {
    ctx.fillStyle = '#d91628';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    const fleshGrad = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r * 0.88);
    fleshGrad.addColorStop(0, '#ffd4d4');
    fleshGrad.addColorStop(0.32, '#ff6370');
    fleshGrad.addColorStop(0.85, '#e6192e');
    fleshGrad.addColorStop(1, '#b80d1e');
    ctx.fillStyle = fleshGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'pineapple') {
    ctx.fillStyle = '#b36b10';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    const fleshGrad = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r * 0.88);
    fleshGrad.addColorStop(0, '#fff099');
    fleshGrad.addColorStop(0.28, '#ffd438');
    fleshGrad.addColorStop(0.88, '#f5b818');
    fleshGrad.addColorStop(1, '#d99014');
    ctx.fillStyle = fleshGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.91, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(205, 130, 12, 0.35)';
    ctx.lineWidth = Math.max(1, size * 0.008);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.22, cy + Math.sin(a) * r * 0.22);
      ctx.lineTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
      ctx.stroke();
    }
  } else {
    // banana
    ctx.fillStyle = '#f2c818';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff4c2';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(210, 175, 90, 0.35)';
    ctx.lineWidth = Math.max(1, size * 0.01);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * r * 0.45, cy + Math.sin(a) * r * 0.45);
      ctx.stroke();
    }
  }

  return finalizeColorTexture(canvas, anisotropy);
}

