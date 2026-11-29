// Nibras Al-Maarefah — Real-Time 1v1 Quiz Battle Arena (AI-Powered + Level/Count/Difficulty)
import {
    db,
    appData,
    currentLoggedInUser,
    gradeNames,
    reverseGradeNames,
    escapeHtml,
    normalizeQuizQuestions,
    playGentleChime,
    collection,
    doc,
    getDoc,
    setDoc,
    updateDoc,
    deleteDoc,
    onSnapshot,
    query,
    where,
    increment
} from './core.js';

const BATTLE_WIN_GEMS = 25;
const BATTLE_DRAW_GEMS = 12;
const BATTLE_LOSS_GEMS = 8;
const BATTLE_MAX_REWARDED_PER_DAY = 5;

const DIFFICULTY_META = {
    easy: { label: 'سهل 🟢', secPerQ: 25, botAcc: 0.55, promptAr: 'سهل ومباشر ومناسب للمراجعة التأسيسية' },
    medium: { label: 'متوسط 🟡', secPerQ: 20, botAcc: 0.72, promptAr: 'متوسط الصعوبة يختبر الفهم والتطبيق' },
    hard: { label: 'صعب 🔥', secPerQ: 15, botAcc: 0.85, promptAr: 'صعب وتنافسي بمستوى أسئلة التميز والامتحانات النهائية' }
};

const DEFAULT_STAGE_SUBJECTS = {
    p: ['اللغة العربية', 'الرياضيات', 'العلوم', 'اللغة الإنجليزية', 'التربية الإسلامية', 'الدراسات الاجتماعية'],
    m: ['اللغة العربية', 'الرياضيات', 'العلوم', 'اللغة الإنجليزية', 'التربية الإسلامية', 'التاريخ', 'الجغرافيا'],
    s_sci: ['الفيزياء', 'الكيمياء', 'الرياضيات', 'الأحياء', 'اللغة العربية', 'اللغة الإنجليزية', 'علوم الحاسوب', 'التربية الإسلامية'],
    s_lit: ['اللغة العربية', 'اللغة الإنجليزية', 'الرياضيات الأساسية', 'التاريخ', 'الجغرافيا', 'الدراسات الإسلامية', 'الاقتصاد'],
    u: ['اللغة الإنجليزية', 'علوم الحاسوب', 'الفيزياء', 'الكيمياء', 'الرياضيات', 'الأحياء والطب']
};

const FALLBACK_BATTLE_BANK = [
    { subject: 'الفيزياء', q: 'ما هي وحدة قياس القوة في النظام الدولي للوحدات (SI)؟', options: ['النيوتن (N)', 'الجول (J)', 'الواط (W)', 'الأمبير (A)'], correctIndex: 0 },
    { subject: 'الفيزياء', q: 'القانون الثاني لنيوتن في الحركة يُعبّر عنه بالعلاقة:', options: ['F = m × a', 'V = I × R', 'E = m × c²', 'P = F / A'], correctIndex: 0 },
    { subject: 'الفيزياء', q: 'وحدة قياس شدة التيار الكهربائي هي:', options: ['الفولت', 'الأوم', 'الأمبير', 'الكولوم'], correctIndex: 2 },
    { subject: 'الكيمياء', q: 'ما الرمز الكيميائي لعنصر الصوديوم؟', options: ['So', 'Na', 'K', 'Sd'], correctIndex: 1 },
    { subject: 'الكيمياء', q: 'الغاز الأكثر وفرة في الغلاف الجوي للأرض هو:', options: ['الأكسجين', 'ثاني أكسيد الكربون', 'النيتروجين', 'الهيدروجين'], correctIndex: 2 },
    { subject: 'الكيمياء', q: 'الصيغة الكيميائية لحمض الكبريتيك هي:', options: ['HCl', 'H2SO4', 'HNO3', 'NaOH'], correctIndex: 1 },
    { subject: 'الرياضيات', q: 'في المثلث القائم الزاوية، مجموع مربعي ضلعي القائمة يساوي:', options: ['نصف الوتر', 'مربع الوتر', 'محيط المثلث', 'ضعف الوتر'], correctIndex: 1 },
    { subject: 'الرياضيات', q: 'ناتج ضرب العدد 12 × 12 يساوي:', options: ['124', '144', '142', '154'], correctIndex: 1 },
    { subject: 'الرياضيات', q: 'إذا كان 3x - 9 = 12 فإن قيمة x تساوي:', options: ['5', '6', '7', '8'], correctIndex: 2 },
    { subject: 'الأحياء', q: 'ما هو العضو المسؤول عن ضخ الدم المؤكسج إلى جميع أنحاء الجسم؟', options: ['الرئة اليمنى', 'الكبد', 'القلب', 'الكلية'], correctIndex: 2 },
    { subject: 'الأحياء', q: 'الجهاز المسؤول عن تنقية الدم وإنتاج البول في جسم الإنسان هو:', options: ['الجهاز الهضمي', 'الجهاز البولي', 'الجهاز التنفسي', 'الجهاز الليمفاوي'], correctIndex: 1 },
    { subject: 'اللغة العربية', q: 'أي من الآتي يُعد من حروف النصب للفعل المضارع؟', options: ['لم', 'لن', 'لا الناهية', 'من'], correctIndex: 1 },
    { subject: 'اللغة العربية', q: 'علامة رفع المثنى هي:', options: ['الضمة', 'الواو', 'الألف', 'الياء'], correctIndex: 2 },
    { subject: 'اللغة الإنجليزية', q: 'Choose the correct verb: "She ____ to school every day."', options: ['go', 'goes', 'going', 'gone'], correctIndex: 1 },
    { subject: 'اللغة الإنجليزية', q: 'What is the past tense of the verb "buy"?', options: ['buyed', 'bought', 'buys', 'buying'], correctIndex: 1 },
    { subject: 'اللغة الإنجليزية', q: 'They have lived in Khartoum ____ 2015.', options: ['for', 'since', 'from', 'at'], correctIndex: 1 },
    { subject: 'اللغة الإنجليزية', q: 'The opposite (antonym) of "ancient" is:', options: ['old', 'modern', 'historic', 'past'], correctIndex: 1 },
    { subject: 'اللغة الإنجليزية', q: 'If it rains tomorrow, we ____ stay at home.', options: ['would', 'will', 'had', 'were'], correctIndex: 1 },
    { subject: 'اللغة الإنجليزية', q: 'She is interested ____ learning computer science.', options: ['on', 'at', 'in', 'with'], correctIndex: 2 },
    { subject: 'التاريخ', q: 'عاصمة السودان القومية هي:', options: ['بورتسودان', 'الخرطوم', 'مدني', 'الأبيض'], correctIndex: 1 }
];

