export const maxDuration = 60;

const GEMINI_MODELS = [
  "gemini-3.8-flash-lite",
  "gemini-3.8-flash",
];

const GROQ_MODELS = [
  "llama-3.1-8b-instant",
  "gemma2-9b-it",
];

function getKeys(names) {
  const out = [];
  for (const name of names) {
    const val = process.env[name];
    if (!val) continue;
    for (const part of val.split(/[\n,]+/)) {
      const k = part.trim().replace(/^["']|["']$/g, "");
      if (k && !out.includes(k)) out.push(k);
    }
  }
  return out;
}

async function fetchWithTimeout(url, options, timeoutMs = 25000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

async function getGroqAvailableModels(apiKey) {
  try {
    const res = await fetchWithTimeout(
      "https://api.groq.com/openai/v1/models",
      { headers: { Authorization: `Bearer ${apiKey}` } },
      8000
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !Array.isArray(data.data)) return [];
    return data.data
      .map((m) => m.id)
      .filter((id) => id && !/whisper|tts|guard|embed/i.test(id));
  } catch {
    return [];
  }
}

async function callGemini(apiKey, model, prompt, systemInstruction, history, imageBase64, mimeType) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const contents = [];

  if (Array.isArray(history)) {
    for (const h of history.slice(-10)) {
      const text = h.text || h.content || (h.parts && h.parts[0]?.text) || "";
      if (!text) continue;
      contents.push({
        role: h.role === "assistant" || h.role === "model" ? "model" : "user",
        parts: [{ text: String(text) }],
      });
    }
  }

  const userParts = [{ text: String(prompt || "مرحباً") }];
  if (imageBase64) {
    const cleanB64 = String(imageBase64).replace(/^data:[^;]+;base64,/, "");
    userParts.push({
      inline_data: { mime_type: mimeType || "image/jpeg", data: cleanB64 },
    });
  }
  contents.push({ role: "user", parts: userParts });

  const payload = { contents };
  if (systemInstruction) {
    payload.systemInstruction = { parts: [{ text: String(systemInstruction) }] };
  }

  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
      25000
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, status: res.status, error: data?.error?.message || res.statusText };
    }

    const reply = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("").trim();
    if (!reply) return { ok: false, status: 500, error: "Empty response" };
    return { ok: true, reply, model, provider: "gemini" };
  } catch (e) {
    return { ok: false, status: 504, error: e.name === "AbortError" ? "Timeout" : e.message };
  }
}

async function callGroq(apiKey, model, prompt, systemInstruction, history) {
  const messages = [];
  if (systemInstruction) {
    messages.push({ role: "system", content: String(systemInstruction) });
  }
  if (Array.isArray(history)) {
    for (const h of history.slice(-10)) {
      const text = h.text || h.content || (h.parts && h.parts[0]?.text) || "";
      if (!text) continue;
      messages.push({
        role: h.role === "assistant" || h.role === "model" ? "assistant" : "user",
        content: String(text),
      });
    }
  }
  messages.push({ role: "user", content: String(prompt || "مرحباً") });

  try {
    const res = await fetchWithTimeout(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model, messages, temperature: 0.7 }),
      },
      15000
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, status: res.status, error: data?.error?.message || res.statusText };
    }

    const reply = data?.choices?.[0]?.message?.content?.trim();
    if (!reply) return { ok: false, status: 500, error: "Empty response" };
    return { ok: true, reply, model, provider: "groq" };
  } catch (e) {
    return { ok: false, status: 504, error: e.name === "AbortError" ? "Timeout" : e.message };
  }
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") return res.status(204).end();

  const geminiKeys = getKeys(["GEMINI_API_KEYS", "GEMINI_API_KEY"]);
  const groqKeys = getKeys(["GROQ_API_KEYS", "GROQ_API_KEY"]);

  if (req.method === "GET") {
    if (req.query?.test === "1") {
      const report = { gemini: [], groq: [], groqModelsFound: [] };
      if (geminiKeys[0]) {
        const r = await callGemini(geminiKeys[0], GEMINI_MODELS[0], "قل: شغال", "", [], null, null);
        report.gemini.push(r.ok ? { ok: true, model: r.model, reply: r.reply } : { ok: false, status: r.status, error: r.error });
      }
      if (groqKeys[0]) {
        const available = await getGroqAvailableModels(groqKeys[0]);
        report.groqModelsFound = available.slice(0, 6);
        const targetModel = available.includes(GROQ_MODELS[0]) ? GROQ_MODELS[0] : (available[0] || GROQ_MODELS[0]);
        const r = await callGroq(groqKeys[0], targetModel, "قل: شغال", "", []);
        report.groq.push(r.ok ? { ok: true, model: r.model, reply: r.reply } : { ok: false, model: targetModel, status: r.status, error: r.error });
      }
      return res.status(200).json(report);
    }

    return res.status(200).json({
      ok: true,
      version: "v25-auto-groq",
      keysCount: geminiKeys.length,
      groqKeysCount: groqKeys.length,
      models: GEMINI_MODELS,
      groqModels: GROQ_MODELS,
    });
  }

  if (!geminiKeys.length && !groqKeys.length) {
    return res.status(500).json({ error: "لا توجد مفاتيح API مضبوطة في Vercel." });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const prompt = body.message || body.prompt || body.text || "";
    const systemInstruction = body.systemInstruction || body.systemPrompt || body.system || "";
    const history = body.history || body.messages || [];
    const imageBase64 = body.imageBase64 || body.image || null;
    const mimeType = body.mimeType || "image/jpeg";

    const errors = [];

    // 1) تجربة Gemini
    for (let i = 0; i < geminiKeys.length; i++) {
      const r = await callGemini(geminiKeys[i], GEMINI_MODELS[0], prompt, systemInstruction, history, imageBase64, mimeType);
      if (r.ok) {
        return res.status(200).json({
          reply: r.reply,
          text: r.reply,
          response: r.reply,
          provider: r.provider,
          model: r.model,
        });
      }
      errors.push(`[Gemini K${i + 1}] ${r.status}: ${r.error}`);
      if (r.status === 504) break;
    }

    // 2) التحويل الفوري إلى Groq مع اختيار تلقائي للنموذج المتاح
    for (let i = 0; i < groqKeys.length; i++) {
      let modelsToTry = [...GROQ_MODELS];
      for (const model of modelsToTry) {
        const r = await callGroq(groqKeys[i], model, prompt, systemInstruction, history);
        if (r.ok) {
          return res.status(200).json({
            reply: r.reply,
            text: r.reply,
            response: r.reply,
            provider: r.provider,
            model: r.model,
          });
        }
        errors.push(`[Groq G${i + 1}/${model}] ${r.status}: ${r.error}`);
        if (r.status === 401 || r.status === 403) break;
      }

      // إذا فشلت الأسماء الافتراضية، اجلب نموذجاً متاحاً تلقائياً من حساب Groq
      const liveModels = await getGroqAvailableModels(groqKeys[i]);
      if (liveModels.length > 0) {
        const r = await callGroq(groqKeys[i], liveModels[0], prompt, systemInstruction, history);
        if (r.ok) {
          return res.status(200).json({
            reply: r.reply,
            text: r.reply,
            response: r.reply,
            provider: r.provider,
            model: r.model,
          });
        }
        errors.push(`[Groq Auto/${liveModels[0]}] ${r.status}: ${r.error}`);
      }
    }

    return res.status(503).json({
      error: "فشل الاتصال بجميع المفاتيح المتاحة.",
      details: errors,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
