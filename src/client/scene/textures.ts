/** Signs and windows painted in code. Photo surfaces live in look.ts. */
import * as THREE from 'three';

function paint(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, color = true): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d')!, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Deterministic speckle so surfaces do not look flat. */
function grime(g: CanvasRenderingContext2D, s: number, count: number, color: string, max: number): void {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = color;
  for (let i = 0; i < count; i++) {
    g.globalAlpha = next() * 0.25;
    g.beginPath();
    g.arc(next() * s, next() * s, next() * max + 0.5, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}

export const hazard = () =>
  paint(128, (g, s) => {
    g.fillStyle = '#e3b113';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#1d1d1d';
    for (let i = -s; i < s * 2; i += 64) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 32, 0);
      g.lineTo(i + 32 - s, s);
      g.lineTo(i - s, s);
      g.fill();
    }
    grime(g, s, 150, '#000000', 3);
  });

/** One repeat is 3 m of wall with one dark window. Painted pale, tinted per building. */
export const facade = () =>
  paint(256, (g, s) => {
    g.fillStyle = '#d6d0c8';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#b4aca2';
    for (let y = 0; y < s; y += 21) {
      g.fillRect(0, y, s, 2);
      for (let x = (y / 21) % 2 ? 0 : 24; x < s; x += 48) g.fillRect(x, y, 2, 21);
    }
    g.fillStyle = '#1c242a';
    g.fillRect(72, 48, 112, 128);
    g.strokeStyle = '#6b6258';
    g.lineWidth = 9;
    g.strokeRect(72, 48, 112, 128);
    g.fillStyle = '#6b6258';
    g.fillRect(124, 48, 7, 128);
    grime(g, s, 500, '#35301f', 5);
    grime(g, s, 14, '#41601f', 26);
  });

/** Shine for the same wall: dull stone, mirror-like glass. */
export const facadeShine = () =>
  paint(256, (g, s) => {
    g.fillStyle = '#00e800'; // green sets roughness, blue sets metalness
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#0010b0';
    g.fillRect(72, 48, 112, 128);
  }, false);

/** A sprig of leaves on a clear background, for foliage cards. */
export const leafSprig = () =>
  paint(256, (g, s) => {
    let seed = 11;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 110; i++) {
      const angle = next() * Math.PI * 2;
      const r = Math.sqrt(next()) * s * 0.4;
      const light = 30 + next() * 28;
      g.save();
      g.translate(s / 2 + Math.cos(angle) * r, s / 2 + Math.sin(angle) * r);
      g.rotate(angle + (next() - 0.5));
      g.fillStyle = `hsl(${80 + next() * 30}, ${38 + next() * 22}%, ${light}%)`;
      g.beginPath();
      g.ellipse(0, 0, 17 + next() * 6, 8 + next() * 3, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = `hsl(90, 35%, ${light - 14}%)`;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(-18, 0);
      g.lineTo(18, 0);
      g.stroke();
      g.restore();
    }
  });

/** Woodland camouflage cloth with a fine weave. */
export const camo = () =>
  paint(256, (g, s) => {
    g.fillStyle = '#66703f';
    g.fillRect(0, 0, s, s);
    let seed = 5;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const color of ['#3f4a2a', '#8c8456', '#4d4432']) {
      g.fillStyle = color;
      for (let i = 0; i < 26; i++) {
        const [x, y] = [next() * s, next() * s];
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          g.ellipse(x + next() * 26 - 13, y + next() * 26 - 13, 6 + next() * 12, 4 + next() * 8, next() * 3, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    for (let i = 0; i < s; i += 3) {
      g.fillStyle = 'rgba(0,0,0,0.12)';
      g.fillRect(i, 0, 1, s);
      g.fillRect(0, i, s, 1);
    }
  });