let qbActiveCode = null;
let qbRole = null;
let qbRoomData = null;
let qbUnsubRoom = null;
let qbUnsubOpenRooms = null;
let qbOpenRooms = [];
let qbCurrentIdx = 0;
let qbMyScore = 0;
let qbMyCorrect = 0;
let qbQuestionAnswered = false;
let qbTimerInterval = null;
let qbTimeLeft = 20;
let qbRewardClaimedForCode = '';
let qbBotTimer = null;
let qbGenerating = false;

function getRoomQuestionCount() {
    if (qbRoomData && Array.isArray(qbRoomData.questions) && qbRoomData.questions.length > 0) {
        return qbRoomData.questions.length;
    }
    return 5;
}

function getRoomSecPerQ() {
    if (qbRoomData && Number(qbRoomData.secPerQ) >= 10) return Number(qbRoomData.secPerQ);
    return 20;
}

function normalizeSubjectName(s) {
    return String(s || '').trim().toLowerCase()
        .replace(/[إأآا]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/\s+/g, ' ');
}

function isEnglishSubject(subjectName) {
    const n = normalizeSubjectName(subjectName);
    return n.includes('انجليز') || n.includes('english') || n.includes('انقليز');
}

function subjectsMatch(a, b) {
    if (!a || !b) return false;
    if (isEnglishSubject(a) && isEnglishSubject(b)) return true;
    const na = normalizeSubjectName(a);
    const nb = normalizeSubjectName(b);
    return na === nb || na.includes(nb) || nb.includes(na);
}

function getQbSeenKey(gradeCode = '', subj = 'ALL') {
    const uid = currentLoggedInUser ? String(currentLoggedInUser.id || 'g') : 'g';
    const gKey = String(gradeCode || 'any').replace(/[^a-z0-9_]/gi, '');
    const sKey = normalizeSubjectName(subj || 'ALL').replace(/[^a-z0-9\u0600-\u06FF]/gi, '_') || 'all';
    return 'nibras_qb_seen_v3_' + uid + '_' + gKey + '_' + sKey;
}

function getSeenQuestionsList(gradeCode = '', subj = 'ALL') {
    try {
        const raw = localStorage.getItem(getQbSeenKey(gradeCode, subj));
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
}

function recordSeenQuestions(questions, gradeCode = '', subj = 'ALL') {
    try {
        const prev = getSeenQuestionsList(gradeCode, subj);
        const added = (questions || []).map(x => String(x.q || '').trim().slice(0, 95)).filter(Boolean);
        const merged = Array.from(new Set([...added, ...prev])).slice(0, 160);
        localStorage.setItem(getQbSeenKey(gradeCode, subj), JSON.stringify(merged));
    } catch (_) {}
}

function isQbSimilar(a, b) {
    const na = normalizeSubjectName(a).replace(/[^\u0600-\u06FFa-z0-9\s]/gi, ' ').trim();
    const nb = normalizeSubjectName(b).replace(/[^\u0600-\u06FFa-z0-9\s]/gi, ' ').trim();
    if (!na || !nb) return false;
    if (na === nb) return true;
    const sa = new Set(na.split(' ').filter(w => w.length >= 2));
    const sb = new Set(nb.split(' ').filter(w => w.length >= 2));
    if (!sa.size || !sb.size) return false;
    let inter = 0;
    for (const w of sa) if (sb.has(w)) inter++;
    return (inter / (sa.size + sb.size - inter)) >= 0.55;
}

function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
}

function shuffleQuestionOptions(item) {
    const opts = Array.isArray(item.options) ? item.options.slice(0, 4).map(o => String(o || '').trim()) : [];
    const correctIdx = Math.max(0, Math.min(opts.length - 1, Number(item.correctIndex) || 0));
    const tagged = opts.map((text, idx) => ({ text, isCorrect: idx === correctIdx }));
    const mixed = shuffleArray(tagged);
    return {
        q: String(item.q || '').trim(),
        options: mixed.map(x => x.text),
        correctIndex: Math.max(0, mixed.findIndex(x => x.isCorrect)),
        subject: item.subject || 'تحدي'
    };
}

function parseQuestionsJson(rawText, forcedSubject) {
    let cleaned = String(rawText || '').trim();
    cleaned = cleaned.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
    let arr = null;
    try {
        const parsed = JSON.parse(cleaned);
        arr = Array.isArray(parsed) ? parsed : (parsed.questions || parsed.quiz || null);
    } catch (_) {
        const start = cleaned.indexOf('[');
        const end = cleaned.lastIndexOf(']');
        if (start >= 0 && end > start) {
            const slice = cleaned.slice(start, end + 1).replace(/,\s*([}\]])/g, '$1');
            arr = JSON.parse(slice);
        }
    }
    if (!Array.isArray(arr)) return [];
    const wantEnglish = forcedSubject && forcedSubject !== 'ALL' && isEnglishSubject(forcedSubject);
    const seen = new Set();
    const out = [];
    for (const item of arr) {
        if (!item || !item.q || !Array.isArray(item.options) || item.options.length < 4) continue;
        const qText = String(item.q).trim();
        if (wantEnglish && !/[A-Za-z]{3,}/.test(qText)) continue;
        const key = qText.toLowerCase();
        if (!qText || seen.has(key)) continue;
        seen.add(key);
        const subj = (forcedSubject && forcedSubject !== 'ALL') ? forcedSubject : String(item.subject || 'تحدي').trim();
        out.push(shuffleQuestionOptions({
            q: qText,
            options: item.options.slice(0, 4),
            correctIndex: Number(item.correctIndex) || 0,
            subject: subj
        }));
    }
    return out;
}

