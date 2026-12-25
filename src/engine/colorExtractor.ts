/**
 * Extracts a curated 4-color fluid gradient palette from an album artwork URL
 * via an offscreen 24x24 Canvas to drive the Apple Music immersive lyrics background.
 */

export interface FluidPalette {
  colors: [string, string, string, string];
  accent: string;
}

const DEFAULT_PALETTE: FluidPalette = {
  colors: ['#2B1B2E', '#5E1B31', '#1D2B44', '#16161B'],
  accent: '#FA243C',
};

const paletteCache = new Map<string, FluidPalette>();

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function clampColorForImmersiveBg(r: number, g: number, b: number): string {
  const [h, s, l] = rgbToHsl(r, g, b);
  const tunedS = Math.min(0.78, Math.max(0.28, s * 1.15));
  const tunedL = Math.min(0.36, Math.max(0.14, l * 0.65));
  return `hsl(${Math.round(h)}, ${Math.round(tunedS * 100)}%, ${Math.round(tunedL * 100)}%)`;
}

export async function extractFluidPalette(imageUrl?: string): Promise<FluidPalette> {
  if (!imageUrl || typeof document === 'undefined') return DEFAULT_PALETTE;
  const cached = paletteCache.get(imageUrl);
  if (cached) return cached;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    const finish = (palette: FluidPalette) => {
      paletteCache.set(imageUrl, palette);
      resolve(palette);
    };

    const timer = setTimeout(() => finish(DEFAULT_PALETTE), 3000);

    img.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        const size = 24;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return finish(DEFAULT_PALETTE);
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        const quadrants: Array<[number, number, number, number]> = [
          [0, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
        ];

        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const idx = (y * size + x) * 4;
            const q = (y >= size / 2 ? 2 : 0) + (x >= size / 2 ? 1 : 0);
            quadrants[q][0] += data[idx];
            quadrants[q][1] += data[idx + 1];
            quadrants[q][2] += data[idx + 2];
            quadrants[q][3] += 1;
          }
        }

        const colors = quadrants.map(([r, g, b, count]) => {
          const c = Math.max(1, count);
          return clampColorForImmersiveBg(r / c, g / c, b / c);
        }) as [string, string, string, string];

        finish({ colors, accent: colors[0] });
      } catch {
        finish(DEFAULT_PALETTE);
      }
    };

    img.onerror = () => {
      clearTimeout(timer);
      finish(DEFAULT_PALETTE);
    };

    img.src = imageUrl;
  });
}
