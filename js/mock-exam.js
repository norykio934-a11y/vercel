// Nibras Al-Maarefah — Official Mock Exam Simulator & Offline Study Packs (Strict Subject Isolation + AI Generator)
import {
    db,
    appData,
    currentLoggedInUser,
    gradeNames,
    reverseGradeNames,
    escapeHtml,
    normalizeQuizQuestions,
    playGentleChime,
    doc,
    updateDoc,
    increment
} from './core.js';

const MOCK_REWARD_GEMS = 30;
const MOCK_MAX_REWARDED_DAY = 2;

const DEFAULT_ME_SUBJECTS = {
    p: ['اللغة العربية', 'الرياضيات', 'العلوم', 'اللغة الإنجليزية', 'التربية الإسلامية', 'الدراسات الاجتماعية'],
    m: ['اللغة العربية', 'الرياضيات', 'العلوم', 'اللغة الإنجليزية', 'التربية الإسلامية', 'التاريخ', 'الجغرافيا'],
    s_sci: ['الفيزياء', 'الكيمياء', 'الرياضيات', 'الأحياء', 'اللغة العربية', 'اللغة الإنجليزية', 'علوم الحاسوب', 'التربية الإسلامية'],
    s_lit: ['اللغة العربية', 'اللغة الإنجليزية', 'الرياضيات الأساسية', 'التاريخ', 'الجغرافيا', 'الدراسات الإسلامية', 'الاقتصاد'],
    u: ['اللغة الإنجليزية', 'علوم الحاسوب', 'الفيزياء', 'الكيمياء', 'الرياضيات', 'الأحياء والطب']
};

const OFFLINE_FALLBACK_BANK = [
    // اللغة الإنجليزية (بنك مستقل وموسّع)
    { subject: 'اللغة الإنجليزية', q: 'Choose the correct form: "She ____ to school every morning."', options: ['go', 'goes', 'going', 'gone'], correctIndex: 1 },
    { subject: 'اللغة الإنجليزية', q: 'The past tense of the irregular verb "write" is:', options: ['writed', 'written', 'wrote', 'writing'], correctIndex: 2 },
    { subject: 'اللغة الإنجليزية', q: 'They have lived in Sudan ____ ten years.', options: ['since', 'for', 'from', 'during'], correctIndex: 1 },
    { subject: 'اللغة الإنجليزية', q: 'If I ____ enough money, I would buy a new laptop.', options: ['have', 'had', 'has', 'having'], correctIndex: 1 },
    { subject: 'اللغة الإنجليزية', q: 'The book ____ by a famous Sudanese author in 1966.', options: ['wrote', 'was written', 'is writing', 'has wrote'], correctIndex: 1 },
    { subject: 'اللغة الإنجليزية', q: 'Which word is a synonym for "enormous"?', options: ['tiny', 'huge', 'narrow', 'weak'], correctIndex: 1 },
    { subject: 'اللغة الإنجليزية', q: 'He is very good ____ solving math problems.', options: ['in', 'on', 'at', 'with'], correctIndex: 2 },
    { subject: 'اللغة الإنجليزية', q: 'By the time we arrived at the station, the train ____.', options: ['leaves', 'has left', 'had left', 'will leave'], correctIndex: 2 },
    { subject: 'اللغة الإنجليزية', q: 'Choose the correct comparative form: "This exam is ____ than the last one."', options: ['easy', 'more easy', 'easier', 'easiest'], correctIndex: 2 },
    { subject: 'اللغة الإنجليزية', q: 'Neither Ahmed ____ Ali was absent yesterday.', options: ['or', 'nor', 'and', 'but'], correctIndex: 1 },
    { subject: 'اللغة الإنجليزية', q: 'We look forward to ____ from you soon.', options: ['hear', 'hearing', 'heard', 'hears'], correctIndex: 1 },
    { subject: 'اللغة الإنجليزية', q: 'The antonym of "generous" is:', options: ['kind', 'selfish', 'polite', 'brave'], correctIndex: 1 },
    { subject: 'اللغة الإنجليزية', q: 'She asked me where I ____.', options: ['live', 'lived', 'do live', 'am live'], correctIndex: 1 },
    { subject: 'اللغة الإنجليزية', q: 'You ____ wear a seatbelt while driving. It is the law.', options: ['must', 'might', 'could', 'would'], correctIndex: 0 },
    { subject: 'اللغة الإنجليزية', q: 'There isn’t ____ sugar left in the jar.', options: ['many', 'few', 'much', 'several'], correctIndex: 2 },
    // الفيزياء
    { subject: 'الفيزياء', q: 'تُقاس الطاقة الكهربائية في النظام الدولي بوحدة:', options: ['الجول (J)', 'الأمبير (A)', 'الأوم (Ω)', 'الفولت (V)'], correctIndex: 0 },
    { subject: 'الفيزياء', q: 'حسب قانون أوم، إذا زادت المقاومة للضعف عند ثبوت الجهد فإن شدة التيار:', options: ['تتضاعف', 'تقل إلى النصف', 'تبقى ثابتة', 'تنعدم'], correctIndex: 1 },
    { subject: 'الفيزياء', q: 'معدل تغيّر السرعة بالنسبة للزمن يُعرَّف بـ:', options: ['الإزاحة', 'العجلة (التسارع)', 'الكتلة', 'القدرة'], correctIndex: 1 },
    { subject: 'الفيزياء', q: 'وحدة قياس القدرة الكهربائية هي:', options: ['النيوتن', 'الواط (W)', 'الكولوم', 'التسلا'], correctIndex: 1 },
    // الكيمياء
    { subject: 'الكيمياء', q: 'العدد الذري للعنصر يساوي عدد:', options: ['النيوترونات', 'البروتونات في النواة', 'الكتل الذرية', 'الروابط التساهمية'], correctIndex: 1 },
    { subject: 'الكيمياء', q: 'المحلول الذي قيمته الهيدروجينية pH = 3 يُصنَّف بأنه:', options: ['حمضي', 'متعادل', 'قاعدي ضعيف', 'قاعدي قوي'], correctIndex: 0 },
    { subject: 'الكيمياء', q: 'الرابطة التي تنشأ نتيجة تشارك ذرتين في زوج من الإلكترونات هي:', options: ['الأيونية', 'التساهمية', 'الفلزية', 'الهيدروجينية'], correctIndex: 1 },
    // الرياضيات
    { subject: 'الرياضيات', q: 'إذا كان 2x + 6 = 18 فإن قيمة x تساوي:', options: ['4', '5', '6', '7'], correctIndex: 2 },
    { subject: 'الرياضيات', q: 'مشتقة الدالة f(x) = x³ بالنسبة لـ x هي:', options: ['3x', '3x²', 'x²', '2x³'], correctIndex: 1 },
    { subject: 'الرياضيات', q: 'مجموع زوايا المثلث الداخلية يساوي:', options: ['90°', '180°', '270°', '360°'], correctIndex: 1 },
    // الأحياء
    { subject: 'الأحياء', q: 'تُعرف الميتوكندريا في الخلية بأنها مركز:', options: ['تخزين الماء', 'إنتاج الطاقة (ATP)', 'البناء الضوئي', 'الانقسام النووي'], correctIndex: 1 },
    { subject: 'الأحياء', q: 'الوعاء الدموي الذي ينقل الدم من القلب إلى أنحاء الجسم هو:', options: ['الوريد', 'الشريان', 'الشعيرات اللمفية', 'الصمام'], correctIndex: 1 },
    // اللغة العربية
    { subject: 'اللغة العربية', q: 'علامة رفع جمع المذكر السالم هي:', options: ['الضمة', 'الألف', 'الواو', 'الياء'], correctIndex: 2 },
    { subject: 'اللغة العربية', q: 'الفعل المضارع المنصوب بعد "أنْ" أو "لنْ" علامة نصبه الأصلية:', options: ['الفتحة', 'الضمة', 'السكون', 'الكسرة'], correctIndex: 0 }
];