async function fetchAiBattleQuestions(gradeCode, gradeName, subjectVal, count, diffKey, batchIdx = 0, extraAvoid = []) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return { questions: [], sourceLabel: '', fromBook: false };
    const diff = DIFFICULTY_META[diffKey] || DIFFICULTY_META.medium;
    const isEng = subjectVal !== 'ALL' && isEnglishSubject(subjectVal);
    const seenRecent = [...extraAvoid, ...getSeenQuestionsList(gradeCode, subjectVal)].slice(0, 32);
    const seed = Math.random().toString(36).slice(2, 8) + '-' + Date.now();

    let ctx = { contextText: '', hasExtractedBookText: false, hasRepoBooks: false, allowedSubjects: [], sourceLabel: '' };
    if (typeof window.buildNibrasCurriculumContext === 'function') {
        try {
            const randSlice = Math.floor(Math.random() * 4) + batchIdx;
            ctx = await window.buildNibrasCurriculumContext(gradeCode, subjectVal, {
                sliceIndex: randSlice,
                totalSlices: 4
            });
        } catch (e) {
            console.warn('qb buildCurriculumContext:', e);
        }
    }

    const strictBookRuleAr = ctx.hasExtractedBookText
        ? 'قاعدة إلزامية قصوى: استخرج الأسئلة مباشرة من مقتطفات كتب المستودع المرفقة أدناه فقط، ويُمنع منعاً باتاً وضع أي سؤال من خارج هذا الصف أو من خارج المقرر المرفق.'
        : 'قاعدة إلزامية قصوى: التزم التزاماً صارماً بكتب ومواد الصف الدراسي المحددة أدناه وبمقررات المنهج السوداني لهذا الصف فقط، ويُمنع منعاً باتاً إحضار أسئلة من صف آخر أو مادة غير مدرجة في المستودع.';

    const strictBookRuleEn = ctx.hasExtractedBookText
        ? 'STRICT RULE: Base every question directly on the provided repository book excerpt below for this exact grade. NEVER include questions outside this grade or curriculum.'
        : 'STRICT RULE: Align every question strictly with the Sudanese curriculum and uploaded repository books for this exact grade.';

    const sysPrompt = isEng
        ? 'You are an expert Sudanese curriculum English exam writer. ' + strictBookRuleEn + ' Return ONLY a valid JSON array of multiple-choice questions with ZERO extra text or markdown. Every question and all 4 options MUST be 100% in English. NEVER include any other subject.'
        : 'أنت خبير وضع اختبارات المنهج السوداني في منصة نبراس المعرفة. ' + strictBookRuleAr + ' أعد مصفوفة JSON صالحة فقط بدون أي نص إضافي أو علامات ماركداون. كل سؤال يحتوي على: q (نص السؤال)، options (مصفوفة من 4 خيارات مميزة)، correctIndex (رقم 0 إلى 3)، subject (اسم المادة).';

    const userPrompt = isEng
        ? `Generate ${count + 2} brand-new, unique English Language multiple-choice questions for grade "${gradeName}", difficulty: ${diffKey}. Seed: ${seed}.\n` +
          (ctx.contextText ? `\n=== REPOSITORY BOOKS & CURRICULUM SOURCE (STICK STRICTLY TO THIS) ===\n${ctx.contextText}\n=== END SOURCE ===\n\n` : '') +
          (seenRecent.length ? `Do NOT repeat any of these previous questions: ${seenRecent.join(' | ')}\n` : '') +
          `Return ONLY JSON array: [{"subject":"اللغة الإنجليزية","q":"...","options":["...","...","...","..."],"correctIndex":0}]`
        : `أنشئ ${count + 2} سؤالاً جديداً ومتنوعاً وغير مكرر للصف الدراسي "${gradeName}" حصراً، ` +
          (subjectVal === 'ALL'
              ? 'موزعة حصراً على مواد وكتب هذا الصف الموجودة في المستودع أدناه'
              : `في مادة "${subjectVal}" حصراً (يُمنع منعاً باتاً إدخال أي سؤال من مادة أخرى)`) +
          `، بمستوى صعوبة: ${diff.promptAr}. رمز التنويع: ${seed}.\n` +
          (ctx.contextText ? `\n=== كتب ومقررات الصف في المستودع (التزم بها التزاماً تاماً ولا تخرج عنها) ===\n${ctx.contextText}\n=== نهاية المرجع ===\n\n` : '') +
          (seenRecent.length ? `تجنب تكرار أي من هذه الأسئلة السابقة: ${seenRecent.join(' | ')}\n` : '') +
          `أعد مصفوفة JSON فقط بهذا الشكل:\n[{"subject":"${subjectVal === 'ALL' ? 'اسم المادة من القائمة أعلاه' : subjectVal}","q":"نص السؤال","options":["خيار 1","خيار 2","خيار 3","خيار 4"],"correctIndex":0}]`;

    const payload = { message: userPrompt, prompt: userPrompt, systemInstruction: sysPrompt, temperature: 0.9 };
    const endpoints = ['/api/gemini', '/.netlify/functions/gemini'];

    for (const url of endpoints) {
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
            let parsed = parseQuestionsJson(raw, subjectVal);
            if (subjectVal === 'ALL' && Array.isArray(ctx.allowedSubjects) && ctx.allowedSubjects.length > 0) {
                const strictlyMatched = parsed.filter(it => ctx.allowedSubjects.some(as => subjectsMatch(it.subject, as)));
                if (strictlyMatched.length >= Math.min(count, 3)) {
                    parsed = strictlyMatched;
                }
            }
            if (parsed.length > 0) {
                return { questions: parsed, sourceLabel: ctx.sourceLabel || '', fromBook: Boolean(ctx.hasExtractedBookText) };
            }
        } catch (_) {}
    }
    return { questions: [], sourceLabel: ctx.sourceLabel || '', fromBook: false };
}

function pickLocalBattleQuestions(gradeCode, subjectFilter, neededCount, existingKeys, allowFallback = false) {
    const seenHistory = new Set(getSeenQuestionsList(gradeCode, subjectFilter).map(x => x.toLowerCase()));
    const freshPool = [];
    const oldPool = [];

    const pushIfValid = (item) => {
        const __qStr = item && (item.text || item.q);
        if (!__qStr || !Array.isArray(item.options) || item.options.length < 2) return;
        const key = String(__qStr).trim().toLowerCase();
        if (existingKeys.has(key)) return;
        existingKeys.add(key);
        const mixed = shuffleQuestionOptions({ ...item, q: String(__qStr).trim() });
        if (seenHistory.has(key.slice(0, 70))) oldPool.push(mixed);
        else freshPool.push(mixed);
    };

    const repoInfo = typeof window.getGradeRepositorySubjects === 'function' ? window.getGradeRepositorySubjects(gradeCode) : null;
    (appData.quizzes || []).forEach(qz => {
        const mG = !gradeCode || (qz.grade === gradeCode) || (qz.grade === 's3' && (gradeCode === 's3_sci' || gradeCode === 's3_lit'));
        if (!mG) return;
        if (subjectFilter && subjectFilter !== 'ALL' && !subjectsMatch(qz.subject, subjectFilter)) return;
        normalizeQuizQuestions(qz).forEach(item => {
            pushIfValid({
                q: item.text || item.q,
                options: item.options.slice(0, 4),
                correctIndex: Number(item.correctIndex) || 0,
                subject: qz.subject || subjectFilter || 'تحدي'
            });
        });
    });

    if (allowFallback && (freshPool.length + oldPool.length) < neededCount) {
        const allowedSubjs = (repoInfo && repoInfo.allRepoSubjects.length) ? repoInfo.allRepoSubjects : getDefaultSubjectsForGrade(gradeCode);
        const fbFiltered = FALLBACK_BATTLE_BANK.filter(it => {
            if (subjectFilter && subjectFilter !== 'ALL') return subjectsMatch(it.subject, subjectFilter);
            return allowedSubjs.some(s => subjectsMatch(it.subject, s));
        });
        shuffleArray(fbFiltered).forEach(pushIfValid);
    }

    return [...shuffleArray(freshPool), ...shuffleArray(oldPool)].slice(0, neededCount);
}

