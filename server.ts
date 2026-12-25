import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_MIME_MAP: Record<string, { ext: string; magic: number[][] }> = {
  'image/jpeg': { ext: 'jpg', magic: [[0xff, 0xd8, 0xff]] },
  'image/png': { ext: 'png', magic: [[0x89, 0x50, 0x4e, 0x47]] },
  'image/webp': { ext: 'webp', magic: [[0x52, 0x49, 0x46, 0x46]] },
  'image/gif': {
    ext: 'gif',
    magic: [
      [0x47, 0x49, 0x46, 0x38, 0x37, 0x61],
      [0x47, 0x49, 0x46, 0x38, 0x39, 0x61],
    ],
  },
};

const EXT_CONTENT_TYPE: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const SAFE_FILENAME_REGEX = /^[a-f0-9-]+\.(jpg|png|webp|gif)$/;

function matchesMagicBytes(buf: Buffer, signatures: number[][]): boolean {
  return signatures.some((sig) => {
    if (buf.length < sig.length) return false;
    return sig.every((byte, idx) => buf[idx] === byte);
  });
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '6mb' }));

  app.post('/api/upload', (req, res) => {
    try {
      const { dataUrl } = req.body ?? {};
      if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
        res.status(400).json({ error: 'Անվավեր պատկերի ձևաչափ' });
        return;
      }

      const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Թույլատրվում են միայն JPEG, PNG, WebP և GIF նկարներ' });
        return;
      }

      const mimeType = match[1];
      const base64Data = match[2];
      const meta = ALLOWED_MIME_MAP[mimeType];
      if (!meta) {
        res.status(400).json({ error: 'Չաջակցվող նկարի տիպ' });
        return;
      }

      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
        res.status(413).json({ error: 'Նկարի չափը չպետք է գերազանցի 4 ՄԲ-ը' });
        return;
      }

      if (!matchesMagicBytes(buffer, meta.magic)) {
        res.status(400).json({ error: 'Ֆայլի պարունակությունը չի համապատասխանում պատկերի ձևաչափին' });
        return;
      }

      const filename = `${crypto.randomUUID()}.${meta.ext}`;
      const targetPath = path.join(UPLOADS_DIR, filename);
      fs.writeFileSync(targetPath, buffer);

      res.status(201).json({ url: `/api/uploads/${filename}` });
    } catch {
      res.status(500).json({ error: 'Չհաջողվեց պահպանել նկարը' });
    }
  });

  app.get('/api/uploads/:filename', (req, res) => {
    const filename = req.params.filename;
    if (!SAFE_FILENAME_REGEX.test(filename)) {
      res.status(400).end();
      return;
    }

    const filePath = path.join(UPLOADS_DIR, filename);
    if (!fs.existsSync(filePath)) {
      res.status(404).end();
      return;
    }

    const ext = filename.split('.').pop() || 'jpg';
    res.setHeader('Content-Type', EXT_CONTENT_TYPE[ext] || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    fs.createReadStream(filePath).pipe(res);
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HayChat server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HayChat server:', err);
  process.exit(1);
});