let meQuestions = [];
let meAnswers = {};
let meFlagged = {};
let meCurrentIdx = 0;
let meTimerId = null;
let meSecLeft = 0;
let meActive = false;
let meSubmitted = false;
let meExamTitle = '';
let meGenerating = false;

let meOfflineCards = [];
let meOfflineCardIdx = 0;
let meOfflineCardFlipped = false;

function normalizeSubj(s) {
    return String(s || '').trim().toLowerCase()
        .replace(/[إأآا]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ');
}

function isEnglishSubj(s) {
    const n = normalizeSubj(s);
    return n.includes('انجليز') || n.includes('english') || n.includes('انقليز');
}

function subjMatches(a, b) {
    if (!a || !b) return false;
    if (isEnglishSubj(a) && isEnglishSubj(b)) return true;
    const na = normalizeSubj(a);
    const nb = normalizeSubj(b);
    return na === nb || na.includes(nb) || nb.includes(na);
}

function shuffleArr(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
}

function shuffleQOptions(item) {
    const opts = Array.isArray(item.options) ? item.options.slice(0, 4).map(o => String(o || '').trim()) : [];
    const correctIdx = Math.max(0, Math.min(opts.length - 1, Number(item.correctIndex) || 0));
    const mixed = shuffleArr(opts.map((t, i) => ({ t, ok: i === correctIdx })));
    return {
        subject: item.subject || 'مادة عامة',
        q: String(item.q || '').trim(),
        options: mixed.map(x => x.t),
        correctIndex: Math.max(0, mixed.findIndex(x => x.ok))
    };
}

function getMeSeenKey(subj = 'ALL') {
    const uid = currentLoggedInUser ? String(currentLoggedInUser.id || 'guest') : 'guest';
    const sKey = normalizeSubj(subj || 'ALL').replace(/[^a-z0-9؀-ۿ]/gi, '_') || 'all';
    return 'nibras_me_seen_v3_' + uid + '_' + sKey;
}

function getMeSeenList(subj = 'ALL') {
    try {
        const raw = localStorage.getItem(getMeSeenKey(subj));
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
}

function recordMeSeen(questions, subj = 'ALL') {
    try {
        const prev = getMeSeenList(subj);
        const added = (questions || []).map(x => String(x.q || '').trim().slice(0, 95)).filter(Boolean);
        localStorage.setItem(getMeSeenKey(subj), JSON.stringify(Array.from(new Set([...added, ...prev])).slice(0, 180)));
    } catch (_) {}
}

function isMeSimilar(a, b) {
    const na = normalizeSubj(a).replace(/[^؀-ۿa-z0-9\s]/gi, ' ').trim();
    const nb = normalizeSubj(b).replace(/[^؀-ۿa-z0-9\s]/gi, ' ').trim();
    if (!na || !nb) return false;
    if (na === nb) return true;
    const sa = new Set(na.split(' ').filter(w => w.length >= 2));
    const sb = new Set(nb.split(' ').filter(w => w.length >= 2));
    if (!sa.size || !sb.size) return false;
    let inter = 0;
    for (const w of sa) if (sb.has(w)) inter++;
    return (inter / (sa.size + sb.size - inter)) >= 0.55;
}

function parseAiMockJson(rawText, subjectFilter) {
    let cleaned = String(rawText || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
    let arr = null;
    try {
        const p = JSON.parse(cleaned);
        arr = Array.isArray(p) ? p : (p.questions || p.quiz || null);
    } catch (_) {
        const s = cleaned.indexOf('[');
        const e = cleaned.lastIndexOf(']');
        if (s >= 0 && e > s) {
            arr = JSON.parse(cleaned.slice(s, e + 1).replace(/,\s*([}\]])/g, '$1'));
        }
    }
    if (!Array.isArray(arr)) return [];
    const wantEnglish = subjectFilter !== 'ALL' && isEnglishSubj(subjectFilter);
    const out = [];
    for (const it of arr) {
        if (!it || !it.q || !Array.isArray(it.options) || it.options.length < 4) continue;
        const qStr = String(it.q).trim();
        if (wantEnglish && !/[A-Za-z]{3,}/.test(qStr)) continue;
        const forcedSubj = (subjectFilter && subjectFilter !== 'ALL') ? subjectFilter : String(it.subject || 'مقرر دراسي').trim();
        out.push(shuffleQOptions({
            subject: forcedSubj,
            q: qStr,
            options: it.options.slice(0, 4),
            correctIndex: Number(it.correctIndex) || 0
        }));
    }
    return out;
}

async function generateAiMockBatch(gradeCode, gradeName, subjectVal, batchCount, diffKey, existingSnippets, batchIdx = 0) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return [];
    const diffAr = diffKey === 'easy' ? 'سهل ومباشر' : (diffKey === 'hard' ? 'صعب وبمستوى امتحانات الشهادة والتميز' : 'متوسط ومتوازن');
    const wantEnglish = subjectVal !== 'ALL' && isEnglishSubj(subjectVal);
    const seed = Math.random().toString(36).slice(2, 8) + '-' + Date.now();
    const avoid = [...existingSnippets, ...getMeSeenList(subjectVal)].slice(0, 32);

    let ctx = { contextText: '', hasExtractedBookText: false, allowedSubjects: [] };
    if (typeof window.buildNibrasCurriculumContext === 'function') {
        try {
            ctx = await window.buildNibrasCurriculumContext(gradeCode, subjectVal, {
                sliceIndex: batchIdx + Math.floor(Math.random() * 3),
                totalSlices: 4
            });
        } catch (_) {}
    }

    const sysPrompt = wantEnglish
        ? 'You are a strict Sudanese English exam generator. Base your questions strictly on the provided repository books/curriculum for this grade. Return ONLY a valid JSON array with ZERO markdown or extra text. Every question and all 4 options MUST be 100% in English Language. NEVER include any other subject.'
        : 'أنت مولّد امتحانات أكاديمي للمنهج السوداني في منصة نبراس المعرفة. التزم التزاماً صارماً بكتب ومقررات الصف المرفوعة في المستودع المرفقة أدناه، ويُمنع منعاً باتاً وضع أي سؤال من خارج الصف أو المادة المطلوبة. أعد مصفوفة JSON صالحة فقط بدون أي مقدمات أو ماركداون. كل عنصر يحتوي على: subject, q, options (4 خيارات), correctIndex (0-3).';

    const userPrompt = wantEnglish
        ? `Generate ${batchCount} unique English Language exam questions for level "${gradeName}", difficulty: ${diffKey}. Random seed: ${seed}.\n` +
          (ctx.contextText ? `\n=== REPOSITORY BOOKS & CURRICULUM SOURCE ===\n${ctx.contextText}\n=== END SOURCE ===\n\n` : '') +
          (avoid.length ? `Do NOT repeat: ${avoid.join(' | ')}\n` : '') +
          `Return ONLY JSON array: [{"subject":"اللغة الإنجليزية","q":"...","options":["...","...","...","..."],"correctIndex":0}]`
        : `أنشئ ${batchCount} سؤال امتحان جديد وغير مكرر للصف "${gradeName}" حصراً، ` +
          (subjectVal === 'ALL' ? 'موزعة حصراً على مواد وكتب هذا الصف الموجودة في المستودع أدناه' : `في مادة "${subjectVal}" فقط وحصراً (يُمنع إدخال أي سؤال من خارج مادة ${subjectVal})`) +
          `، بدرجة صعوبة: ${diffAr}. رمز التنويع: ${seed}.\n` +
          (ctx.contextText ? `\n=== كتب ومقررات الصف في المستودع (التزم بها التزاماً تاماً) ===\n${ctx.contextText}\n=== نهاية المرجع ===\n\n` : '') +
          (avoid.length ? `لا تكرر هذه الأسئلة: ${avoid.join(' | ')}\n` : '') +
          `أعد مصفوفة JSON فقط: [{"subject":"${subjectVal === 'ALL' ? 'اسم المادة من القائمة أعلاه' : subjectVal}","q":"...","options":["...","...","...","..."],"correctIndex":0}]`;

    const payload = { message: userPrompt, prompt: userPrompt, systemInstruction: sysPrompt, temperature: 0.92 };
    for (const url of ['/api/gemini', '/.netlify/functions/gemini']) {
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (!res.ok) continue;
            const data = await res.json();
            const raw = data?.reply || data?.text || data?.response || '';
            if (!raw) continue;
            let parsed = parseAiMockJson(raw, subjectVal);
            if (subjectVal === 'ALL' && Array.isArray(ctx.allowedSubjects) && ctx.allowedSubjects.length > 0) {
                const matched = parsed.filter(it => ctx.allowedSubjects.some(as => subjMatches(it.subject, as)));
                if (matched.length >= Math.min(batchCount, 3)) parsed = matched;
            }
            if (parsed.length > 0) return parsed;
        } catch (_) {}
    }
    return [];
}