async function prepareBattleQuestions(gradeCode, gradeName, subjectVal, count, diffKey) {
    const existingKeys = new Set();
    const prevSeen = getSeenQuestionsList(gradeCode, subjectVal);
    let collected = [];
    let usedBookSource = '';

    const batchSizes = count > 12 ? [Math.ceil(count / 2), Math.floor(count / 2)] : [count];
    for (let bIdx = 0; bIdx < batchSizes.length; bIdx++) {
        const res = await fetchAiBattleQuestions(
            gradeCode, gradeName, subjectVal, batchSizes[bIdx], diffKey, bIdx,
            collected.map(x => x.q.slice(0, 90))
        );
        if (res.sourceLabel && !usedBookSource) usedBookSource = res.sourceLabel;
        for (const q of (res.questions || [])) {
            if (collected.length >= count) break;
            const k = q.q.toLowerCase();
            if (existingKeys.has(k)) continue;
            if (collected.some(c => isQbSimilar(c.q, q.q))) continue;
            if (prevSeen.some(s => isQbSimilar(s, q.q))) continue;
            existingKeys.add(k);
            collected.push(q);
        }
    }

    if (collected.length < count) {
        const localMore = pickLocalBattleQuestions(gradeCode, subjectVal, count - collected.length, existingKeys, false);
        collected = collected.concat(localMore);
    }

    if (collected.length < count) {
        const fallbackMore = pickLocalBattleQuestions(gradeCode, subjectVal, count - collected.length, existingKeys, true);
        collected = collected.concat(fallbackMore);
    }

    const finalList = collected.slice(0, count);
    if (finalList.length) {
        recordSeenQuestions(finalList, gradeCode, subjectVal);
        if (usedBookSource && typeof window.showToast === 'function') {
            window.showToast('📚 تم تجهيز أسئلة التحدي من: ' + usedBookSource, 'info');
        }
    }
    return finalList;
}

function getBattleTodayKey() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function getBattleRewardCountToday() {
    const uid = currentLoggedInUser ? String(currentLoggedInUser.id || 'g') : 'g';
    return Number(localStorage.getItem('nibras_qb_rewards_' + uid + '_' + getBattleTodayKey()) || 0);
}

function bumpBattleRewardCountToday() {
    const uid = currentLoggedInUser ? String(currentLoggedInUser.id || 'g') : 'g';
    const key = 'nibras_qb_rewards_' + uid + '_' + getBattleTodayKey();
    localStorage.setItem(key, String(getBattleRewardCountToday() + 1));
}

function generateBattleCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = 'NB';
    for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
}

function getDefaultSubjectsForGrade(gradeCode) {
    if (!gradeCode) return DEFAULT_STAGE_SUBJECTS.s_sci;
    if (gradeCode.startsWith('p')) return DEFAULT_STAGE_SUBJECTS.p;
    if (gradeCode.startsWith('m')) return DEFAULT_STAGE_SUBJECTS.m;
    if (gradeCode === 's3_lit') return DEFAULT_STAGE_SUBJECTS.s_lit;
    if (gradeCode.startsWith('u')) return DEFAULT_STAGE_SUBJECTS.u;
    return DEFAULT_STAGE_SUBJECTS.s_sci;
}

function populateQbSubjectsForGrade(gradeCode) {
    const sel = document.getElementById('qbSubjectSelect');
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

    const finalSubjs = repoSubjs.size > 0 ? Array.from(repoSubjs) : getDefaultSubjectsForGrade(gradeCode);
    finalSubjs.sort((a, b) => (bookCountMap.get(b) || 0) - (bookCountMap.get(a) || 0));

    const prevVal = sel.value;
    const allLabel = bookCountMap.size > 0
        ? '⚡ تحدي شامل من كتب هذا الصف في المستودع (' + bookCountMap.size + ' مواد)'
        : '⚡ تحدي شامل لكل مواد الصف';
    sel.innerHTML = '<option value="ALL">' + allLabel + '</option>' +
        finalSubjs.map(s => {
            const cnt = bookCountMap.get(s) || 0;
            const lbl = cnt > 0 ? ('📚 ' + s + ' (' + cnt + ' كتاب في المستودع)') : ('📘 ' + s);
            return '<option value="' + escapeHtml(s) + '">' + escapeHtml(lbl) + '</option>';
        }).join('');
    if (prevVal && Array.from(sel.options).some(o => o.value === prevVal)) sel.value = prevVal;
}

window.onQbGradeChanged = function() {
    const g = document.getElementById('qbGradeSelect')?.value || '';
    populateQbSubjectsForGrade(g);
};

function setBattleButtonsLoading(loading) {
    qbGenerating = loading;
    const cBtn = document.getElementById('qbCreateRoomBtn');
    const bBtn = document.getElementById('qbBotBattleBtn');
    if (cBtn) {
        cBtn.disabled = loading;
        cBtn.innerText = loading ? '⏳ جاري قراءة كتب الصف وتجهيز التحدي...' : '⚔️ إنشاء غرفة وتحدي صديق';
    }
    if (bBtn) {
        bBtn.disabled = loading;
        bBtn.innerText = loading ? '⏳ جاري قراءة كتب الصف وتوليد التحدي...' : '🤖 تحدٍ فوري ضد روبوت نبراس';
    }
}

function clearBattleTimers() {
    if (qbTimerInterval) { clearInterval(qbTimerInterval); qbTimerInterval = null; }
    if (qbBotTimer) { clearInterval(qbBotTimer); qbBotTimer = null; }
}

