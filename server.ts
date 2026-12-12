import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Dedicated v1beta client for Gemini 3.8 TTS (speechMetadata & speechConfig require v1beta)
const ttsAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ALLOWED_VOICES = new Set(['Zephyr', 'Kore', 'Puck', 'Charon', 'Fenrir']);

// Small in-memory LRU cache so repeated assistant phrases play instantaneously
const TTS_CACHE_MAX = 80;
const ttsCache = new Map<string, Buffer>();

function getCachedAudio(key: string): Buffer | null {
  const hit = ttsCache.get(key);
  if (!hit) return null;
  ttsCache.delete(key);
  ttsCache.set(key, hit);
  return hit;
}

function setCachedAudio(key: string, buf: Buffer): void {
  if (ttsCache.has(key)) ttsCache.delete(key);
  ttsCache.set(key, buf);
  while (ttsCache.size > TTS_CACHE_MAX) {
    const oldest = ttsCache.keys().next().value;
    if (oldest !== undefined) ttsCache.delete(oldest);
    else break;
  }
}

function getStylePrompt(tone: string): string {
  switch (tone) {
    case 'calling':
      return 'Warm, polite Indian English accent with a natural contemporary Indian tone, reassuring and smooth conversational AI voice like ChatGPT voice mode';
    case 'calm':
      return 'Calm, gentle, friendly Indian English accent with a natural Indian conversational tone, relaxed human rhythm like ChatGPT voice mode';
    default:
      return 'Warm, expressive, natural Indian English accent with a friendly contemporary Indian conversational tone, clear intonation and smooth ChatGPT-like human pacing';
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/voice/tts', async (req, res) => {
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      if (!rawText || rawText.length > 400) {
        res.status(400).json({ error: 'Invalid text for speech synthesis.' });
        return;
      }

      const requestedVoice = typeof req.body?.voice === 'string' ? req.body.voice : 'Zephyr';
      const voiceName = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Zephyr';
      const tone = typeof req.body?.tone === 'string' ? req.body.tone : 'prompt';

      const cacheKey = `${voiceName}|${tone}|${rawText}`;
      const cached = getCachedAudio(cacheKey);
      if (cached) {
        res.setHeader('Content-Type', 'audio/wav');
        res.setHeader('Cache-Control', 'private, max-age=3600');
        res.send(cached);
        return;
      }

      if (!ttsAi) {
        res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
        return;
      }

      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: rawText,
                speechMetadata: {
                  style: getStylePrompt(tone),
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'No audio returned from Gemini TTS.' });
        return;
      }

      const wavBuffer = Buffer.from(base64Audio, 'base64');
      setCachedAudio(cacheKey, wavBuffer);

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.send(wavBuffer);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'TTS generation failed';
      console.error('[TTS error]', message);
      res.status(502).json({ error: message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`iDialer server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