function getMeTodayKey() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function getOfflinePackStorageKey() {
    const uid = currentLoggedInUser ? String(currentLoggedInUser.id || 'guest') : 'guest';
    return 'nibras_offline_study_pack_v1_' + uid;
}

function getOfflinePendingGemsKey() {
    const uid = currentLoggedInUser ? String(currentLoggedInUser.id || 'guest') : 'guest';
    return 'nibras_offline_pending_gems_' + uid;
}

function getMockRewardCountToday() {
    const uid = currentLoggedInUser ? String(currentLoggedInUser.id || 'guest') : 'guest';
    return Number(localStorage.getItem('nibras_mock_rewards_' + uid + '_' + getMeTodayKey()) || 0);
}

function bumpMockRewardCountToday() {
    const uid = currentLoggedInUser ? String(currentLoggedInUser.id || 'guest') : 'guest';
    localStorage.setItem('nibras_mock_rewards_' + uid + '_' + getMeTodayKey(), String(getMockRewardCountToday() + 1));
}

function loadOfflinePack() {
    try {
        const raw = localStorage.getItem(getOfflinePackStorageKey());
        return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
}

function queueOfflineGems(amount) {
    if (!amount || amount <= 0) return;
    const key = getOfflinePendingGemsKey();
    localStorage.setItem(key, String(Number(localStorage.getItem(key) || 0) + amount));
}

async function syncOfflineEarnedGems() {
    if (!currentLoggedInUser || currentLoggedInUser.role !== 'student') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const key = getOfflinePendingGemsKey();
    const pending = Number(localStorage.getItem(key) || 0);
    if (pending <= 0) return;
    try {
        await updateDoc(doc(db, "users", currentLoggedInUser.docId || currentLoggedInUser.id), {
            points: increment(pending)
        });
        localStorage.removeItem(key);
        if (typeof window.showToast === 'function') {
            window.showToast('☁️ تمت مزامنة +' + pending + ' 💎 كسبتها أثناء المذاكرة أوفلاين!', 'success');
        }
    } catch (e) {}
}

window.addEventListener('online', () => {
    setTimeout(() => syncOfflineEarnedGems(), 1200);
});

window.saveGradeOfflinePack = function() {
    if (!currentLoggedInUser) return;
    const gradeCode = reverseGradeNames[currentLoggedInUser.grade] || '';
    const gradeQuizzes = (appData.quizzes || []).filter(q => !gradeCode || !q.grade || q.grade === gradeCode);
    const gradeFlashcards = (appData.flashcards || []).filter(f => !gradeCode || !f.grade || f.grade === gradeCode);

    const packedQuestions = [];
    gradeQuizzes.forEach(qz => {
        normalizeQuizQuestions(qz).forEach(item => {
            if (item && item.q && Array.isArray(item.options) && item.options.length >= 2) {
                packedQuestions.push({
                    subject: qz.subject || 'مقرر دراسي',
                    q: item.text || item.q,
                    options: item.options.slice(0, 4),
                    correctIndex: Number(item.correctIndex) || 0
                });
            }
        });
    });

    const packedCards = [];
    gradeFlashcards.forEach(deck => {
        (Array.isArray(deck.cards) ? deck.cards : []).forEach(c => {
            if (c && c.front && c.back) {
                packedCards.push({ subject: deck.subject || deck.title || 'مراجعة', front: c.front, back: c.back });
            }
        });
    });

    const payload = {
        grade: currentLoggedInUser.grade || '',
        gradeCode: gradeCode,
        savedAt: Date.now(),
        questions: packedQuestions.slice(0, 250),
        cards: packedCards.slice(0, 250)
    };

    try {
        localStorage.setItem(getOfflinePackStorageKey(), JSON.stringify(payload));
        window.showToast('📴 تم حفظ حزمة صفك أوفلاين (' + payload.questions.length + ' سؤال و ' + payload.cards.length + ' بطاقة)!', 'success');
        renderMockExamLobby();
    } catch (e) {
        window.showToast('تعذر الحفظ المحلي — تأكد من توفر مساحة في المتصفح.', 'error');
    }
};

function getLocalMockQuestions(gradeCode, subjectFilter, existingKeys) {
    const seenHistory = new Set(getMeSeenList(subjectFilter).map(x => x.toLowerCase()));
    const fresh = [];
    const old = [];

    const addItem = (item) => {
        const __qStr = item && (item.text || item.q); if (!__qStr || !Array.isArray(item.options) || item.options.length < 2) return;
        if (subjectFilter && subjectFilter !== 'ALL' && !subjMatches(item.subject, subjectFilter)) return;
        const k = String(item.q).trim().toLowerCase();
        if (existingKeys.has(k)) return;
        existingKeys.add(k);
        const mixed = shuffleQOptions({
            ...item,
            subject: (subjectFilter && subjectFilter !== 'ALL') ? subjectFilter : (item.subject || 'مادة عامة')
        });
        if (seenHistory.has(k.slice(0, 70))) old.push(mixed);
        else fresh.push(mixed);
    };

    (appData.quizzes || []).forEach(qz => {
        if (gradeCode && qz.grade && qz.grade !== gradeCode) return;
        normalizeQuizQuestions(qz).forEach(item => {
            addItem({
                subject: qz.subject || 'مادة عامة',
                q: item.text || item.q,
                options: item.options.slice(0, 4),
                correctIndex: Number(item.correctIndex) || 0
            });
        });
    });

    const pack = loadOfflinePack();
    if (pack && Array.isArray(pack.questions)) {
        pack.questions.forEach(addItem);
    }

    shuffleArr(OFFLINE_FALLBACK_BANK).forEach(addItem);

    return [...shuffleArr(fresh), ...shuffleArr(old)];
}

function getDefaultMeSubjectsForGrade(gradeCode) {
    if (!gradeCode) return DEFAULT_ME_SUBJECTS.s_sci;
    if (gradeCode.startsWith('p')) return DEFAULT_ME_SUBJECTS.p;
    if (gradeCode.startsWith('m')) return DEFAULT_ME_SUBJECTS.m;
    if (gradeCode === 's3_lit') return DEFAULT_ME_SUBJECTS.s_lit;
    if (gradeCode.startsWith('u')) return DEFAULT_ME_SUBJECTS.u;
    return DEFAULT_ME_SUBJECTS.s_sci;
}

function populateMeSubjects(gradeCode) {
    const sel = document.getElementById('meSubjectSelect');
    if (!sel) return;
    const mG = (g) => !gradeCode || (g === gradeCode) || (g === 's3' && (gradeCode === 's3_sci' || gradeCode === 's3_lit'));
    const bookCountMap = new Map();
    (appData.books || []).forEach(b => {
        if (mG(b.grade) && b.subject && b.subject.trim()) {
            const s = b.subject.trim();
            bookCountMap.set(s, (bookCountMap.get(s) || 0) + 1);
        }
    });
    const repoSubjs = new Set(bookCountMap.keys());
    (appData.subjects || []).forEach(s => { if (mG(s.grade) && s.name && s.name.trim()) repoSubjs.add(s.name.trim()); });
    (appData.quizzes || []).forEach(qz => { if (mG(qz.grade) && qz.subject && qz.subject.trim()) repoSubjs.add(qz.subject.trim()); });

    const finalSubjs = repoSubjs.size > 0 ? Array.from(repoSubjs) : getDefaultMeSubjectsForGrade(gradeCode);
    finalSubjs.sort((a, b) => (bookCountMap.get(b) || 0) - (bookCountMap.get(a) || 0));

    const prev = sel.value;
    const allLabel = bookCountMap.size > 0
        ? '🌐 امتحان شامل من كتب هذا الصف في المستودع (' + bookCountMap.size + ' مواد)'
        : '🌐 امتحان شامل لكل مواد الصف';
    sel.innerHTML = '<option value="ALL">' + allLabel + '</option>' +
        finalSubjs.map(s => {
            const cnt = bookCountMap.get(s) || 0;
            const lbl = cnt > 0 ? ('📚 ' + s + ' (' + cnt + ' كتاب في المستودع)') : ('📘 ' + s);
            return '<option value="' + escapeHtml(s) + '">' + escapeHtml(lbl) + '</option>';
        }).join('');
    if (prev && Array.from(sel.options).some(o => o.value === prev)) sel.value = prev;
}

window.onMeGradeChanged = function() {
    const g = document.getElementById('meGradeSelect')?.value || '';
    populateMeSubjects(g);
};

window.openMockExamScreen = function() {
    if (typeof window.switchStudentScreen === 'function') {
        window.switchStudentScreen('mock-exam-view');
    }
    renderMockExamLobby();
};

function clearMockTimer() {
    if (meTimerId) { clearInterval(meTimerId); meTimerId = null; }
}

window.renderMockExamLobby = function() {
    clearMockTimer();
    meActive = false;
    meGenerating = false;

    const btn = document.getElementById('meStartBtn');
    if (btn) { btn.disabled = false; btn.innerText = '🚀 ابدأ الامتحان التجريبي الآن'; }

    const lobby = document.getElementById('meLobbyPane');
    const examPane = document.getElementById('meExamPane');
    const resPane = document.getElementById('meResultPane');
    const offCardsPane = document.getElementById('meOfflineCardsPane');
    if (lobby) lobby.style.display = 'block';
    if (examPane) examPane.style.display = 'none';
    if (resPane) resPane.style.display = 'none';
    if (offCardsPane) offCardsPane.style.display = 'none';

    const gradeSel = document.getElementById('meGradeSelect');
    const myGradeCode = currentLoggedInUser ? (reverseGradeNames[currentLoggedInUser.grade] || 's3_sci') : 's3_sci';
    if (gradeSel && Array.from(gradeSel.options).some(o => o.value === myGradeCode)) {
        gradeSel.value = myGradeCode;
    }
    populateMeSubjects(gradeSel ? gradeSel.value : myGradeCode);

    const pack = loadOfflinePack();
    const pendingGems = Number(localStorage.getItem(getOfflinePendingGemsKey()) || 0);
    const statusEl = document.getElementById('meOfflineStatusBox');
    if (statusEl) {
        if (pack) {
            const dt = new Date(pack.savedAt).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
            statusEl.innerHTML =
                '<div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">' +
                    '<div>' +
                        '<div style="font-size:13.5px; font-weight:900; color:var(--success);">✅ حزمة صفك محفوظة للعمل بدون إنترنت (Offline)</div>' +
                        '<div style="font-size:12px; font-weight:700; color:var(--text-muted); margin-top:2px;">🧠 ' + (pack.questions ? pack.questions.length : 0) + ' سؤال • 🗂️ ' + (pack.cards ? pack.cards.length : 0) + ' بطاقة مراجعة • آخر تحديث: ' + escapeHtml(dt) + '</div>' +
                        (pendingGems > 0 ? ('<div style="font-size:12px; font-weight:800; color:var(--secondary-dark); margin-top:3px;">⏳ بانتظار مزامنة +' + pendingGems + ' 💎 فور توفر الإنترنت</div>') : '') +
                    '</div>' +
                    '<div style="display:flex; gap:6px; flex-wrap:wrap;">' +
                        ((pack.cards && pack.cards.length) ? '<button type="button" class="tch-mini-btn primary" onclick="openOfflineFlashcardsMode()">🗂️ راجع البطاقات أوفلاين</button>' : '') +
                        '<button type="button" class="tch-mini-btn" onclick="saveGradeOfflinePack()">🔄 تحديث الحزمة</button>' +
                    '</div>' +
                '</div>';
        } else {
            statusEl.innerHTML =
                '<div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">' +
                    '<div>' +
                        '<div style="font-size:13.5px; font-weight:900; color:var(--text-dark);">📴 المذاكرة أثناء انقطاع الشبكة (Offline Study Pack)</div>' +
                        '<div style="font-size:12px; font-weight:700; color:var(--text-muted); margin-top:2px;">احفظ اختبارات وبطاقات صفك محلياً على جهازك الآن لتتدرب في أي وقت بدون إنترنت.</div>' +
                    '</div>' +
                    '<button type="button" class="tch-mini-btn success" style="padding:9px 14px;" onclick="saveGradeOfflinePack()">📥 حفظ مواد صفي أوفلاين</button>' +
                '</div>';
        }
    }
};

window.startOfficialMockExam = async function() {
    if (meGenerating) return;
    const gradeCode = document.getElementById('meGradeSelect')?.value || (currentLoggedInUser ? (reverseGradeNames[currentLoggedInUser.grade] || 's3_sci') : 's3_sci');
    const gradeName = gradeNames[gradeCode] || (currentLoggedInUser?.grade || 'الثالث الثانوي - علمي');
    const subj = document.getElementById('meSubjectSelect')?.value || 'ALL';
    const count = Math.max(5, Math.min(30, Number(document.getElementById('meCountSelect')?.value || 10)));
    const diffKey = document.getElementById('meDifficultySelect')?.value || 'medium';
    const mins = Math.max(5, Math.min(90, Number(document.getElementById('meTimeSelect')?.value || 15)));

    meGenerating = true;
    const btn = document.getElementById('meStartBtn');
    if (btn) { btn.disabled = true; btn.innerText = '⏳ جاري توليد أسئلة جديدة ومخصصة للمادة...'; }

    try {
        const existingKeys = new Set();
        let collected = [];

        const batches = count <= 12 ? [count] : (count <= 20 ? [10, count - 10] : [10, 10, count - 20]);
        for (let b = 0; b < batches.length; b++) {
            if (btn && batches.length > 1) {
                btn.innerText = '⏳ جاري توليد الأسئلة (' + (b + 1) + '/' + batches.length + ')...';
            }
            const prevSeen = getMeSeenList(subj);
            const aiQs = await generateAiMockBatch(gradeCode, gradeName, subj, batches[b] + 2, diffKey, collected.map(x => x.q.slice(0, 90)), b);
            for (const q of aiQs) {
                if (collected.length >= count) break;
                const k = q.q.toLowerCase();
                if (existingKeys.has(k)) continue;
                if (collected.some(c => isMeSimilar(c.q, q.q))) continue;
                if (prevSeen.some(s => isMeSimilar(s, q.q))) continue;
                existingKeys.add(k);
                collected.push(q);
            }
        }

        if (collected.length < count) {
            const localPool = getLocalMockQuestions(gradeCode, subj, existingKeys);
            collected = collected.concat(localPool.slice(0, count - collected.length));
        }

        meQuestions = collected.slice(0, count);
        if (!meQuestions.length) {
            window.showToast('لا توجد أسئلة متوفرة لهذه المادة أوفلاين — اتصل بالإنترنت لتوليد امتحان جديد فوراً.', 'warning');
            return;
        }
        recordMeSeen(meQuestions, subj);

        meAnswers = {};
        meFlagged = {};
        meCurrentIdx = 0;
        meSecLeft = mins * 60;
        meActive = true;
        meSubmitted = false;
        meExamTitle = subj === 'ALL' ? ('امتحان تجريبي شامل — ' + gradeName) : ('امتحان تجريبي — ' + subj + ' (' + gradeName + ')');

        document.getElementById('meLobbyPane').style.display = 'none';
        document.getElementById('meResultPane').style.display = 'none';
        document.getElementById('meOfflineCardsPane').style.display = 'none';
        document.getElementById('meExamPane').style.display = 'block';

        const titleEl = document.getElementById('meActiveTitle');
        if (titleEl) titleEl.innerText = meExamTitle;

        renderMockQuestionView();
        startMockCountdown();
    } finally {
        meGenerating = false;
        if (btn) { btn.disabled = false; btn.innerText = '🚀 ابدأ الامتحان التجريبي الآن'; }
    }
};

function startMockCountdown() {
    clearMockTimer();
    const updateClock = () => {
        const m = String(Math.floor(meSecLeft / 60)).padStart(2, '0');
        const s = String(meSecLeft % 60).padStart(2, '0');
        const el = document.getElementById('meTimerDisplay');
        if (el) {
            el.innerText = '⏱️ ' + m + ':' + s;
            el.classList.toggle('is-danger', meSecLeft <= 60);
        }
    };
    updateClock();
    meTimerId = setInterval(() => {
        meSecLeft--;
        updateClock();
        if (meSecLeft <= 0) {
            clearMockTimer();
            window.submitOfficialMockExam(true);
        }
    }, 1000);
}

function renderMockQuestionMap() {
    const mapEl = document.getElementById('meQuestionMap');
    if (!mapEl) return;
    mapEl.innerHTML = meQuestions.map((_, i) => {
        let cls = 'me-map-dot';
        if (i === meCurrentIdx) cls += ' is-current';
        if (meAnswers[i] !== undefined) cls += ' is-answered';
        if (meFlagged[i]) cls += ' is-flagged';
        return '<button type="button" class="' + cls + '" onclick="jumpToMockQuestion(' + i + ')">' + (i + 1) + (meFlagged[i] ? '🚩' : '') + '</button>';
    }).join('');
}

function renderMockQuestionView() {
    if (!meQuestions.length) return;
    const q = meQuestions[meCurrentIdx];
    const isEng = isEnglishSubj(q.subject);
    const letters = isEng ? ['A', 'B', 'C', 'D'] : ['أ', 'ب', 'ج', 'د'];
    const chosen = meAnswers[meCurrentIdx];

    const cntEl = document.getElementById('meQProgressLbl');
    if (cntEl) cntEl.innerText = 'السؤال ' + (meCurrentIdx + 1) + ' من ' + meQuestions.length + ' • 📘 ' + (q.subject || '');

    const flagBtn = document.getElementById('meFlagBtn');
    if (flagBtn) {
        flagBtn.classList.toggle('is-flagged-btn', Boolean(meFlagged[meCurrentIdx]));
        flagBtn.innerText = meFlagged[meCurrentIdx] ? '🚩 مُعلَّم للمراجعة' : '🏳️ علّم للمراجعة لاحقاً';
    }

    const qTextEl = document.getElementById('meQText');
    if (qTextEl) {
        qTextEl.innerText = q.q;
        qTextEl.dir = isEng ? 'ltr' : 'rtl';
    }

    const optsEl = document.getElementById('meQOpts');
    if (optsEl) {
        optsEl.innerHTML = (q.options || []).map((opt, oIdx) => {
            const selectedCls = chosen === oIdx ? ' is-selected-sg' : '';
            return '<button type="button" class="qb-opt-btn' + selectedCls + '" dir="' + (isEng ? 'ltr' : 'rtl') + '" onclick="selectMockExamOption(' + oIdx + ')">' +
                '<span class="qb-opt-ltr">' + (letters[oIdx] || (oIdx + 1)) + '</span>' +
                '<span>' + escapeHtml(opt) + '</span>' +
            '</button>';
        }).join('');
    }

    const prevBtn = document.getElementById('mePrevBtn');
    const nextBtn = document.getElementById('meNextBtn');
    if (prevBtn) prevBtn.disabled = meCurrentIdx === 0;
    if (nextBtn) nextBtn.disabled = meCurrentIdx >= meQuestions.length - 1;

    renderMockQuestionMap();
}

window.selectMockExamOption = function(optIdx) {
    if (meSubmitted) return;
    meAnswers[meCurrentIdx] = optIdx;
    renderMockQuestionView();
};

window.toggleFlagMockQuestion = function() {
    if (meSubmitted) return;
    if (meFlagged[meCurrentIdx]) delete meFlagged[meCurrentIdx];
    else meFlagged[meCurrentIdx] = true;
    renderMockQuestionView();
};

window.jumpToMockQuestion = function(idx) {
    if (idx < 0 || idx >= meQuestions.length) return;
    meCurrentIdx = idx;
    renderMockQuestionView();
};

window.stepMockQuestion = function(delta) {
    const next = meCurrentIdx + delta;
    if (next >= 0 && next < meQuestions.length) {
        meCurrentIdx = next;
        renderMockQuestionView();
    }
};

window.cancelOfficialMockExam = function() {
    if (meActive && !meSubmitted && !confirm('هل تريد إنهاء المحاكي والعودة بدون تسليم؟')) return;
    clearMockTimer();
    renderMockExamLobby();
};

window.submitOfficialMockExam = async function(isAuto = false) {
    if (meSubmitted) return;
    const answeredCount = Object.keys(meAnswers).length;
    const unanswered = meQuestions.length - answeredCount;
    if (!isAuto && unanswered > 0) {
        if (!confirm('تبقى (' + unanswered + ') أسئلة بدون إجابة. هل تريد تسليم الورقة النهائية الآن؟')) return;
    }

    meSubmitted = true;
    meActive = false;
    clearMockTimer();

    let correctTotal = 0;
    const bySubject = {};
    meQuestions.forEach((q, idx) => {
        const s = q.subject || 'عام';
        if (!bySubject[s]) bySubject[s] = { right: 0, total: 0 };
        bySubject[s].total++;
        const chosen = meAnswers[idx];
        if (chosen === q.correctIndex) {
            correctTotal++;
            bySubject[s].right++;
        } else if (typeof window.recordStudentMistake === 'function') {
            window.recordStudentMistake({
                q: q.q,
                subject: s,
                options: q.options || [],
                correctIndex: q.correctIndex,
                userAnswer: (chosen !== undefined && q.options[chosen]) ? q.options[chosen] : 'لم تتم الإجابة',
                correctAnswer: q.options[q.correctIndex] || '',
                source: 'quiz',
                sourceTitle: meExamTitle
            });
        }
    });

    const pct = Math.round((correctTotal / meQuestions.length) * 100);
    const wrongCount = meQuestions.length - correctTotal;

    const mockId = 'mock_' + Date.now();
    if (typeof window.recordLatestQuizCertificateData === 'function') {
        window.recordLatestQuizCertificateData({
            quizId: mockId,
            title: meExamTitle,
            subject: Object.keys(bySubject).join('، '),
            correct: correctTotal,
            total: meQuestions.length,
            percent: pct,
            earnedGems: pct >= 50 ? MOCK_REWARD_GEMS : 0,
            date: new Date().toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })
        });
    }

    let rewardMsg = '';
    if (pct >= 50 && currentLoggedInUser && currentLoggedInUser.role === 'student') {
        if (getMockRewardCountToday() < MOCK_MAX_REWARDED_DAY) {
            bumpMockRewardCountToday();
            const isOnline = (typeof navigator === 'undefined' || navigator.onLine !== false);
            if (isOnline) {
                updateDoc(doc(db, "users", currentLoggedInUser.docId || currentLoggedInUser.id), {
                    points: increment(MOCK_REWARD_GEMS)
                }).catch(() => queueOfflineGems(MOCK_REWARD_GEMS));
                rewardMsg = '💎 تمت إضافة +' + MOCK_REWARD_GEMS + ' جوهرة لرصيدك!';
            } else {
                queueOfflineGems(MOCK_REWARD_GEMS);
                rewardMsg = '📴 كسبت +' + MOCK_REWARD_GEMS + ' 💎 — ستتم مزامنتها تلقائياً فور عودة الإنترنت!';
            }
            if (typeof window.launchConfetti === 'function') window.launchConfetti();
            playGentleChime();
        } else {
            rewardMsg = 'أكملت الحد اليومي لمكافآت المحاكي (امتحانان مأجوران/يوم) — ممتاز على التدريب!';
        }
    }

    document.getElementById('meExamPane').style.display = 'none';
    const resPane = document.getElementById('meResultPane');
    if (resPane) {
        const gradeLabel = pct >= 85 ? '🏆 امتياز! جاهزية عالية للامتحان' : (pct >= 65 ? '💪 جيد جداً! واصل التدريب' : '🛡️ تحتاج مراجعة الأخطاء قبل الامتحان');
        const subjRows = Object.keys(bySubject).map(s => {
            const st = bySubject[s];
            const spct = Math.round((st.right / st.total) * 100);
            const barCol = spct >= 75 ? '#10b981' : (spct >= 50 ? '#f59e0b' : '#ef4444');
            return '<div style="margin-bottom:8px;">' +
                '<div style="display:flex; justify-content:space-between; font-size:12.5px; font-weight:800; margin-bottom:3px;"><span>📘 ' + escapeHtml(s) + '</span><span>' + st.right + '/' + st.total + ' (' + spct + '%)</span></div>' +
                '<div class="sp-prog-track" style="margin:0; height:8px; background:var(--border-color);"><div style="height:100%; width:' + spct + '%; background:' + barCol + '; border-radius:999px;"></div></div>' +
            '</div>';
        }).join('');

        resPane.style.display = 'block';
        resPane.innerHTML =
            '<div class="qb-result-card" style="text-align:right; align-items:stretch;">' +
                '<div style="text-align:center;">' +
                    '<div style="font-size:52px;">' + (pct >= 80 ? '🏆' : (pct >= 50 ? '🎯' : '📚')) + '</div>' +
                    '<h3 style="font-size:20px; font-weight:900; color:var(--primary); margin:4px 0;">' + gradeLabel + '</h3>' +
                    '<div style="font-size:26px; font-weight:900; color:var(--text-dark);">' + correctTotal + ' / ' + meQuestions.length + ' (' + pct + '%)</div>' +
                    (rewardMsg ? '<div style="font-size:13px; font-weight:800; color:var(--secondary-dark); margin-top:6px;">' + rewardMsg + '</div>' : '') +
                '</div>' +
                '<div style="margin-top:14px; padding:12px; border-radius:14px; background:var(--bg-color); border:1px solid var(--border-color);">' +
                    '<div style="font-size:13px; font-weight:900; color:var(--text-dark); margin-bottom:8px;">📊 تحليل أدائك حسب المادة:</div>' +
                    subjRows +
                '</div>' +
                '<div class="cert-actions-grid" style="margin-top:12px;">' +
                    (pct >= 50 ? '<button type="button" class="btn btn-secondary" style="padding:11px;" onclick="openCertificateModal(\'quiz\', \'' + mockId + '\')">🏅 إصدار شهادة الامتحان</button>' : '') +
                    (wrongCount > 0 ? '<button type="button" class="btn btn-danger" style="padding:11px;" onclick="openMistakeNotebook()">📓 راجع أخطاءك (' + wrongCount + ')</button>' : '') +
                    '<button type="button" class="btn btn-primary" style="padding:11px; grid-column:1/-1;" onclick="renderMockExamLobby()">🔁 محاكاة امتحان جديد</button>' +
                '</div>' +
            '</div>';
    }
};

