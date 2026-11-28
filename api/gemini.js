const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const SMART_MODELS = [
  { name: "gemini-3.8-flash", supportsThinking: true },
  { name: "gemini-3.8-flash-lite", supportsThinking: true },
  { name: "gemini-3.5-flash", supportsThinking: true },
  { name: "gemini-3.5-flash-lite", supportsThinking: true },
];

const GROQ_TEXT_MODELS = [
  "llama-3.3-70b-versatile",
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "llama-3.1-8b-instant",
];

const GROQ_VISION_MODELS = [
  "meta-llama/llama-4-scout-17b-16e-instruct",
];

// ميزانية مريحة جداً على Vercel (مهلة 60 ثانية)
const OVERALL_BUDGET_MS = 45000;

let rrKeyOffset = 0;
let rrGroqOffset = 0;
const overloadedModelMap = new Map();
const quotaCooldownMap = new Map();
const missingModelMap = new Map();
const badKeyMap = new Map();
const badGroqKeyMap = new Map();
const groqQuotaMap = new Map();

function collectEnvKeys(pluralName, singleName, numberedPrefix) {
  const rawList = [];
  if (process.env[pluralName]) {
    for (const p of String(process.env[pluralName]).split(/[\s,;]+/)) {
      if (p.trim()) rawList.push(p.trim());
    }
  }
  if (process.env[singleName] && String(process.env[singleName]).trim()) {
    rawList.push(String(process.env[singleName]).trim());
  }
  for (let i = 1; i <= 10; i++) {
    const v = process.env[`${numberedPrefix}_${i}`];
    if (v && String(v).trim()) rawList.push(String(v).trim());
  }
  return Array.from(new Set(rawList));
}

function isCoolingDown(map, key) {
  const exp = map.get(key);
  if (!exp) return false;
  if (Date.now() >= exp) {
    map.delete(key);
    return false;
  }
  return true;
}

async function callGeminiModel({
  modelCfg,
  apiKey,
  systemInstruction,
  contents,
  hasImage,
  isWhiteboard,
  isStudyGen = false,
  timeoutMs,
  thinkingMode = "minimal",
}) {
  const cleanModel = String(modelCfg.name || "").replace(/^models\//, "").trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const isJsonMode = Boolean(isWhiteboard || isStudyGen);

  const generationConfig = {
    temperature: isJsonMode ? 0.3 : hasImage ? 0.35 : 0.6,
    maxOutputTokens: isStudyGen ? 2200 : isWhiteboard ? 1500 : hasImage ? 1600 : 1500,
  };

  if (isJsonMode) generationConfig.responseMimeType = "application/json";
  if (modelCfg.supportsThinking) {
    if (thinkingMode === "minimal") {
      generationConfig.thinkingConfig = { thinkingLevel: "minimal" };
    } else if (thinkingMode === "budget0") {
      generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      const reply =
        data?.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || "")
          .join("")
          .trim() || "";
      if (reply) return { ok: true, reply, model: cleanModel, provider: "gemini" };
      return { ok: false, status: 200, error: "أعاد النموذج رداً فارغاً." };
    }
    return { ok: false, status: res.status, error: data?.error?.message || `HTTP ${res.status}` };
  } catch (err) {
    if (err && err.name === "AbortError") {
      return { ok: false, status: 504, timedOut: true, error: "تأخر رد النموذج." };
    }
    return { ok: false, status: 502, error: err?.message || "خطأ شبكة." };
  } finally {
    clearTimeout(timer);
  }
}

