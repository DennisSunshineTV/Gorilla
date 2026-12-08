// Helfer für Texturen aus Code: Canvas anlegen, Pixel für Pixel füllen oder frei zeichnen
// und als Three.js-Textur verpacken.
import * as THREE from 'three';

/** Canvas size×size, Pixel für Pixel gefüllt: pixel(x, y) liefert [r, g, b] oder [r, g, b, a] (0–255). */
export function pixelCanvas(size, pixel) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  const data = image.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, g, b, a = 255] = pixel(x, y);
      const i = (y * size + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = a;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** Canvas, auf das draw(ctx, width, height) mit der 2D-Zeichenfunktion des Browsers zeichnet. */
export function drawnCanvas(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  return canvas;
}

/**
 * Verpackt ein Canvas als Textur.
 * repeat: kachelbar wiederholen; color: true = Farbbild (sRGB), false = Messwerte wie Helligkeit oder Normalen.
 */
export function canvasTexture(canvas, { repeat = false, color = false } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return texture;
}