function detachBattleListeners() {
    clearBattleTimers();
    if (qbUnsubRoom) { qbUnsubRoom(); qbUnsubRoom = null; }
}

function attachOpenBattleRoomsListener() {
    if (qbUnsubOpenRooms) { qbUnsubOpenRooms(); qbUnsubOpenRooms = null; }
    try {
        const qRef = query(collection(db, "quiz_battles"), where("status", "==", "waiting"));
        qbUnsubOpenRooms = onSnapshot(qRef, (snap) => {
            const cutoff = Date.now() - 1000 * 60 * 30;
            qbOpenRooms = snap.docs
                .map(d => ({ code: d.id, ...d.data() }))
                .filter(r => (r.createdAt || 0) >= cutoff)
                .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
            renderOpenBattleRoomsList();
        }, (err) => console.warn("quiz_battles lobby listener:", err));
    } catch (e) {}
}

function renderOpenBattleRoomsList() {
    const el = document.getElementById('qbOpenRoomsList');
    if (!el) return;
    const myId = currentLoggedInUser ? String(currentLoggedInUser.id || '') : '';
    const available = qbOpenRooms.filter(r => r.hostId !== myId);
    if (!available.length) {
        el.innerHTML = '<div style="text-align:center; padding:18px 10px; font-size:12.5px; font-weight:700; color:var(--text-muted);">لا توجد تحديات مفتوحة حالياً — أنشئ غرفة وتحدَّ صديقك أو جرّب التحدي الفوري ضد البوت! ⚡</div>';
        return;
    }
    el.innerHTML = available.map(r => {
        const qCnt = Array.isArray(r.questions) ? r.questions.length : 5;
        const dLbl = r.difficultyLabel || 'متوسط 🟡';
        return '<div class="qb-room-row">' +
            '<div style="min-width:0; flex:1;">' +
                '<div style="font-size:14px; font-weight:900; color:var(--text-dark);">⚔️ ' + escapeHtml(r.hostName || 'طالب') + ' ينتظر منافساً</div>' +
                '<div style="font-size:11.5px; font-weight:700; color:var(--text-muted);">📘 ' + escapeHtml(r.subjectLabel || 'تحدي شامل') + ' • ' + escapeHtml(r.gradeName || '') + ' • ' + qCnt + ' أسئلة • ' + escapeHtml(dLbl) + ' • <b style="direction:ltr; font-family:monospace;">' + escapeHtml(r.code) + '</b></div>' +
            '</div>' +
            '<button type="button" class="btn btn-primary btn-sm" style="width:auto; padding:8px 14px;" onclick="joinQuizBattleByCode(\'' + escapeHtml(r.code) + '\')">اقبل التحدي 🔥</button>' +
        '</div>';
    }).join('');
}

window.openQuizBattleScreen = function() {
    if (typeof window.switchStudentScreen === 'function') {
        window.switchStudentScreen('quiz-battle-view');
    }
    renderQuizBattleLobby();
};

window.renderQuizBattleLobby = function() {
    detachBattleListeners();
    setBattleButtonsLoading(false);
    qbActiveCode = null;
    qbRole = null;
    qbRoomData = null;

    const lobby = document.getElementById('qbLobbyPane');
    const wait = document.getElementById('qbWaitingPane');
    const arena = document.getElementById('qbArenaPane');
    const result = document.getElementById('qbResultPane');
    if (lobby) lobby.style.display = 'block';
    if (wait) wait.style.display = 'none';
    if (arena) arena.style.display = 'none';
    if (result) result.style.display = 'none';

    const gradeSel = document.getElementById('qbGradeSelect');
    const myGradeCode = currentLoggedInUser ? (reverseGradeNames[currentLoggedInUser.grade] || 's3_sci') : 's3_sci';
    if (gradeSel && Array.from(gradeSel.options).some(o => o.value === myGradeCode)) {
        gradeSel.value = myGradeCode;
    }
    populateQbSubjectsForGrade(gradeSel ? gradeSel.value : myGradeCode);
    attachOpenBattleRoomsListener();
};

window.createQuizBattleRoom = async function() {
    if (qbGenerating || !currentLoggedInUser || currentLoggedInUser.role !== 'student') return;
    const gradeCode = document.getElementById('qbGradeSelect')?.value || reverseGradeNames[currentLoggedInUser.grade] || 's3_sci';
    const gradeName = gradeNames[gradeCode] || currentLoggedInUser.grade || 'الثالث الثانوي - علمي';
    const subjectVal = document.getElementById('qbSubjectSelect')?.value || 'ALL';
    const subjectLabel = subjectVal === 'ALL' ? 'تحدي شامل' : subjectVal;
    const count = Math.max(5, Math.min(20, Number(document.getElementById('qbCountSelect')?.value || 5)));
    const diffKey = document.getElementById('qbDifficultySelect')?.value || 'medium';
    const diffMeta = DIFFICULTY_META[diffKey] || DIFFICULTY_META.medium;

    setBattleButtonsLoading(true);
    try {
        const questions = await prepareBattleQuestions(gradeCode, gradeName, subjectVal, count, diffKey);
        if (!questions.length) {
            window.showToast('تعذر تجهيز أسئلة لهذه المادة الآن، تأكد من الاتصال بالإنترنت وحاول مجدداً.', 'warning');
            return;
        }
        const code = generateBattleCode();
        const payload = {
            code: code,
            grade: gradeCode,
            gradeName: gradeName,
            subjectLabel: subjectLabel,
            difficulty: diffKey,
            difficultyLabel: diffMeta.label,
            secPerQ: diffMeta.secPerQ,
            questionCount: questions.length,
            status: 'waiting',
            questions: questions,
            hostId: String(currentLoggedInUser.id),
            hostName: currentLoggedInUser.name || 'طالب',
            hostScore: 0,
            hostProgress: 0,
            hostDone: false,
            guestId: '',
            guestName: '',
            guestScore: 0,
            guestProgress: 0,
            guestDone: false,
            createdAt: Date.now()
        };
        await setDoc(doc(db, "quiz_battles", code), payload);
        qbActiveCode = code;
        qbRole = 'host';
        qbRewardClaimedForCode = '';
        subscribeToBattleRoom(code);
        window.showToast('⚔️ تم إنشاء غرفة التحدي (' + questions.length + ' أسئلة — ' + diffMeta.label + ')! الكود: ' + code, 'success');
    } catch (e) {
        window.showToast('تعذر إنشاء الغرفة الآن، تأكد من الاتصال بالإنترنت.', 'error');
    } finally {
        setBattleButtonsLoading(false);
    }
};

