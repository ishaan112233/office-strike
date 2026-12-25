/** All surface textures are painted in code: nothing to download, and no licences to track. */
import * as THREE from 'three';

function paint(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d')!, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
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

/** One repeat is 1.2 m of corrugated steel. Painted white, tinted per container. */
export const corrugated = () =>
  paint(256, (g, s) => {
    g.fillStyle = '#d8d8d8';
    g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 64) {
      const shade = g.createLinearGradient(x, 0, x + 64, 0);
      shade.addColorStop(0, '#ffffff');
      shade.addColorStop(0.35, '#e8e8e8');
      shade.addColorStop(0.5, '#8a8a8a');
      shade.addColorStop(0.85, '#b4b4b4');
      shade.addColorStop(1, '#ffffff');
      g.fillStyle = shade;
      g.fillRect(x, 0, 64, s);
    }
    grime(g, s, 500, '#4a2a12', 5);
    grime(g, s, 60, '#3a1d0a', 14);
  });

export const deckPlate = () =>
  paint(512, (g, s) => {
    g.fillStyle = '#6d7276';
    g.fillRect(0, 0, s, s);
    grime(g, s, 2500, '#1c2024', 4);
    grime(g, s, 1200, '#c9ced2', 3);
    grime(g, s, 25, '#5c3d22', 40);
    g.strokeStyle = '#43484d';
    g.lineWidth = 3;
    for (let i = 0; i <= s; i += 256) {
      g.strokeRect(i, 0, 256, 256);
      g.strokeRect(i, 256, 256, 256);
    }
    g.fillStyle = '#383d42';
    for (let x = 16; x < s; x += 256) for (let y = 16; y < s; y += 56) g.fillRect(x, y, 7, 7);
  });

export const planks = () =>
  paint(256, (g, s) => {
    for (let y = 0; y < s; y += 42) {
      g.fillStyle = y % 84 ? '#a9743f' : '#b98249';
      g.fillRect(0, y, s, 42);
      g.fillStyle = '#5c3a1c';
      g.fillRect(0, y, s, 3);
    }
    grime(g, s, 700, '#3b220e', 3);
    g.strokeStyle = '#6e4522';
    g.lineWidth = 22;
    g.strokeRect(11, 11, s - 22, s - 22);
    g.beginPath();
    g.moveTo(20, 20);
    g.lineTo(s - 20, s - 20);
    g.stroke();
  });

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
