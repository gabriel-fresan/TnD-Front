/** Lê o arquivo, reduz para no máx. `max` px e devolve dataURL webp (cabe no storage local). */
export function readImage(file: File, max = 1600): Promise<{ uri: string; w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.round(img.width * k), h = Math.round(img.height * k);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d')!.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve({ uri: c.toDataURL('image/webp', 0.85), w, h });
    };
    img.onerror = () => reject(new Error('Imagem inválida'));
    img.src = url;
  });
}