window.joinQuizBattleByCode = async function(directCode) {
    if (!currentLoggedInUser || currentLoggedInUser.role !== 'student') return;
    const raw = directCode || (document.getElementById('qbJoinCodeInput')?.value || '');
    const code = String(raw).trim().toUpperCase();
    if (!code || code.length < 4) return window.showToast('أدخل كود التحدي الصحيح أولاً.', 'warning');

    try {
        const ref = doc(db, "quiz_battles", code);
        const snap = await getDoc(ref);
        if (!snap.exists()) return window.showToast('لم يتم العثور على غرفة بهذا الكود.', 'error');
        const data = snap.data();
        if (data.hostId === String(currentLoggedInUser.id)) {
            qbActiveCode = code;
            qbRole = 'host';
            subscribeToBattleRoom(code);
            return;
        }
        if (data.status !== 'waiting') {
            return window.showToast('هذه الجولة بدأت بالفعل أو انتهت، جرّب غرفة أخرى!', 'warning');
        }
        await updateDoc(ref, {
            guestId: String(currentLoggedInUser.id),
            guestName: currentLoggedInUser.name || 'منافس',
            guestScore: 0,
            guestProgress: 0,
            guestDone: false,
            status: 'active',
            startedAt: Date.now()
        });
        qbActiveCode = code;
        qbRole = 'guest';
        qbRewardClaimedForCode = '';
        subscribeToBattleRoom(code);
    } catch (e) {
        window.showToast('تعذر الانضمام للغرفة الآن.', 'error');
    }
};

window.startBotQuizBattle = async function() {
    if (qbGenerating || !currentLoggedInUser) return;
    detachBattleListeners();
    const gradeCode = document.getElementById('qbGradeSelect')?.value || reverseGradeNames[currentLoggedInUser.grade] || 's3_sci';
    const gradeName = gradeNames[gradeCode] || currentLoggedInUser.grade || 'الثالث الثانوي - علمي';
    const subjectVal = document.getElementById('qbSubjectSelect')?.value || 'ALL';
    const subjectLabel = subjectVal === 'ALL' ? 'تحدي شامل' : subjectVal;
    const count = Math.max(5, Math.min(20, Number(document.getElementById('qbCountSelect')?.value || 5)));
    const diffKey = document.getElementById('qbDifficultySelect')?.value || 'medium';
    const diffMeta = DIFFICULTY_META[diffKey] || DIFFICULTY_META.medium;

    setBattleButtonsLoading(true);
    try {
        const questions = await prepareBattleQuestions(gradeCode, gradeName, subjectVal, count, diffKey);
        if (!questions.length) {
            window.showToast('تعذر تجهيز أسئلة لهذه المادة الآن، تأكد من الاتصال بالإنترنت.', 'warning');
            return;
        }
        qbActiveCode = 'BOT_' + Date.now();
        qbRole = 'bot';
        qbRewardClaimedForCode = '';
        qbRoomData = {
            code: qbActiveCode,
            gradeName: gradeName,
            subjectLabel: subjectLabel,
            difficulty: diffKey,
            difficultyLabel: diffMeta.label,
            secPerQ: diffMeta.secPerQ,
            questionCount: questions.length,
            status: 'active',
            questions: questions,
            hostId: String(currentLoggedInUser.id),
            hostName: currentLoggedInUser.name || 'أنت',
            hostScore: 0,
            hostProgress: 0,
            hostDone: false,
            guestId: 'nibras_bot',
            guestName: '🤖 روبوت نبراس',
            guestScore: 0,
            guestProgress: 0,
            guestDone: false
        };

        beginBattleMatchPlay();

        const totalQ = questions.length;
        qbBotTimer = setInterval(() => {
            if (!qbRoomData || qbRoomData.guestDone) {
                if (qbBotTimer) { clearInterval(qbBotTimer); qbBotTimer = null; }
                return;
            }
            const botCorrect = Math.random() < diffMeta.botAcc;
            qbRoomData.guestProgress = Math.min(totalQ, qbRoomData.guestProgress + 1);
            if (botCorrect) qbRoomData.guestScore += (10 + Math.floor(Math.random() * 4));
            if (qbRoomData.guestProgress >= totalQ) {
                qbRoomData.guestDone = true;
                if (qbBotTimer) { clearInterval(qbBotTimer); qbBotTimer = null; }
            }
            updateBattleScoreboardUI();
            if (qbRoomData.hostDone && qbRoomData.guestDone) {
                finishBattleAndShowResult();
            }
        }, 6200);
    } finally {
        setBattleButtonsLoading(false);
    }
};

function subscribeToBattleRoom(code) {
    detachBattleListeners();
    let matchStarted = false;
    qbUnsubRoom = onSnapshot(doc(db, "quiz_battles", code), (snap) => {
        if (!snap.exists()) {
            window.showToast('تم إلغاء غرفة التحدي.', 'warning');
            renderQuizBattleLobby();
            return;
        }
        qbRoomData = { code: snap.id, ...snap.data() };
        if (qbRoomData.status === 'waiting') {
            showBattleWaitingRoom(qbRoomData);
        } else if (qbRoomData.status === 'active') {
            if (!matchStarted) {
                matchStarted = true;
                beginBattleMatchPlay();
            } else {
                updateBattleScoreboardUI();
                if (qbRoomData.hostDone && qbRoomData.guestDone) {
                    finishBattleAndShowResult();
                }
            }
        }
    }, (err) => console.warn("quiz_battle room listener:", err));
}

function showBattleWaitingRoom(room) {
    document.getElementById('qbLobbyPane').style.display = 'none';
    document.getElementById('qbArenaPane').style.display = 'none';
    document.getElementById('qbResultPane').style.display = 'none';
    const wait = document.getElementById('qbWaitingPane');
    if (wait) wait.style.display = 'block';
    const codeEl = document.getElementById('qbWaitingCode');
    if (codeEl) codeEl.innerText = room.code || '';
    const subEl = document.getElementById('qbWaitingSub');
    const qCnt = Array.isArray(room.questions) ? room.questions.length : 5;
    if (subEl) subEl.innerText = '📘 ' + (room.subjectLabel || 'تحدي شامل') + ' • ' + (room.gradeName || '') + ' • ' + qCnt + ' أسئلة • ' + (room.difficultyLabel || 'متوسط');
}

