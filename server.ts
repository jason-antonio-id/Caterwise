import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';

function getValidApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return key;
}

interface ExplainMenuPayload {
  menu: string;
  aggressive: number;
  recommended: number;
  safe: number;
  confidence: string;
  sampleCount: number;
  cvMape: number | null;
  residualSpread: number | null;
}

interface ExplainRequestBody {
  nama_event?: string;
  jenis_event?: string;
  jumlah_tamu?: number;
  durasi_jam?: number;
  items?: ExplainMenuPayload[];
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '256kb'}));

  app.get('/api/ai/status', (_req, res) => {
    res.json({available: Boolean(getValidApiKey())});
  });

  app.post('/api/ai/explain', async (req, res) => {
    const apiKey = getValidApiKey();
    if (!apiKey) {
      res.status(503).json({
        error: 'Penjelasan AI tidak aktif karena GEMINI_API_KEY belum dikonfigurasi.',
      });
      return;
    }

    const body = req.body as ExplainRequestBody | undefined;
    if (
      !body ||
      !Array.isArray(body.items) ||
      body.items.length === 0 ||
      typeof body.jumlah_tamu !== 'number'
    ) {
      res.status(400).json({
        error: 'Data rekomendasi tidak lengkap untuk dijelaskan.',
      });
      return;
    }

    const summaryLines = body.items.slice(0, 12).map((item) => {
      const mapeText =
        typeof item.cvMape === 'number'
          ? `${(item.cvMape * 100).toFixed(1)}%`
          : 'N/A';
      const spreadText =
        typeof item.residualSpread === 'number'
          ? `${item.residualSpread} porsi`
          : 'N/A';
      return `- ${item.menu}: Aggressive(P50)=${item.aggressive}, Recommended(P80)=${item.recommended}, Safe(P95)=${item.safe}, Keyakinan=${item.confidence}, JumlahDataSerupa=${item.sampleCount}, MAPE_CV=${mapeText}, RentangResidual=${spreadText}`;
    });

    const prompt = [
      `Event: ${body.nama_event ?? 'Event Katering'} (${body.jenis_event ?? 'Prasmanan'}, ${body.jumlah_tamu} tamu, durasi ${body.durasi_jam ?? 4} jam).`,
      'Angka hasil model (jangan ubah atau hitung ulang angka ini):',
      ...summaryLines,
    ].join('\n');

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction:
            'Kamu adalah asisten operasional katering di Indonesia. Jelaskan rekomendasi porsi di atas dalam Bahasa Indonesia yang hangat, praktis, dan mudah dipahami pengusaha katering. Wajib maksimal 5 kalimat singkat. Dilarang mengubah, menghitung ulang, atau mengarang angka baru di luar angka yang diberikan. Fokus pada alasan perbedaan opsi P50/P80/P95, tingkat keyakinan, dan saran praktis eksekusi di dapur.',
        },
      });

      const text = response.text?.trim();
      if (!text) {
        res.status(502).json({
          error: 'Model AI mengembalikan respons kosong. Silakan coba lagi.',
        });
        return;
      }

      res.json({explanation: text});
    } catch (err) {
      const detail =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal menghubungi layanan Gemini AI.';
      res.status(502).json({
        error: `Gagal membuat penjelasan AI: ${detail}`,
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexPath = path.join(distDir, 'index.html');
    if (fs.existsSync(distDir) && fs.existsSync(indexPath)) {
      app.use(
        express.static(distDir, {
          index: false,
          setHeaders: (res, filePath) => {
            if (filePath.endsWith('.html')) {
              res.setHeader(
                'Cache-Control',
                'no-store, no-cache, must-revalidate'
              );
            } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
              res.setHeader(
                'Cache-Control',
                'public, max-age=31536000, immutable'
              );
            }
          },
        })
      );
      app.get('/{*splat}', (req, res, next) => {
        if (req.path.startsWith('/api/')) {
          next();
          return;
        }
        if (
          req.path.startsWith('/assets/') ||
          /\.(js|mjs|css|map|png|jpg|jpeg|webp|svg|ico|json|woff2?|ttf)$/i.test(
            req.path
          )
        ) {
          res.status(404).type('text/plain').send('Asset not found');
          return;
        }
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.sendFile(indexPath);
      });
    } else {
      console.error(`Missing production build at ${indexPath}`);
      app.get('/{*splat}', (_req, res) => {
        res
          .status(503)
          .type('text/plain')
          .send('Build aplikasi tidak ditemukan (dist/index.html).');
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CaterWise server running on port ${PORT}`);
  });
}

void startServer();
