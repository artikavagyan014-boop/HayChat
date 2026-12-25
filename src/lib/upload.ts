const MAX_WIDTH = 1280;
const JPEG_QUALITY = 0.8;

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Չհաջողվեց կարդալ ֆայլը'));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Անվավեր ֆայլի ձևաչափ'));
        return;
      }

      if (file.type === 'image/gif') {
        resolve(result);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Չհաջողվեց բացել նկարը'));
      img.onload = () => {
        const scale = img.width > MAX_WIDTH ? MAX_WIDTH / img.width : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(outputMime, outputMime === 'image/jpeg' ? JPEG_QUALITY : undefined);
        resolve(dataUrl);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadImageFile(file: File): Promise<string> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowed.includes(file.type)) {
    throw new Error('Թույլատրվում են միայն JPEG, PNG, WebP և GIF նկարներ');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Նկարը չափազանց մեծ է (առավելագույնը 12 ՄԲ)');
  }

  const dataUrl = await compressImageToDataUrl(file);
  const response = await fetch('/api/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataUrl }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || typeof payload.url !== 'string') {
    throw new Error(payload.error || 'Չհաջողվեց վերբեռնել նկարը');
  }

  return payload.url;
}