window.shareBattleInviteWhatsApp = function() {
    if (!qbActiveCode) return;
    const siteOrigin = (window.location.protocol === 'http:' || window.location.protocol === 'https:') ? window.location.origin : 'https://nibras-almaarefah.vercel.app';
    const msg = '⚔️ اتحداك في جولة 1 ضد 1 مباشرة على منصة نبراس المعرفة!\n🔑 كود الغرفة: ' + qbActiveCode + '\nادخل الآن واقبل التحدي:\n' + siteOrigin;
    window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener');
};

window.cancelWaitingBattleRoom = async function() {
    const code = qbActiveCode;
    const role = qbRole;
    detachBattleListeners();
    if (code && role === 'host' && code.indexOf('BOT_') !== 0) {
        try { await deleteDoc(doc(db, "quiz_battles", code)); } catch (e) {}
    }
    renderQuizBattleLobby();
};

function beginBattleMatchPlay() {
    qbCurrentIdx = 0;
    qbMyScore = 0;
    qbMyCorrect = 0;
    qbQuestionAnswered = false;

    document.getElementById('qbLobbyPane').style.display = 'none';
    document.getElementById('qbWaitingPane').style.display = 'none';
    document.getElementById('qbResultPane').style.display = 'none';
    document.getElementById('qbArenaPane').style.display = 'block';

    updateBattleScoreboardUI();
    renderCurrentBattleQuestion();
}

function updateBattleScoreboardUI() {
    if (!qbRoomData) return;
    const totalQ = getRoomQuestionCount();
    const isHost = (qbRole === 'host' || qbRole === 'bot');
    const myName = isHost ? qbRoomData.hostName : qbRoomData.guestName;
    const oppName = isHost ? (qbRoomData.guestName || 'المنافس') : (qbRoomData.hostName || 'المنافس');
    const mySc = isHost ? qbRoomData.hostScore : qbRoomData.guestScore;
    const oppSc = isHost ? qbRoomData.guestScore : qbRoomData.hostScore;
    const oppProg = isHost ? qbRoomData.guestProgress : qbRoomData.hostProgress;

    const elMeN = document.getElementById('qbMeName');
    const elMeS = document.getElementById('qbMeScore');
    const elOppN = document.getElementById('qbOppName');
    const elOppS = document.getElementById('qbOppScore');
    const elOppP = document.getElementById('qbOppProg');

    if (elMeN) elMeN.innerText = (myName || 'أنت').split(' ')[0];
    if (elMeS) elMeS.innerText = String(mySc || 0);
    if (elOppN) elOppN.innerText = (oppName || 'المنافس').split(' ')[0];
    if (elOppS) elOppS.innerText = String(oppSc || 0);
    if (elOppP) elOppP.innerText = 'أجاب ' + (oppProg || 0) + '/' + totalQ;
}

function renderCurrentBattleQuestion() {
    if (!qbRoomData || !Array.isArray(qbRoomData.questions)) return;
    if (qbTimerInterval) { clearInterval(qbTimerInterval); qbTimerInterval = null; }

    if (qbCurrentIdx >= qbRoomData.questions.length) {
        markMyBattleFinished();
        return;
    }

    const qObj = qbRoomData.questions[qbCurrentIdx];
    qbQuestionAnswered = false;
    qbTimeLeft = getRoomSecPerQ();

    const qCounter = document.getElementById('qbQCounter');
    const qTimer = document.getElementById('qbQTimer');
    const qText = document.getElementById('qbQText');
    const qOpts = document.getElementById('qbQOpts');
    const waitOpp = document.getElementById('qbWaitOppNotice');

    if (waitOpp) waitOpp.style.display = 'none';
    if (qCounter) qCounter.innerText = 'السؤال ' + (qbCurrentIdx + 1) + ' من ' + qbRoomData.questions.length + (qObj.subject ? ' • 📘 ' + qObj.subject : '');
    if (qTimer) {
        qTimer.innerText = '⏱️ ' + qbTimeLeft + 'ث';
        qTimer.className = 'qb-timer-pill';
    }
    const isEng = isEnglishSubject(qObj.subject || qbRoomData.subjectLabel);
    if (qText) {
        qText.innerText = qObj.q || '';
        qText.dir = isEng ? 'ltr' : 'rtl';
    }

    const letters = isEng ? ['A', 'B', 'C', 'D'] : ['أ', 'ب', 'ج', 'د'];
    if (qOpts) {
        qOpts.innerHTML = (qObj.options || []).map((opt, idx) =>
            '<button type="button" class="qb-opt-btn" id="qbOpt_' + idx + '" dir="' + (isEng ? 'ltr' : 'rtl') + '" onclick="answerBattleQuestion(' + idx + ')">' +
                '<span class="qb-opt-ltr">' + (letters[idx] || (idx + 1)) + '</span>' +
                '<span>' + escapeHtml(opt) + '</span>' +
            '</button>'
        ).join('');
    }

    qbTimerInterval = setInterval(() => {
        qbTimeLeft--;
        if (qTimer) {
            qTimer.innerText = '⏱️ ' + Math.max(0, qbTimeLeft) + 'ث';
            if (qbTimeLeft <= 5) qTimer.classList.add('is-danger');
        }
        if (qbTimeLeft <= 0) {
            clearInterval(qbTimerInterval);
            qbTimerInterval = null;
            if (!qbQuestionAnswered) window.answerBattleQuestion(-1);
        }
    }, 1000);
}

