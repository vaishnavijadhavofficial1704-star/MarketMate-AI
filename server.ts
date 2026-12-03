import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const GEMINI_MODEL = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

  app.get('/api/ai/status', (_req: Request, res: Response) => {
    const client = getGeminiClient();
    res.json({ available: client !== null });
  });

  app.post('/api/ai/explain', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini is not configured on this server.' });
      return;
    }

    const topic = clampString(req.body?.topic, 160);
    const context = clampString(req.body?.context, 2500);
    if (!topic || !context) {
      res.status(400).json({ error: 'Both topic and context are required.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Topic: ${topic}\n\nComputed marketing data:\n${context}\n\nExplain what these numbers mean for a non-technical marketer in 3 short, plain-English sentences. Use only the exact numbers provided above. Do not invent any new numbers or promises.`,
        config: {
          systemInstruction:
            'You are a plain-English marketing tutor. Explain provided analytics numbers clearly without jargon, never invent metrics, and keep responses under 80 words.',
        },
      });
      res.json({ text: (response.text ?? '').trim() });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to generate explanation.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/improve-caption', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini is not configured on this server.' });
      return;
    }

    const platform = clampString(req.body?.platform, 40) || 'Instagram';
    const format = clampString(req.body?.format, 40) || 'Carousel';
    const topic = clampString(req.body?.topic, 200);
    const audience = clampString(req.body?.audience, 300);
    const draft = clampString(req.body?.draft, 2000);

    if (!topic && !draft) {
      res.status(400).json({ error: 'Provide a topic or draft caption to improve.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Platform: ${platform}\nFormat: ${format}\nTopic: ${topic || 'Not specified'}\nTarget audience: ${audience || 'IT buyers and startups'}\nDraft caption: ${draft || '(none yet)'}\n\nWrite an improved, clear, engaging ${platform} caption with a helpful call-to-action at the end, followed by 5 relevant hashtags on the last line.`,
        config: {
          systemInstruction:
            'You are a B2B & IT digital marketing copywriter. Write concise, authentic captions in plain English without buzzword fluff or fake claims.',
        },
      });
      res.json({ text: (response.text ?? '').trim() });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to improve caption.';
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MarketMate AI server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
