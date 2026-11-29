export const maxDuration = 60;

const GEMINI_MODELS = [
  "gemini-3.8-flash-lite",
  "gemini-3.8-flash",
];

const GROQ_MODELS = [
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
  "gemma2-9b-it",
];

function getKeys(names) {
  const out = [];
  for (const name of names) {
    const val = process.env[name];
    if (!val) continue;
    for (const part of val.split(/[\n,;]+/)) {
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

async function callGemini(apiKey, model, prompt, systemInstruction, history, imageBase64, mimeType, temperature = 0.7) {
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

  const safeTemp = Math.max(0.2, Math.min(1.1, Number(temperature) || 0.7));
  const payload = { contents, generationConfig: { temperature: safeTemp } };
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

async function callGroq(apiKey, model, prompt, systemInstruction, history, temperature = 0.7) {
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
        body: JSON.stringify({ model, messages, temperature: Math.max(0.2, Math.min(1.1, Number(temperature) || 0.7)) }),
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
      version: "v26-auto-groq-full",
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
    const prompt = String(body.message || body.prompt || body.text || "").trim();
    const history = body.history || body.messages || [];
    const studentName = String(body.studentName || "").trim();
    const studentGrade = String(body.studentGrade || "").trim();
    const mode = String(body.mode || "").toLowerCase().trim();
    const reqTemp = body.temperature !== undefined ? Math.max(0.2, Math.min(1.1, Number(body.temperature) || 0.7)) : 0.7;

    // دعم كل صيغ الصور (سواء كائن {data, mimeType} أو string base64)
    let imageBase64 = null;
    let mimeType = body.imageMimeType || body.mimeType || "image/jpeg";
    if (body.image && typeof body.image === "object" && body.image.data) {
      imageBase64 = String(body.image.data).trim();
      if (body.image.mimeType) mimeType = String(body.image.mimeType).trim();
    } else if (typeof body.imageBase64 === "string" && body.imageBase64.trim()) {
      imageBase64 = body.imageBase64.trim();
    } else if (typeof body.image === "string" && body.image.trim()) {
      imageBase64 = body.image.trim();
    }
    if (imageBase64 && imageBase64.startsWith("data:")) {
      const m = imageBase64.match(/^data:([^;]+);base64,(.+)$/i);
      if (m) {
        mimeType = m[1].toLowerCase();
        imageBase64 = m[2];
      }
    }

    // تحديد التعليمات المنهجية (يدعم التخصيص المباشر من التحديات والامتحانات أو الوضع الافتراضي للمعلم الذكي)
    let systemInstruction = body.systemInstruction || body.systemPrompt || body.system || "";
    if (!systemInstruction) {
      const isStudyGen = mode === "study_gen" || (prompt.includes('"flashcards"') && prompt.includes('"quiz"'));
      const isWhiteboard = prompt.includes('"lessonTitle"') && prompt.includes('"steps"');
      if (isStudyGen) {
        systemInstruction = [
          "أنت خبير تصميم اختبارات وبطاقات مراجعة تعليمية في منصة نبراس المعرفة.",
          studentName ? `اسم المستخدم: ${studentName}.` : "",
          studentGrade ? `الصف الدراسي: ${studentGrade}.` : "",
          "أرجع كائن JSON صالح ومكتمل فقط بدون أي نص خارج JSON وبدون علامات markdown بالهيكل التالي:",
          '{"title":"عنوان الدرس","subject":"اسم المادة","summary":"ملخص مركز","quiz":[{"q":"نص السؤال","options":["خيار 1","خيار 2","خيار 3","خيار 4"],"correctIndex":0,"explanation":"الشرح"}],"flashcards":[{"front":"السؤال","back":"الإجابة"}]}',
        ].filter(Boolean).join("\n");
      } else if (isWhiteboard) {
        systemInstruction = [
          "أنت أستاذ سوداني متميز وخبير بالمناهج الدراسية في منصة نبراس المعرفة.",
          studentName ? `اسم الطالب: ${studentName}.` : "",
          studentGrade ? `الصف الدراسي: ${studentGrade}.` : "",
          "التزم بإرجاع كائن JSON صالح ومكتمل فقط وفق الهيكل المطلوب دون أي نص خارجه.",
        ].filter(Boolean).join("\n");
      } else {
        systemInstruction = [
          "أنت المعلم الذكي لمنصة نبراس المعرفة التعليمية، أستاذ متمكن وودود وذكي.",
          studentName ? `اسم الطالب: ${studentName}.` : "",
          studentGrade ? `الصف الدراسي: ${studentGrade}.` : "",
          "اشرح الفكرة بوضوح وعمق مناسب لصف الطالب بأسلوب منظم ومشجع.",
        ].filter(Boolean).join("\n");
      }
    }

    const errors = [];

    // 1) تجربة Gemini
    for (let i = 0; i < geminiKeys.length; i++) {
      const r = await callGemini(geminiKeys[i], GEMINI_MODELS[0], prompt, systemInstruction, history, imageBase64, mimeType, reqTemp);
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
      for (const model of GROQ_MODELS) {
        const r = await callGroq(groqKeys[i], model, prompt, systemInstruction, history, reqTemp);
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

      const liveModels = await getGroqAvailableModels(groqKeys[i]);
      if (liveModels.length > 0) {
        const r = await callGroq(groqKeys[i], liveModels[0], prompt, systemInstruction, history, reqTemp);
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