window.answerBattleQuestion = async function(chosenIdx) {
    if (qbQuestionAnswered || !qbRoomData) return;
    qbQuestionAnswered = true;
    if (qbTimerInterval) { clearInterval(qbTimerInterval); qbTimerInterval = null; }

    const qObj = qbRoomData.questions[qbCurrentIdx];
    const correctIdx = Number(qObj.correctIndex) || 0;
    const isCorrect = (chosenIdx === correctIdx);

    document.querySelectorAll('.qb-opt-btn').forEach(b => b.disabled = true);
    const correctBtn = document.getElementById('qbOpt_' + correctIdx);
    if (correctBtn) correctBtn.classList.add('is-correct');
    if (chosenIdx >= 0 && !isCorrect) {
        const wrongBtn = document.getElementById('qbOpt_' + chosenIdx);
        if (wrongBtn) wrongBtn.classList.add('is-wrong');
    }

    if (isCorrect) {
        const speedBonus = Math.max(0, Math.min(5, Math.ceil(qbTimeLeft / 4)));
        qbMyScore += (10 + speedBonus);
        qbMyCorrect++;
    } else if (typeof window.recordStudentMistake === 'function') {
        window.recordStudentMistake({
            q: qObj.q,
            subject: qObj.subject || (qbRoomData && qbRoomData.subjectLabel) || 'تحدي 1 ضد 1',
            options: qObj.options || [],
            correctIndex: correctIdx,
            userAnswer: (chosenIdx >= 0 && qObj.options && qObj.options[chosenIdx]) ? qObj.options[chosenIdx] : 'انتهى الوقت',
            correctAnswer: (qObj.options && qObj.options[correctIdx]) ? qObj.options[correctIdx] : '',
            source: 'battle',
            sourceTitle: 'تحدي 1 ضد 1'
        });
    }

    const nextProgress = qbCurrentIdx + 1;
    const isHost = (qbRole === 'host' || qbRole === 'bot');
    if (isHost) {
        qbRoomData.hostScore = qbMyScore;
        qbRoomData.hostProgress = nextProgress;
    } else {
        qbRoomData.guestScore = qbMyScore;
        qbRoomData.guestProgress = nextProgress;
    }
    updateBattleScoreboardUI();

    if (qbRole !== 'bot' && qbActiveCode) {
        const patch = isHost
            ? { hostScore: qbMyScore, hostProgress: nextProgress }
            : { guestScore: qbMyScore, guestProgress: nextProgress };
        updateDoc(doc(db, "quiz_battles", qbActiveCode), patch).catch(() => {});
    }

    setTimeout(() => {
        qbCurrentIdx++;
        renderCurrentBattleQuestion();
    }, 950);
};

async function markMyBattleFinished() {
    if (!qbRoomData) return;
    const totalQ = getRoomQuestionCount();
    const isHost = (qbRole === 'host' || qbRole === 'bot');
    if (isHost) qbRoomData.hostDone = true;
    else qbRoomData.guestDone = true;

    if (qbRole !== 'bot' && qbActiveCode) {
        const patch = isHost
            ? { hostDone: true, hostScore: qbMyScore, hostProgress: totalQ }
            : { guestDone: true, guestScore: qbMyScore, guestProgress: totalQ };
        try { await updateDoc(doc(db, "quiz_battles", qbActiveCode), patch); } catch (e) {}
    }

    if (qbRoomData.hostDone && qbRoomData.guestDone) {
        finishBattleAndShowResult();
    } else {
        const waitOpp = document.getElementById('qbWaitOppNotice');
        if (waitOpp) waitOpp.style.display = 'block';
        const qOpts = document.getElementById('qbQOpts');
        if (qOpts) qOpts.innerHTML = '';
        const qText = document.getElementById('qbQText');
        if (qText) qText.innerText = '✅ أنهيت جميع الأسئلة بنتيجة ' + qbMyScore + ' نقطة!';
    }
}

async function finishBattleAndShowResult() {
    if (!qbRoomData) return;
    clearBattleTimers();

    const isHost = (qbRole === 'host' || qbRole === 'bot');
    const mySc = isHost ? (qbRoomData.hostScore || 0) : (qbRoomData.guestScore || 0);
    const oppSc = isHost ? (qbRoomData.guestScore || 0) : (qbRoomData.hostScore || 0);
    const oppName = isHost ? (qbRoomData.guestName || 'المنافس') : (qbRoomData.hostName || 'المنافس');

    const outcome = mySc > oppSc ? 'win' : (mySc === oppSc ? 'draw' : 'loss');
    let gems = outcome === 'win' ? BATTLE_WIN_GEMS : (outcome === 'draw' ? BATTLE_DRAW_GEMS : BATTLE_LOSS_GEMS);
    let rewardMsg = '';

    if (qbRewardClaimedForCode !== qbActiveCode) {
        qbRewardClaimedForCode = qbActiveCode;
        if (getBattleRewardCountToday() < BATTLE_MAX_REWARDED_PER_DAY) {
            bumpBattleRewardCountToday();
            if (currentLoggedInUser && currentLoggedInUser.role === 'student') {
                updateDoc(doc(db, "users", currentLoggedInUser.docId || currentLoggedInUser.id), {
                    points: increment(gems)
                }).catch(() => {});
            }
            rewardMsg = '💎 تمت إضافة +' + gems + ' جوهرة لرصيدك!';
        } else {
            gems = 0;
            rewardMsg = 'أكملت الحد اليومي لمكافآت التحدي (5 جولات مأجورة/يوم) — يمكنك مواصلة اللعب للمنافسة والتدريب!';
        }
        if (outcome === 'win') {
            if (typeof window.launchConfetti === 'function') window.launchConfetti();
            playGentleChime();
        }
    }

    document.getElementById('qbArenaPane').style.display = 'none';
    const resPane = document.getElementById('qbResultPane');
    if (resPane) {
        const ico = outcome === 'win' ? '🏆' : (outcome === 'draw' ? '🤝' : '💪');
        const heading = outcome === 'win' ? 'انتصار ساحق! أنت بطل الجولة!' : (outcome === 'draw' ? 'تعادل مثير!' : 'جولة قوية! حظاً أوفر في القادمة');
        const accent = outcome === 'win' ? 'var(--success)' : (outcome === 'draw' ? 'var(--secondary-dark)' : 'var(--primary)');

        resPane.style.display = 'block';
        resPane.innerHTML =
            '<div class="qb-result-card">' +
                '<div style="font-size:56px; margin-bottom:6px;">' + ico + '</div>' +
                '<h3 style="font-size:21px; font-weight:900; color:' + accent + '; margin-bottom:10px;">' + heading + '</h3>' +
                '<div class="qb-final-scores">' +
                    '<div class="qb-final-pill is-me"><small>نقاطك</small><b>' + mySc + '</b></div>' +
                    '<div style="font-weight:900; font-size:16px; color:var(--text-muted);">VS</div>' +
                    '<div class="qb-final-pill"><small>' + escapeHtml(oppName.split(' ')[0]) + '</small><b>' + oppSc + '</b></div>' +
                '</div>' +
                '<div style="font-size:13px; font-weight:800; color:var(--secondary-dark); margin:12px 0;">' + rewardMsg + '</div>' +
                '<div class="cert-actions-grid" style="margin-top:14px;">' +
                    '<button type="button" class="btn btn-primary" style="padding:12px;" onclick="renderQuizBattleLobby()">⚔️ تحدٍ جديد</button>' +
                    '<button type="button" class="btn btn-secondary" style="padding:12px;" onclick="openCertificateModal(\'rank\')">🏅 شارك شهادة تفوقك</button>' +
                '</div>' +
            '</div>';
    }
}

window.leaveQuizBattle = function() {
    detachBattleListeners();
    renderQuizBattleLobby();
};