window.openOfflineFlashcardsMode = function() {
    const pack = loadOfflinePack();
    if (!pack || !Array.isArray(pack.cards) || !pack.cards.length) {
        return window.showToast('لا توجد بطاقات مراجعة محفوظة أوفلاين بعد.', 'warning');
    }
    meOfflineCards = pack.cards.slice();
    meOfflineCardIdx = 0;
    meOfflineCardFlipped = false;

    document.getElementById('meLobbyPane').style.display = 'none';
    document.getElementById('meExamPane').style.display = 'none';
    document.getElementById('meResultPane').style.display = 'none';
    document.getElementById('meOfflineCardsPane').style.display = 'block';
    renderOfflineFlashcard();
};

function renderOfflineFlashcard() {
    const pane = document.getElementById('meOfflineCardsPane');
    if (!pane || !meOfflineCards.length) return;
    const card = meOfflineCards[meOfflineCardIdx % meOfflineCards.length];
    pane.innerHTML =
        '<div class="anat-card">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:12px; flex-wrap:wrap;">' +
                '<span class="bk-badge-approved">📴 بطاقة أوفلاين ' + (meOfflineCardIdx + 1) + ' / ' + meOfflineCards.length + ' • ' + escapeHtml(card.subject || '') + '</span>' +
                '<button type="button" class="tch-mini-btn" onclick="renderMockExamLobby()">→ العودة</button>' +
            '</div>' +
            '<div class="flashcard-stage" style="margin-bottom:14px;">' +
                '<div class="flashcard-3d' + (meOfflineCardFlipped ? ' flipped' : '') + '" style="min-height:220px;" onclick="flipOfflineMockCard()">' +
                    '<div class="flashcard-face flashcard-front" style="padding:20px;">' +
                        '<span class="flashcard-tag" style="background:rgba(6,182,212,0.16); color:#0284c7;">❓ السؤال / المصطلح</span>' +
                        '<div class="flashcard-text" style="font-size:18px;">' + escapeHtml(card.front) + '</div>' +
                    '</div>' +
                    '<div class="flashcard-face flashcard-back" style="padding:20px;">' +
                        '<span class="flashcard-tag" style="background:var(--success-light); color:var(--success);">💡 الإجابة</span>' +
                        '<div class="flashcard-text" style="font-size:18px;">' + escapeHtml(card.back) + '</div>' +
                    '</div>' +
                '</div>' +
            '</div>' +
            '<div style="display:flex; gap:8px;">' +
                '<button type="button" class="btn btn-outline btn-sm" style="flex:1;" onclick="stepOfflineMockCard(-1)">➡️ السابقة</button>' +
                '<button type="button" class="btn btn-primary btn-sm" style="flex:1;" onclick="stepOfflineMockCard(1)">التالية ⬅️</button>' +
            '</div>' +
        '</div>';
}

window.flipOfflineMockCard = function() {
    meOfflineCardFlipped = !meOfflineCardFlipped;
    renderOfflineFlashcard();
};

window.stepOfflineMockCard = function(delta) {
    if (!meOfflineCards.length) return;
    const len = meOfflineCards.length;
    meOfflineCardIdx = (meOfflineCardIdx + delta + len) % len;
    meOfflineCardFlipped = false;
    renderOfflineFlashcard();
};

window.syncOfflineEarnedGems = syncOfflineEarnedGems;
export { syncOfflineEarnedGems };
