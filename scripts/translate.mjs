/**
 * Traducción automática al español con la API de Claude.
 *
 * - Solo se ejecuta si existe la variable ANTHROPIC_API_KEY (secreto del repositorio).
 * - Solo traduce noticias nuevas: las ya traducidas se reutilizan del news.json publicado.
 * - Modelo configurable con TRANSLATE_MODEL (por defecto claude-opus-5-5).
 * - Límite de noticias por ejecución con TRANSLATE_MAX_PER_RUN (por defecto 120).
 */
import Anthropic from '@anthropic-ai/sdk';

const DEFAULT_MODEL = 'claude-opus-5-5';
const CHUNK = 6;               // noticias por petición
const CONCURRENCY = 3;         // peticiones en paralelo
const CONTENT_CHARS = 2000;    // texto del cuerpo que se traduce por noticia

const SYSTEM = `Eres un traductor técnico. Traduces noticias de tecnología (Java, Linux y ciberseguridad) al español de España.
Reglas:
- Traduce con naturalidad, como lo escribiría un periodista técnico español.
- No traduzcas nombres propios, productos, proyectos, comandos, código, rutas, identificadores (CVE-…, JEP …) ni números de versión.
- Mantén los términos técnicos que se usan en inglés en español (por ejemplo: exploit, ransomware, kernel, framework, release candidate).
- No añadas, resumas ni omitas información. Conserva los "•" del inicio de las viñetas.
- Devuelve exactamente un elemento por cada noticia de entrada, con el mismo id y el mismo número de párrafos.`;

const SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          summary: { type: 'string' },
          content: { type: 'array', items: { type: 'string' } },
        },
        required: ['id', 'title', 'summary', 'content'],
        additionalProperties: false,
      },
    },
  },
  required: ['items'],
  additionalProperties: false,
};

function trimContent(paragraphs) {
  const out = [];
  let total = 0;
  for (const p of paragraphs ?? []) {
    if (total >= CONTENT_CHARS) break;
    out.push(p);
    total += p.length;
  }
  return out;
}

async function translateChunk(client, model, chunk) {
  const payload = chunk.map((i) => ({ id: i.id, title: i.title, summary: i.summary, content: trimContent(i.content) }));
  const params = {
    model,
    max_tokens: 16000,
    system: SYSTEM,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{ role: 'user', content: `Traduce estas noticias al español:\n\n${JSON.stringify(payload)}` }],
  };

  // Los modelos Opus 5.5 / Sonnet 5.5 / Fable admiten reintento en otro modelo si el primero rechaza la petición
  const supportsFallback = /^claude-(opus-5-5|sonnet-5-5|fable-5)/.test(model);
  const response = supportsFallback
    ? await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
    : await client.messages.create(params);

  if (response.stop_reason === 'refusal') throw new Error('el modelo rechazó la petición');
  if (response.stop_reason === 'max_tokens') throw new Error('respuesta truncada (max_tokens)');
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  const parsed = JSON.parse(text);
  return { items: parsed.items, usage: response.usage };
}

/**
 * Traduce in situ las noticias que lo necesitan.
 * @returns {Promise<{translated:number, failed:number, skipped:boolean}>}
 */
export async function translateItems(items, { client, model, maxPerRun, log = console.log } = {}) {
  if (!client && !process.env.ANTHROPIC_API_KEY) {
    log('ⓘ Sin ANTHROPIC_API_KEY: las noticias en inglés no se traducen.');
    return { translated: 0, failed: 0, skipped: true };
  }
  client ??= new Anthropic();
  model ??= process.env.TRANSLATE_MODEL || DEFAULT_MODEL;
  maxPerRun ??= Number(process.env.TRANSLATE_MAX_PER_RUN || 120);

  const pending = items.filter((i) => i.lang !== 'es' && !i.translated).slice(0, maxPerRun);
  if (!pending.length) return { translated: 0, failed: 0, skipped: false };

  const chunks = [];
  for (let i = 0; i < pending.length; i += CHUNK) chunks.push(pending.slice(i, i + CHUNK));

  let translated = 0, failed = 0, inTok = 0, outTok = 0, next = 0;
  const byId = new Map(pending.map((i) => [i.id, i]));

  const worker = async () => {
    while (next < chunks.length) {
      const chunk = chunks[next++];
      try {
        const { items: result, usage } = await translateChunk(client, model, chunk);
        inTok += usage?.input_tokens ?? 0;
        outTok += usage?.output_tokens ?? 0;
        for (const t of result) {
          const item = byId.get(t.id);
          if (!item || !t.title?.trim()) continue;
          item.originalTitle = item.title;
          item.title = t.title.trim();
          item.summary = t.summary.trim();
          if (t.content?.length) item.content = t.content.map((p) => p.trim()).filter(Boolean);
          item.translated = true;
          translated++;
        }
        failed += chunk.filter((c) => !c.translated).length;
      } catch (err) {
        failed += chunk.length;
        const kind = err instanceof Anthropic.AuthenticationError ? 'clave de API no válida'
          : err instanceof Anthropic.RateLimitError ? 'límite de uso alcanzado'
          : err instanceof Anthropic.APIError ? `error ${err.status} de la API`
          : err.message;
        log(`✗ Traducción fallida (${chunk.length} noticias): ${kind}`);
        if (err instanceof Anthropic.AuthenticationError) { next = chunks.length; }
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, chunks.length) }, worker));

  log(`🌐 Traducidas ${translated} noticias con ${model} (${inTok} tokens de entrada, ${outTok} de salida)${failed ? ` · ${failed} pendientes para la próxima ejecución` : ''}`);
  return { translated, failed, skipped: false };
}