async function callGroqModel({
  modelName,
  apiKey,
  systemInstruction,
  history,
  cleanMsg,
  hasImage,
  imgMime,
  imgData,
  isWhiteboard,
  isStudyGen = false,
  timeoutMs,
  useJsonFormat = true,
}) {
  const endpoint = "https://api.groq.com/openai/v1/chat/completions";
  const isJsonMode = Boolean(isWhiteboard || isStudyGen);
  const messages = [{ role: "system", content: systemInstruction }];

  if (!isJsonMode && Array.isArray(history)) {
    for (const h of history.slice(-8)) {
      if (h && h.text) {
        messages.push({
          role: h.role === "model" || h.role === "assistant" ? "assistant" : "user",
          content: String(h.text).slice(0, 1400),
        });
      }
    }
  }

  if (hasImage) {
    messages.push({
      role: "user",
      content: [
        { type: "text", text: cleanMsg.slice(0, 3500) },
        { type: "image_url", image_url: { url: `data:${imgMime};base64,${imgData}` } },
      ],
    });
  } else {
    messages.push({ role: "user", content: cleanMsg.slice(0, 3500) });
  }

  const payload = {
    model: modelName,
    messages,
    temperature: isJsonMode ? 0.3 : hasImage ? 0.35 : 0.6,
    max_tokens: isStudyGen ? 2200 : isWhiteboard ? 1500 : hasImage ? 1500 : 1500,
  };
  if (isJsonMode && useJsonFormat) payload.response_format = { type: "json_object" };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      const reply = String(data?.choices?.[0]?.message?.content || "").trim();
      if (reply) return { ok: true, reply, model: `groq/${modelName}`, provider: "groq" };
      return { ok: false, status: 200, error: "أعاد نموذج Groq رداً فارغاً." };
    }
    return { ok: false, status: res.status, error: data?.error?.message || `HTTP ${res.status}` };
  } catch (err) {
    if (err && err.name === "AbortError") {
      return { ok: false, status: 504, timedOut: true, error: "تأخر رد الخادم الاحتياطي." };
    }
    return { ok: false, status: 502, error: err?.message || "خطأ شبكة مع Groq." };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async (req, res) => {
  for (const [k, v] of Object.entries(CORS_HEADERS)) res.setHeader(k, v);

  if (req.method === "OPTIONS") return res.status(204).end();

  const apiKeys = collectEnvKeys("GEMINI_API_KEYS", "GEMINI_API_KEY", "GEMINI_API_KEY");
  const groqKeys = collectEnvKeys("GROQ_API_KEYS", "GROQ_API_KEY", "GROQ_API_KEY");

  if (req.method === "GET") {
    return res.status(200).json({
      ok: true,
      platform: "vercel",
      version: "v22-vercel-gemini-groq",
      keysCount: apiKeys.length,
      groqKeysCount: groqKeys.length,
      models: SMART_MODELS.map((m) => m.name),
      groqModels: GROQ_TEXT_MODELS,
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  if (!apiKeys.length && !groqKeys.length) {
    return res.status(500).json({
      error: "لم يتم ضبط أي مفتاح API (GEMINI_API_KEY أو GROQ_API_KEY) في متغيرات البيئة داخل Vercel.",
    });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const {
      message = "",
      history = [],
      studentName = "",
      studentGrade = "",
      mode = "",
      image = null,
      imageBase64 = "",
      imageMimeType = "image/jpeg",
    } = body;

    let imgData = "";
    let imgMime = "image/jpeg";
    if (image && typeof image === "object" && image.data) {
      imgData = String(image.data).trim();
      imgMime = String(image.mimeType || "image/jpeg").trim().toLowerCase();
    } else if (imageBase64) {
      imgData = String(imageBase64).trim();
      imgMime = String(imageMimeType || "image/jpeg").trim().toLowerCase();
    }
    if (imgData.startsWith("data:")) {
      const m = imgData.match(/^data:([^;]+);base64,(.+)$/i);
      if (m) {
        imgMime = m[1].toLowerCase();
        imgData = m[2];
      }
    }
    if (imgMime === "image/jpg") imgMime = "image/jpeg";

    const hasImage = Boolean(imgData);
    if (hasImage && !ALLOWED_IMAGE_MIMES.has(imgMime)) {
      return res.status(400).json({ error: "صيغة الصورة غير مدعومة (JPG/PNG/WebP فقط)." });
    }

    let cleanMsg = String(message || "").trim();
    if (!cleanMsg && !hasImage) {
      return res.status(400).json({ error: "الرسالة فارغة." });
    }
    if (!cleanMsg && hasImage) {
      cleanMsg = "اقرأ المسألة في الصورة بدقة واشرح حلها خطوة بخطوة بوضوح مع ذكر القانون والناتج النهائي.";
    }

    const isWhiteboard = cleanMsg.includes('"lessonTitle"') && cleanMsg.includes('"steps"');
    const isStudyGen =
      String(mode || "").toLowerCase() === "study_gen" ||
      (cleanMsg.includes('"flashcards"') && cleanMsg.includes('"quiz"'));
    const isJsonStructured = isWhiteboard || isStudyGen;

    const systemInstruction = isStudyGen
      ? [
          "أنت خبير تصميم اختبارات وبطاقات مراجعة تعليمية في منصة نبراس المعرفة.",
          studentName ? `اسم المستخدم: ${studentName}.` : "",
          studentGrade ? `الصف الدراسي: ${studentGrade}.` : "",
          "اقرأ الصورة المرفقة أو النص بدقة واستخرج أهم المفاهيم والقوانين والأسئلة الامتحانية بإيجاز ووضوح.",
          "أرجع كائن JSON صالح ومكتمل فقط بدون أي نص خارج JSON وبدون علامات markdown، بالهيكل التالي بدقة:",
          '{"title":"عنوان الدرس","subject":"اسم المادة","summary":"ملخص مركز من سطرين","quiz":[{"q":"نص السؤال","options":["خيار 1","خيار 2","خيار 3","خيار 4"],"correctIndex":0,"explanation":"سبب صحة الإجابة باختصار"}],"flashcards":[{"front":"السؤال أو المصطلح","back":"الإجابة المختصرة الدقيقة"}]}',
          "تأكد أن correctIndex رقم صحيح من 0 إلى 3 ويطابق الإجابة الصحيحة فعلاً، وأن جميع الخيارات واضحة ومنطقية باللغة العربية السليمة.",
        ].filter(Boolean).join("\n")
      : isWhiteboard
      ? [
          "أنت أستاذ سوداني متميز وخبير بالمناهج الدراسية في منصة نبراس المعرفة.",
          studentName ? `اسم الطالب: ${studentName}.` : "",
          studentGrade ? `الصف الدراسي: ${studentGrade}.` : "",
          "اجعل الشرح مركزاً وواضحاً في 4 خطوات متكاملة دون حشو طويل.",
          "التزم بإرجاع كائن JSON صالح ومكتمل فقط وفق الهيكل المطلوب دون أي نص خارجه.",
        ].filter(Boolean).join("\n")
      : [
          "أنت المعلم الذكي لمنصة نبراس المعرفة التعليمية، أستاذ متمكن وودود وذكي.",
          studentName ? `اسم الطالب: ${studentName}.` : "",
          studentGrade ? `الصف الدراسي: ${studentGrade}.` : "",
          "افهم قصد الطالب بدقة حتى لو كتب سؤاله بالدارجي السوداني أو باختصار، واربط إجابتك بسياق المحادثة السابقة.",
          "اشرح الفكرة بوضوح وعمق مناسب لصف الطالب بأسلوب منظم ومشجع، مع مثال تطبيقي واضح عند الحاجة.",
        ].filter(Boolean).join("\n");

    const contents = [];
    if (!isJsonStructured && Array.isArray(history)) {
      for (const h of history.slice(-8)) {
        if (h && h.text) {
          contents.push({
            role: h.role === "model" ? "model" : "user",
            parts: [{ text: String(h.text).slice(0, 1400) }],
          });
        }
      }
    }
    const userParts = [];
    if (hasImage) userParts.push({ inlineData: { mimeType: imgMime, data: imgData } });
    userParts.push({ text: cleanMsg.slice(0, 3500) });
    contents.push({ role: "user", parts: userParts });

    const orderedKeyIndices = [];
    if (apiKeys.length) {
      const startOffset = rrKeyOffset % apiKeys.length;
      rrKeyOffset = (rrKeyOffset + 1) % apiKeys.length;
      for (let i = 0; i < apiKeys.length; i++) orderedKeyIndices.push((startOffset + i) % apiKeys.length);
    }

    const orderedGroqIndices = [];
    if (groqKeys.length) {
      const gOffset = rrGroqOffset % groqKeys.length;
      rrGroqOffset = (rrGroqOffset + 1) % groqKeys.length;
      for (let i = 0; i < groqKeys.length; i++) orderedGroqIndices.push((gOffset + i) % groqKeys.length);
    }

    const errorLog = [];
    const startTime = Date.now();
    const hasGroq = groqKeys.length > 0;
    const geminiCap = hasGroq ? 14000 : 25000;

    // 1) تجربة Gemini أولاً بمهلة مريحة
    if (apiKeys.length) {
      for (const modelCfg of SMART_MODELS) {
        if (isCoolingDown(missingModelMap, modelCfg.name) || isCoolingDown(overloadedModelMap, modelCfg.name)) continue;
        for (const keyIdx of orderedKeyIndices) {
          const rem = OVERALL_BUDGET_MS - (Date.now() - startTime);
          if (rem < 3000) break;
          if (isCoolingDown(badKeyMap, keyIdx) || isCoolingDown(quotaCooldownMap, `${keyIdx}:${modelCfg.name}`)) continue;

          const attempt = await callGeminiModel({
            modelCfg,
            apiKey: apiKeys[keyIdx],
            systemInstruction,
            contents,
            hasImage,
            isWhiteboard,
            isStudyGen,
            timeoutMs: Math.min(rem, geminiCap),
            thinkingMode: /^gemini-3/i.test(modelCfg.name) ? "minimal" : "budget0",
          });

          if (attempt.ok) {
            return res.status(200).json({
              reply: attempt.reply,
              model: attempt.model,
              provider: "gemini",
              keySlot: keyIdx + 1,
              mode: isStudyGen ? "study-gen" : (isWhiteboard ? "whiteboard" : "smart-fast"),
            });
          }

          const errText = String(attempt.error || "");
          if (attempt.status === 401 || attempt.status === 403) badKeyMap.set(keyIdx, Date.now() + 120000);
          else if (attempt.status === 404) missingModelMap.set(modelCfg.name, Date.now() + 1800000);
          else if (attempt.status === 503 || attempt.status === 500) overloadedModelMap.set(modelCfg.name, Date.now() + 15000);
          else if (attempt.status === 429) quotaCooldownMap.set(`${keyIdx}:${modelCfg.name}`, Date.now() + 45000);

          errorLog.push(`[K${keyIdx + 1}/${modelCfg.name}] ${attempt.status} - ${errText}`);
          if (attempt.timedOut || attempt.status === 503 || attempt.status === 404) break;
        }
        if (hasGroq && errorLog.length > 0) break;
      }
    }

    // 2) التحويل الفوري لـ Groq الاحتياطي
    if (hasGroq) {
      const modelsToTry = hasImage ? GROQ_VISION_MODELS : GROQ_TEXT_MODELS;
      for (const modelName of modelsToTry) {
        if (isCoolingDown(missingModelMap, `groq:${modelName}`)) continue;
        for (const gIdx of orderedGroqIndices) {
          const rem = OVERALL_BUDGET_MS - (Date.now() - startTime);
          if (rem < 2500) break;
          if (isCoolingDown(badGroqKeyMap, gIdx) || isCoolingDown(groqQuotaMap, `G${gIdx}:${modelName}`)) continue;

          let gRes = await callGroqModel({
            modelName,
            apiKey: groqKeys[gIdx],
            systemInstruction,
            history,
            cleanMsg,
            hasImage,
            imgMime,
            imgData,
            isWhiteboard,
            isStudyGen,
            timeoutMs: Math.min(rem, 15000),
            useJsonFormat: true,
          });

          if (!gRes.ok && gRes.status === 400 && isJsonStructured) {
            gRes = await callGroqModel({
              modelName,
              apiKey: groqKeys[gIdx],
              systemInstruction,
              history,
              cleanMsg,
              hasImage,
              imgMime,
              imgData,
              isWhiteboard,
              isStudyGen,
              timeoutMs: Math.min(rem, 12000),
              useJsonFormat: false,
            });
          }

          if (gRes.ok) {
            return res.status(200).json({
              reply: gRes.reply,
              model: gRes.model,
              provider: "groq",
              keySlot: gIdx + 1,
              mode: isStudyGen ? "study-gen" : (isWhiteboard ? "whiteboard" : "smart-fast"),
            });
          }

          if (gRes.status === 401 || gRes.status === 403) badGroqKeyMap.set(gIdx, Date.now() + 120000);
          else if (gRes.status === 404) missingModelMap.set(`groq:${modelName}`, Date.now() + 1800000);
          else if (gRes.status === 429) groqQuotaMap.set(`G${gIdx}:${modelName}`, Date.now() + 45000);

          errorLog.push(`[G${gIdx + 1}/${modelName}] ${gRes.status} - ${gRes.error}`);
        }
      }
    }

    return res.status(503).json({
      error: "خوادم المعلم الذكي تشهد ضغطاً لحظياً الآن، يرجى إعادة المحاولة بعد بضع ثوانٍ.",
      details: errorLog.slice(0, 4),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
