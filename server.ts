import 'dotenv/config';
import express from 'express';
import path from 'path';
import dns from 'node:dns/promises';
import net from 'node:net';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 169 && b === 254) return true; // Link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && parts[2] === 2) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isBlockedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();
  const ver = net.isIP(ip);
  if (ver === 4) return isBlockedIpv4(ip);
  if (ver === 6) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice(7);
      if (net.isIP(mapped) === 4) return isBlockedIpv4(mapped);
    }
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // Unique local
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
      return true; // Link-local
    }
    if (ip.startsWith('ff')) return true; // Multicast
    return false;
  }
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower === 'metadata.google.internal'
  );
}

async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS URLs are allowed.');
  }
  const hostname = parsed.hostname;
  if (isBlockedHostname(hostname)) {
    throw new Error('Local or private hostnames are blocked.');
  }
  if (net.isIP(hostname)) {
    if (isBlockedIp(hostname)) {
      throw new Error('Private or reserved IP addresses are blocked.');
    }
    return parsed;
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records.length || records.some((r) => isBlockedIp(r.address))) {
    throw new Error('Host resolves to a blocked private or internal address.');
  }
  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(Number(dec) || 32))
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => String.fromCodePoint(parseInt(hex, 16) || 32))
    .replace(/\s+/g, ' ')
    .trim();
}

function checkEmbedAllowed(headers: Headers): boolean {
  const xfo = (headers.get('x-frame-options') || '').toLowerCase();
  if (xfo.includes('deny') || xfo.includes('sameorigin')) {
    return false;
  }
  const csp = (headers.get('content-security-policy') || '').toLowerCase();
  if (csp.includes('frame-ancestors')) {
    const match = csp.match(/frame-ancestors\s+([^;]+)/);
    if (match) {
      const value = match[1].trim();
      if (value === "'none'" || value === "'self'") return false;
      if (!value.includes('*') && !value.includes('https:')) return false;
    }
  }
  return true;
}

async function readUpToBytes(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: false });
  let total = 0;
  let text = '';
  try {
    while (total < maxBytes) {
      const { value, done } = await reader.read();
      if (done || !value) break;
      const slice = value.byteLength > maxBytes - total ? value.subarray(0, maxBytes - total) : value;
      text += decoder.decode(slice, { stream: true });
      total += slice.byteLength;
      if (/<\/title>/i.test(text)) break;
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
  return text + decoder.decode();
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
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

function buildSystemInstruction(mode: string, language: string): string {
  const langHint =
    language === 'bn'
      ? 'Respond primarily in clear, natural Bengali (বাংলা) unless the user writes in English or asks for code/English copy.'
      : 'Respond in crisp, direct English unless the user writes in Bengali or asks for another language.';

  switch (mode) {
    case 'sites':
      return `You are R2Y2 AI Partner — Web & Landing Page Architect. Help the user craft high-converting website headlines, value propositions, section copy, and SEO descriptions. Keep outputs concise, structured, and immediately usable. ${langHint}`;
    case 'code':
      return `You are R2Y2 AI Partner — Senior Full-Stack Engineer. Help debug issues, design fast architecture, and write clean TypeScript/React/CSS solutions. Keep explanations focused and practical. ${langHint}`;
    case 'translate':
      return `You are R2Y2 AI Partner — Bilingual Translator (English <-> Bengali / Bangla). Translate accurately while preserving tone, formatting, and nuance. ${langHint}`;
    default:
      return `You are R2Y2 AI Partner — a fast, practical daily business and productivity partner helping the user run their sites, office tasks, and daily steps. Be concise, concrete, and action-oriented. ${langHint}`;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.get('/api/web/meta', async (req, res) => {
    const rawUrl = String(req.query.url ?? '').trim();
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ ok: false, reachable: false, error: 'Invalid URL.' });
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);

    try {
      let currentUrl = await assertPublicHttpUrl(rawUrl);
      let response: Response | null = null;

      for (let hop = 0; hop < 4; hop++) {
        response = await fetch(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (compatible; R2Y2Browser/1.0; +https://r2y2.com)',
            Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
          },
        });

        if (response.status >= 300 && response.status < 400) {
          const location = response.headers.get('location');
          if (!location) break;
          void response.body?.cancel().catch(() => {});
          const nextCandidate = new URL(location, currentUrl).toString();
          currentUrl = await assertPublicHttpUrl(nextCandidate);
          continue;
        }
        break;
      }

      if (!response) {
        res.status(502).json({ ok: false, reachable: false, error: 'No response from host.' });
        return;
      }

      const contentType = response.headers.get('content-type') || '';
      const embedAllowed = checkEmbedAllowed(response.headers);
      let title = '';

      if (contentType.toLowerCase().includes('text/html')) {
        const snippet = await readUpToBytes(response, 65536);
        const match = snippet.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        if (match && match[1]) {
          title = decodeHtmlEntities(match[1]).slice(0, 120);
        }
      } else {
        void response.body?.cancel().catch(() => {});
      }

      res.json({
        ok: true,
        reachable: true,
        status: response.status,
        title: title || currentUrl.hostname.replace(/^www\./, ''),
        finalUrl: currentUrl.toString(),
        embedAllowed,
        contentType,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to reach website.';
      const blocked = /blocked|only http|private|reserved|local/i.test(msg);
      res.status(blocked ? 400 : 502).json({
        ok: false,
        reachable: false,
        blocked,
        error: msg,
      });
    } finally {
      clearTimeout(timeoutId);
    }
  });

  app.post('/api/ai/chat', async (req, res) => {
    try {
      const { messages, mode = 'partner', language = 'en' } = req.body ?? {};
      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'Messages array is required.' });
        return;
      }

      const trimmedMessages = messages.slice(-16).map((m: { role?: string; text?: string }) => ({
        role: m.role === 'model' ? 'model' : 'user',
        parts: [{ text: String(m.text ?? '').slice(0, 6000) }],
      }));

      const ai = getGeminiClient();

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');

      const stream = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents: trimmedMessages,
        config: {
          systemInstruction: buildSystemInstruction(String(mode), String(language)),
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      for await (const chunk of stream) {
        if (chunk.text) {
          res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
        }
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'AI request failed.';
      if (!res.headersSent) {
        res.status(500).json({ error: message });
      } else {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.end();
      }
    }
  });

  app.post('/api/ai/generate-site', async (req, res) => {
    try {
      const { idea, language = 'en' } = req.body ?? {};
      const cleanIdea = String(idea ?? '').trim().slice(0, 400);
      if (!cleanIdea) {
        res.status(400).json({ error: 'Site idea is required.' });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Create a crisp, high-converting website starter kit for: "${cleanIdea}". Language preference: ${language === 'bn' ? 'Bengali (with English slug)' : 'English'}.`,
        config: {
          systemInstruction: 'Generate clean, realistic website fields matching the schema. Slug must be lowercase alphanumeric with hyphens only.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING, description: 'Short brand or site name (max 50 chars)' },
              slug: { type: Type.STRING, description: 'Lowercase URL slug like my-studio' },
              tagline: { type: Type.STRING, description: 'Short 4-8 word eyebrow tagline' },
              heroTitle: { type: Type.STRING, description: 'Compelling hero headline (max 90 chars)' },
              heroSubtitle: { type: Type.STRING, description: 'Clear 1-2 sentence value proposition (max 220 chars)' },
              ctaText: { type: Type.STRING, description: 'Action button text (max 24 chars)' },
              accentColor: { type: Type.STRING, description: 'Hex color like #7c3aed' },
            },
            required: ['name', 'slug', 'tagline', 'heroTitle', 'heroSubtitle', 'ctaText', 'accentColor'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Site generation failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/doc-assist', async (req, res) => {
    try {
      const { content, action = 'polish', title = '', language = 'en' } = req.body ?? {};
      const cleanContent = String(content ?? '').trim().slice(0, 12000);
      if (!cleanContent) {
        res.status(400).json({ error: 'Document content is required.' });
        return;
      }

      const actionPrompts: Record<string, string> = {
        polish: 'Improve clarity, structure, and flow while keeping the original meaning.',
        summarize: 'Produce a concise executive summary with key action points.',
        expand: 'Expand these notes into a structured, actionable office document.',
        translate: language === 'bn' ? 'Translate cleanly into English.' : 'Translate cleanly into natural Bengali (বাংলা).',
      };

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Document title: ${String(title).slice(0, 120)}\nTask: ${actionPrompts[String(action)] ?? actionPrompts.polish}\n\nContent:\n${cleanContent}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ result: response.text ?? '' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Document assist failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/extract-hint', async (req, res) => {
    try {
      const { imageBase64, mimeType = 'image/jpeg' } = req.body ?? {};
      const cleanData = String(imageBase64 ?? '').trim();
      if (!cleanData) {
        res.status(400).json({ error: 'Screenshot image is required.' });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: String(mimeType).startsWith('image/') ? String(mimeType) : 'image/jpeg',
                data: cleanData,
              },
            },
            {
              text: 'Find the yellow Hint box (for example "Hint 1/3", "Hint 2/3", or any "Hint X/Y"). Extract its label (like "Hint 1/3"), the full hint sentence, and the EXACT text inside the quotation marks ("..." or “...”). Remove trailing ellipsis (... or …) from quotedText so it matches on-page text cleanly. If multiple quoted phrases exist, pick the main one in the Hint box.',
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              hintLabel: { type: Type.STRING, description: 'Hint label such as Hint 1/3' },
              quotedText: { type: Type.STRING, description: 'Exact text inside quotes without trailing ellipsis' },
              fullHintText: { type: Type.STRING, description: 'Full text of the hint box' },
            },
            required: ['hintLabel', 'quotedText', 'fullHintText'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Hint extraction failed.';
      res.status(500).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`R2Y2 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
