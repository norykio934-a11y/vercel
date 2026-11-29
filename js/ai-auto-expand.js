// Nibras Al-Maarefah — AI Autonomous Content Expansion Engine (On-Demand + Admin/Lib Factory)
import {
    db,
    appData,
    currentLoggedInUser,
    gradeNames,
    escapeHtml,
    collection,
    addDoc
} from './core.js';

const STUDENT_DAILY_AUTO_CAP = 10;

export const NIBRAS_CURRICULUM_SUBJECTS = {
    p1: ['اللغة العربية', 'الرياضيات', 'التربية الإسلامية', 'اللغة الإنجليزية'],
    p2: ['اللغة العربية', 'الرياضيات', 'التربية الإسلامية', 'اللغة الإنجليزية'],
    p3: ['اللغة العربية', 'الرياضيات', 'العلوم', 'التربية الإسلامية', 'اللغة الإنجليزية'],
    p4: ['اللغة العربية', 'الرياضيات', 'العلوم', 'التربية الإسلامية', 'اللغة الإنجليزية', 'الدراسات الاجتماعية'],
    p5: ['اللغة العربية', 'الرياضيات', 'العلوم', 'التربية الإسلامية', 'اللغة الإنجليزية', 'الدراسات الاجتماعية'],
    p6: ['اللغة العربية', 'الرياضيات', 'العلوم', 'التربية الإسلامية', 'اللغة الإنجليزية', 'الجغرافيا', 'التاريخ'],
    m1: ['اللغة العربية', 'الرياضيات', 'العلوم', 'اللغة الإنجليزية', 'التربية الإسلامية', 'التاريخ', 'الجغرافيا', 'تكنولوجيا المعلومات'],
    m2: ['اللغة العربية', 'الرياضيات', 'العلوم', 'اللغة الإنجليزية', 'التربية الإسلامية', 'التاريخ', 'الجغرافيا', 'تكنولوجيا المعلومات'],
    m3: ['اللغة العربية', 'الرياضيات', 'العلوم', 'اللغة الإنجليزية', 'التربية الإسلامية', 'التاريخ', 'الجغرافيا', 'تكنولوجيا المعلومات'],
    s1: ['الفيزياء', 'الكيمياء', 'الرياضيات', 'الأحياء', 'اللغة العربية', 'اللغة الإنجليزية', 'التربية الإسلامية', 'علوم الحاسوب'],
    s2: ['الفيزياء', 'الكيمياء', 'الرياضيات', 'الأحياء', 'اللغة العربية', 'اللغة الإنجليزية', 'التربية الإسلامية', 'علوم الحاسوب'],
    s3_sci: ['الفيزياء', 'الكيمياء', 'الرياضيات المتخصصة', 'الأحياء', 'اللغة العربية', 'اللغة الإنجليزية', 'التربية الإسلامية', 'علوم الحاسوب'],
    s3_lit: ['اللغة العربية', 'اللغة الإنجليزية', 'الرياضيات الأساسية', 'التربية الإسلامية', 'التاريخ', 'الجغرافيا', 'الدراسات الإسلامية', 'الاقتصاد'],
    u1: ['اللغة الإنجليزية الأكاديمية', 'علوم الحاسوب والبرمجة', 'الفيزياء الجامعية', 'الكيمياء العامة', 'الرياضيات والتفاضل', 'التشريح والعلوم الطبية']
};

const ALL_ORDERED_GRADES = ['p1','p2','p3','p4','p5','p6','m1','m2','m3','s1','s2','s3_sci','s3_lit','u1'];

const activeAutoJobs = new Set();
const attemptedAutoJobs = new Set();

let afRunning = false;
let afStopRequested = false;

function normalizeTxt(s) {
    return String(s || '').trim().toLowerCase()
        .replace(/[إأآا]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ');
}

function isEnglishSubj(s) {
    const n = normalizeTxt(s);
    return n.includes('انجليز') || n.includes('english') || n.includes('انقليز');
}

function subjectsEqual(a, b) {
    if (!a || !b) return false;
    if (isEnglishSubj(a) && isEnglishSubj(b)) return true;
    return normalizeTxt(a) === normalizeTxt(b);
}

function getTodayStamp() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function getStudentDailyCount() {
    const key = 'nibras_ai_auto_exp_' + getTodayStamp();
    return Number(localStorage.getItem(key) || 0);
}

function bumpStudentDailyCount() {
    const key = 'nibras_ai_auto_exp_' + getTodayStamp();
    localStorage.setItem(key, String(getStudentDailyCount() + 1));
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

window.getStandardSubjectsForGrade = function(gradeCode) {
    return (NIBRAS_CURRICULUM_SUBJECTS[gradeCode] || NIBRAS_CURRICULUM_SUBJECTS.s3_sci).slice();
};

function getMergedSubjectsForGrade(gradeCode) {
    const set = new Set(window.getStandardSubjectsForGrade(gradeCode));
    (appData.subjects || []).forEach(s => { if (s.grade === gradeCode && s.name) set.add(s.name.trim()); });
    (appData.books || []).forEach(b => { if (b.grade === gradeCode && b.subject) set.add(b.subject.trim()); });
    (appData.quizzes || []).forEach(q => { if (q.grade === gradeCode && q.subject) set.add(q.subject.trim()); });
    (appData.flashcards || []).forEach(f => { if (f.grade === gradeCode && f.subject) set.add(f.subject.trim()); });
    return Array.from(set);
}

async function callNibrasAiEndpoint(prompt, systemInstruction) {
    const payload = { message: prompt, prompt: prompt, systemInstruction: systemInstruction };
    let lastErr = 'فشل الاتصال بالذكاء الاصطناعي';
    for (const url of ['/api/gemini', '/.netlify/functions/gemini']) {
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                lastErr = data?.error || ('HTTP ' + res.status);
                continue;
            }
            const raw = data?.reply || data?.text || data?.response || '';
            if (raw) return raw;
        } catch (e) {
            lastErr = e.message || lastErr;
        }
    }
    throw new Error(lastErr);
}

function extractJsonObject(rawText) {
    let cleaned = String(rawText || '').trim();
    cleaned = cleaned.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
    try {
        return JSON.parse(cleaned);
    } catch (_) {
        const s = cleaned.indexOf('{');
        const e = cleaned.lastIndexOf('}');
        if (s >= 0 && e > s) {
            const slice = cleaned.slice(s, e + 1).replace(/,\s*([}\]])/g, '$1');
            return JSON.parse(slice);
        }
        throw new Error('تعذر قراءة صيغة JSON من رد الذكاء الاصطناعي');
    }
}

function shuffleChoices(qItem) {
    const opts = qItem.options.slice(0, 4).map(o => String(o || '').trim());
    const cIdx = Math.max(0, Math.min(opts.length - 1, Number(qItem.correctIndex) || 0));
    const pairs = opts.map((t, i) => ({ t, ok: i === cIdx }));
    for (let i = pairs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = pairs[i]; pairs[i] = pairs[j]; pairs[j] = tmp;
    }
    return {
        q: String(qItem.q || '').trim(),
        options: pairs.map(p => p.t),
        correctIndex: Math.max(0, pairs.findIndex(p => p.ok))
    };
}

// =========================================================================
// Core Generator: Quiz or Flashcard Deck -> Permanent Save in Firestore
// =========================================================================
async function generateAndPublishItem({ type, gradeCode, subjectName, count = 6, difficulty = 'medium', roleTag = 'ai_auto' }) {
    const gradeName = gradeNames[gradeCode] || gradeCode;
    const isEng = isEnglishSubj(subjectName);
    const seed = Math.random().toString(36).slice(2, 8) + '-' + Date.now();
    const diffAr = difficulty === 'easy' ? 'سهل وتأسيسي' : (difficulty === 'hard' ? 'صعب وبمستوى الشهادة والتميز' : 'متوسط ومتوازن');

    if (type === 'quiz') {
        const existingTitles = (appData.quizzes || [])
            .filter(q => q.grade === gradeCode && subjectsEqual(q.subject, subjectName))
            .map(q => q.title)
            .filter(Boolean)
            .slice(0, 15);

        const sysPrompt = isEng
            ? 'You are a Sudanese curriculum English exam designer. Return ONLY a valid JSON object with ZERO markdown or extra text. Every question and all 4 options MUST be strictly in English Language (Grammar, Tenses, Prepositions, Vocabulary, Comprehension). NEVER include other subjects.'
            : 'أنت خبير مناهج سودانية ومصمم اختبارات تفاعلية لمنصة نبراس المعرفة. أعد كائن JSON صالح ومكتمل فقط بدون أي نص خارجه أو علامات ماركداون. التزم التزاماً صارماً بالمادة والصف المطلوبين فقط.';

        const userPrompt = isEng
            ? `Create a brand-new English Language interactive quiz for grade "${gradeName}" (difficulty: ${difficulty}) with ${count} unique multiple-choice questions. Seed: ${seed}.\n` +
              (existingTitles.length ? `Existing quiz titles (choose a DIFFERENT topic/unit): ${existingTitles.join(' | ')}\n` : '') +
              `Return ONLY JSON: {"title":"Short descriptive English quiz title","questions":[{"q":"Question in English","options":["Option A","Option B","Option C","Option D"],"correctIndex":0}]}`
            : `أنشئ اختباراً تفاعلياً جديداً ومميزاً لطلاب "${gradeName}" في مادة "${subjectName}" حصراً (${count} أسئلة اختيار من متعدد)، بمستوى صعوبة: ${diffAr}. اختر وحدة أو درساً محدداً من المنهج. رمز التنويع: ${seed}.\n` +
              (existingTitles.length ? `عناوين الاختبارات الموجودة بالفعل في المنصة (ممنوع تكرارها، اختر درساً أو باباً مختلفاً): ${existingTitles.join(' | ')}\n` : '') +
              `أعد كائن JSON فقط بهذا الهيكل الدقيق:\n{"title":"عنوان جذاب يوضح الباب أو الدرس","questions":[{"q":"نص السؤال","options":["خيار 1","خيار 2","خيار 3","خيار 4"],"correctIndex":0}]}`;

        const raw = await callNibrasAiEndpoint(userPrompt, sysPrompt);
        const parsed = extractJsonObject(raw);
        const rawQs = Array.isArray(parsed.questions) ? parsed.questions : (Array.isArray(parsed.quiz) ? parsed.quiz : []);
        const cleanQs = [];
        const seenQ = new Set();
        for (const item of rawQs) {
            if (!item || !item.q || !Array.isArray(item.options) || item.options.length < 4) continue;
            const qStr = String(item.q).trim();
            if (isEng && !/[A-Za-z]{3,}/.test(qStr)) continue;
            const key = qStr.toLowerCase();
            if (!qStr || seenQ.has(key)) continue;
            seenQ.add(key);
            cleanQs.push(shuffleChoices(item));
        }
        if (cleanQs.length < 3) {
            throw new Error('لم يولّد الذكاء الاصطناعي أسئلة كافية وصالحة لهذه المادة.');
        }

        const finalTitle = String(parsed.title || ('تحدي ' + subjectName + ' — مراجعة شاملة')).trim();
        const docPayload = {
            title: finalTitle,
            grade: gradeCode,
            subject: subjectName,
            timeLimit: Math.max(5, Math.ceil(cleanQs.length * 1.2)),
            pointsPerQuestion: 10,
            questions: cleanQs,
            autoGenerated: true,
            generatedBy: roleTag,
            difficulty: difficulty,
            date: new Date().toLocaleDateString('ar-EG'),
            createdAt: Date.now()
        };
        const ref = await addDoc(collection(db, "quizzes"), docPayload);
        return { id: ref.id, title: finalTitle, count: cleanQs.length, type: 'quiz' };
    } else {
        const existingTitles = (appData.flashcards || [])
            .filter(f => f.grade === gradeCode && subjectsEqual(f.subject, subjectName))
            .map(f => f.title)
            .filter(Boolean)
            .slice(0, 15);

        const sysPrompt = isEng
            ? 'You are an English curriculum study-card designer. Return ONLY a valid JSON object with ZERO markdown or extra text. Front should be an English word, grammar rule, or expression; Back should be a clear concise meaning/example (in English with brief Arabic translation if helpful).'
            : 'أنت خبير مناهج سودانية ومصمم بطاقات مراجعة سريعة (Flashcards) لمنصة نبراس المعرفة. أعد كائن JSON صالح ومكتمل فقط بدون أي نص خارجه أو علامات ماركداون.';

        const userPrompt = isEng
            ? `Create a brand-new English Language flashcard study deck for grade "${gradeName}" with ${count} concise flashcards covering vocabulary, idioms, or grammar rules. Seed: ${seed}.\n` +
              (existingTitles.length ? `Existing deck titles (choose a DIFFERENT topic): ${existingTitles.join(' | ')}\n` : '') +
              `Return ONLY JSON: {"title":"Short deck title","cards":[{"front":"Term or question","back":"Concise answer + short example"}]}`
            : `أنشئ حزمة بطاقات مراجعة سريعة (Flashcards) جديدة لطلاب "${gradeName}" في مادة "${subjectName}" حصراً تحتوي على ${count} بطاقات مركزة (أهم القوانين أو التعاريف أو المصطلحات الامتحانية). رمز التنويع: ${seed}.\n` +
              (existingTitles.length ? `عناوين الحزم الموجودة بالفعل (اختر وحدة أو موضوعاً مختلفاً): ${existingTitles.join(' | ')}\n` : '') +
              `أعد كائن JSON فقط بهذا الهيكل الدقيق:\n{"title":"عنوان جذاب لحزمة المراجعة","cards":[{"front":"السؤال أو المصطلح أو القانون","back":"الإجابة المختصرة الدقيقة"}]}`;

        const raw = await callNibrasAiEndpoint(userPrompt, sysPrompt);
        const parsed = extractJsonObject(raw);
        const rawCards = Array.isArray(parsed.cards) ? parsed.cards : (Array.isArray(parsed.flashcards) ? parsed.flashcards : []);
        const cleanCards = [];
        const seenFront = new Set();
        for (const c of rawCards) {
            if (!c || !c.front || !c.back) continue;
            const fr = String(c.front).trim();
            const bk = String(c.back).trim();
            if (!fr || !bk || seenFront.has(fr.toLowerCase())) continue;
            seenFront.add(fr.toLowerCase());
            cleanCards.push({ front: fr, back: bk });
        }
        if (cleanCards.length < 3) {
            throw new Error('لم يولّد الذكاء الاصطناعي بطاقات كافية وصالحة لهذه المادة.');
        }

        const finalTitle = String(parsed.title || ('بطاقات مراجعة ' + subjectName)).trim();
        const docPayload = {
            title: finalTitle,
            grade: gradeCode,
            subject: subjectName,
            cards: cleanCards,
            autoGenerated: true,
            generatedBy: roleTag,
            date: new Date().toLocaleDateString('ar-EG'),
            createdAt: Date.now()
        };
        const ref = await addDoc(collection(db, "flashcards"), docPayload);
        return { id: ref.id, title: finalTitle, count: cleanCards.length, type: 'flashcard' };
    }
}

// =========================================================================
// Method 1: Student On-Demand Auto-Expansion (Automatic when Empty + 1-Tap Add)
// =========================================================================
function setAutoSlotHtml(type, html) {
    const id = type === 'quiz' ? 'aiAutoQuizSlot' : 'aiAutoFlashcardSlot';
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
}

window.maybeAutoExpandSubject = async function(type, gradeCode, subjectName, isManualClick = false) {
    if (!gradeCode || !subjectName) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (isManualClick && typeof window.showToast === 'function') {
            window.showToast('يتطلب التوليد الذكي اتصالاً بالإنترنت.', 'warning');
        }
        return;
    }

    const jobKey = type + '|' + gradeCode + '|' + normalizeTxt(subjectName);
    if (activeAutoJobs.has(jobKey)) return;
    if (!isManualClick && attemptedAutoJobs.has(jobKey)) return;

    const isStaff = currentLoggedInUser && ['admin', 'lib', 'lib_manager', 'teacher'].includes(currentLoggedInUser.role);
    if (!isStaff && getStudentDailyCount() >= STUDENT_DAILY_AUTO_CAP) {
        if (isManualClick && typeof window.showToast === 'function') {
            window.showToast('بلغت الحد اليومي للتوليد التلقائي (10 حزم/يوم) — عد غداً للمزيد! ✨', 'warning');
        }
        return;
    }

    // حماية إضافية من التوسيع التلقائي المتكرر لنفس المادة إذا كان بها محتوى تلقائي كثير
    const existingAutoCount = (type === 'quiz' ? (appData.quizzes || []) : (appData.flashcards || []))
        .filter(item => item.grade === gradeCode && subjectsEqual(item.subject, subjectName) && item.autoGenerated).length;
    if (!isStaff && isManualClick && existingAutoCount >= 8) {
        if (typeof window.showToast === 'function') {
            window.showToast('هذه المادة تحتوي بالفعل على الكثير من الحزم الذكية الجاهزة للمراجعة! 📚', 'info');
        }
        return;
    }

    activeAutoJobs.add(jobKey);
    attemptedAutoJobs.add(jobKey);

    const label = type === 'quiz' ? 'اختبار تفاعلي جديد' : 'حزمة بطاقات مراجعة 3D جديدة';
    setAutoSlotHtml(type,
        '<div style="text-align:center; padding:26px 18px; background:linear-gradient(135deg, rgba(139,92,246,0.12), rgba(6,182,212,0.1)); border:1.5px dashed var(--purple); border-radius:20px;">' +
            '<div style="font-size:36px; margin-bottom:8px;">🤖✨</div>' +
            '<div style="font-size:16px; font-weight:900; color:var(--purple); margin-bottom:6px;">المعلم الذكي يجهّز الآن ' + label + ' لمادة (' + escapeHtml(subjectName) + ')...</div>' +
            '<div style="font-size:12.5px; font-weight:700; color:var(--text-muted);">سيُحفظ تلقائياً في سحابة المنصة ليظهر لك ولجميع زملاء صفك فوراً (ثوانٍ قليلة) ☁️</div>' +
        '</div>'
    );

    try {
        const res = await generateAndPublishItem({
            type: type,
            gradeCode: gradeCode,
            subjectName: subjectName,
            count: type === 'quiz' ? 6 : 8,
            difficulty: 'medium',
            roleTag: isStaff ? (currentLoggedInUser.role + '_auto') : 'student_on_demand'
        });
        if (!isStaff) bumpStudentDailyCount();
        if (typeof window.showToast === 'function') {
            window.showToast('✨ تم توليد وحفظ "' + res.title + '" (' + res.count + (type === 'quiz' ? ' أسئلة' : ' بطاقات') + ') في المنصة!', 'success');
        }
    } catch (err) {
        console.warn('Auto-expand error:', err);
        setAutoSlotHtml(type,
            '<div style="text-align:center; padding:22px 16px; background:var(--card-bg); border:1.5px solid var(--border-color); border-radius:18px;">' +
                '<div style="font-size:14px; font-weight:800; color:var(--text-muted); margin-bottom:10px;">تعذر التوليد التلقائي حالياً (' + escapeHtml(err.message || 'خطأ شبكة') + ').</div>' +
                '<button type="button" class="btn btn-primary btn-sm" style="width:auto; padding:10px 18px;" onclick="maybeAutoExpandSubject(\'' + type + '\', \'' + escapeHtml(gradeCode) + '\', \'' + escapeHtml(subjectName).replace(/'/g, "\\'") + '\', true)">🔄 أعد محاولة التوليد الذكي</button>' +
            '</div>'
        );
    } finally {
        activeAutoJobs.delete(jobKey);
    }
};

window.reportAutoContent = async function(type, docId) {
    if (!docId) return;
    const list = type === 'quiz' ? (appData.quizzes || []) : (appData.flashcards || []);
    const item = list.find(x => x.docId === docId);
    if (!item) return;
    const note = prompt('اكتب رقم السؤال أو وصف الخطأ بإيجاز ليتم تصحيحه أو حذفه من قبل أمين المكتبة:');
    if (note === null) return;
    try {
        await addDoc(collection(db, "reports"), {
            bookId: docId,
            bookTitle: (type === 'quiz' ? '[اختبار AI] ' : '[بطاقات AI] ') + (item.title || ''),
            grade: gradeNames[item.grade] || item.grade || '',
            subject: item.subject || '',
            reason: 'مراجعة دقة محتوى مولّد بالذكاء الاصطناعي',
            note: String(note || 'يرجى مراجعة المحتوى').trim(),
            studentName: currentLoggedInUser?.name || 'طالب',
            studentId: currentLoggedInUser?.id || '',
            date: new Date().toLocaleDateString('ar-EG'),
            createdAt: Date.now()
        });
        if (typeof window.showToast === 'function') {
            window.showToast('✅ تم إرسال الملاحظة لأمين المكتبة للمراجعة، شكراً لحرصك!', 'success');
        }
    } catch (e) {
        if (typeof window.showToast === 'function') window.showToast('تعذر إرسال البلاغ الآن.', 'error');
    }
};

// =========================================================================
// Method 2: Admin & Librarian AI Content Factory Modal
// =========================================================================
function updateFactorySummaryStats() {
    const qAll = appData.quizzes || [];
    const fAll = appData.flashcards || [];
    const aiQ = qAll.filter(x => x.autoGenerated).length;
    const aiF = fAll.filter(x => x.autoGenerated).length;
    const el = document.getElementById('afStatsBar');
    if (el) {
        el.innerHTML =
            '<span class="bk-badge-open">🧠 إجمالي الاختبارات: ' + qAll.length + ' (منها ' + aiQ + ' بالـ AI)</span>' +
            '<span class="bk-badge-approved">🗂️ إجمالي البطاقات: ' + fAll.length + ' (منها ' + aiF + ' بالـ AI)</span>';
    }
}

window.onAfGradeChange = function() {
    const gVal = document.getElementById('afGradeSelect')?.value || 's3_sci';
    const subSel = document.getElementById('afSubjectSelect');
    if (!subSel) return;
    if (gVal.startsWith('ALL_')) {
        subSel.innerHTML = '<option value="ALL_SUBJECTS">✨ جميع مواد الصفوف المختارة تلقائياً</option>';
        return;
    }
    const subjs = getMergedSubjectsForGrade(gVal);
    subSel.innerHTML = '<option value="ALL_SUBJECTS">✨ جميع مواد هذا الصف (' + subjs.length + ' مواد)</option>' +
        subjs.map(s => '<option value="' + escapeHtml(s) + '">📘 ' + escapeHtml(s) + '</option>').join('');
};

window.openAiFactoryModal = function() {
    const modal = document.getElementById('aiFactoryModal');
    if (!modal) return;
    updateFactorySummaryStats();
    window.onAfGradeChange();
    modal.style.display = 'flex';
    setTimeout(() => modal.classList.add('active'), 10);
};

window.closeAiFactoryModal = function() {
    if (afRunning && !confirm('مصنع المحتوى لا يزال يعمل في الخلفية؛ هل تريد إيقافه وإغلاق النافذة؟')) return;
    afStopRequested = true;
    const modal = document.getElementById('aiFactoryModal');
    if (!modal) return;
    modal.classList.remove('active');
    setTimeout(() => { modal.style.display = 'none'; }, 240);
};

function appendFactoryLog(msg, tone = 'info') {
    const box = document.getElementById('afLogBox');
    if (!box) return;
    const color = tone === 'ok' ? '#10b981' : (tone === 'err' ? '#ef4444' : (tone === 'warn' ? '#f59e0b' : 'var(--text-dark)'));
    const row = document.createElement('div');
    row.style.cssText = 'font-size:12px; font-weight:800; padding:6px 8px; border-bottom:1px solid var(--border-color); color:' + color + '; line-height:1.5;';
    row.innerText = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' — ' + msg;
    box.prepend(row);
}

function resolveTargetGrades(gVal) {
    if (gVal === 'ALL_PRIMARY') return ['p1','p2','p3','p4','p5','p6'];
    if (gVal === 'ALL_MIDDLE') return ['m1','m2','m3'];
    if (gVal === 'ALL_SECONDARY') return ['s1','s2','s3_sci','s3_lit'];
    if (gVal === 'ALL_GRADES') return ALL_ORDERED_GRADES.slice();
    return [gVal];
}

window.stopAiFactoryRun = function() {
    if (!afRunning) return;
    afStopRequested = true;
    appendFactoryLog('⏹️ جاري الإيقاف بعد انتهاء المهمة الحالية...', 'warn');
};

window.startAiFactoryRun = async function() {
    if (afRunning) return;
    const gVal = document.getElementById('afGradeSelect')?.value || 's3_sci';
    const subjVal = document.getElementById('afSubjectSelect')?.value || 'ALL_SUBJECTS';
    const contentType = document.getElementById('afTypeSelect')?.value || 'both';
    const itemsCount = Math.max(4, Math.min(12, Number(document.getElementById('afItemsCount')?.value || 6)));
    const packsPerSubj = Math.max(1, Math.min(3, Number(document.getElementById('afPacksPerSubj')?.value || 1)));
    const difficulty = document.getElementById('afDifficultySelect')?.value || 'medium';
    const delaySec = Math.max(3, Math.min(15, Number(document.getElementById('afDelaySelect')?.value || 5)));
    const skipCovered = Boolean(document.getElementById('afSkipCovered')?.checked);

    const targetGrades = resolveTargetGrades(gVal);
    const typesToRun = contentType === 'both' ? ['quiz', 'flashcard'] : [contentType];

    // Build task queue
    const queue = [];
    for (const gCode of targetGrades) {
        const subjs = (subjVal === 'ALL_SUBJECTS') ? getMergedSubjectsForGrade(gCode) : [subjVal];
        for (const sName of subjs) {
            for (const t of typesToRun) {
                const existingCnt = (t === 'quiz' ? (appData.quizzes || []) : (appData.flashcards || []))
                    .filter(x => x.grade === gCode && subjectsEqual(x.subject, sName)).length;
                if (skipCovered && existingCnt >= 2) continue;
                for (let p = 0; p < packsPerSubj; p++) {
                    queue.push({ gradeCode: gCode, subjectName: sName, type: t });
                }
            }
        }
    }

    if (!queue.length) {
        if (typeof window.showToast === 'function') {
            window.showToast('جميع المواد المختارة تحتوي بالفعل على محتوى كافٍ (2 فأكثر)! ألغِ خيار "تخطي المواد المكتفية" لتوليد المزيد.', 'info');
        }
        return;
    }

    afRunning = true;
    afStopRequested = false;

    const startBtn = document.getElementById('afStartBtn');
    const stopBtn = document.getElementById('afStopBtn');
    const progWrap = document.getElementById('afProgressWrap');
    const progBar = document.getElementById('afProgressBar');
    const progTxt = document.getElementById('afProgressText');
    const logBox = document.getElementById('afLogBox');

    if (startBtn) { startBtn.disabled = true; startBtn.innerText = '⏳ جاري التوسيع التلقائي...'; }
    if (stopBtn) stopBtn.style.display = 'inline-flex';
    if (progWrap) progWrap.style.display = 'block';
    if (logBox) logBox.innerHTML = '';

    let done = 0;
    let succeeded = 0;
    let failed = 0;

    appendFactoryLog('🚀 بدء التوسيع التلقائي: ' + queue.length + ' حزمة مستهدفة بفاصل ' + delaySec + ' ثوانٍ...', 'info');

    try {
        for (let i = 0; i < queue.length; i++) {
            if (afStopRequested) {
                appendFactoryLog('⏹️ تم إيقاف التشغيل يدوياً بعد إنجاز ' + succeeded + ' حزمة.', 'warn');
                break;
            }
            const task = queue[i];
            const gLabel = gradeNames[task.gradeCode] || task.gradeCode;
            const tLabel = task.type === 'quiz' ? 'اختبار' : 'بطاقات 3D';
            if (progTxt) progTxt.innerText = 'جاري توليد ' + tLabel + ': ' + gLabel + ' • ' + task.subjectName + ' (' + (i + 1) + '/' + queue.length + ')';

            try {
                const res = await generateAndPublishItem({
                    type: task.type,
                    gradeCode: task.gradeCode,
                    subjectName: task.subjectName,
                    count: itemsCount,
                    difficulty: difficulty,
                    roleTag: (currentLoggedInUser?.role || 'admin') + '_factory'
                });
                succeeded++;
                appendFactoryLog('✅ [' + gLabel + ' • ' + task.subjectName + '] تم نشر ' + tLabel + ': "' + res.title + '" (' + res.count + ')', 'ok');
            } catch (err) {
                failed++;
                appendFactoryLog('❌ [' + gLabel + ' • ' + task.subjectName + '] تعذر توليد ' + tLabel + ': ' + (err.message || 'خطأ'), 'err');
            }

            done++;
            const pct = Math.round((done / queue.length) * 100);
            if (progBar) progBar.style.width = pct + '%';
            updateFactorySummaryStats();

            if (i < queue.length - 1 && !afStopRequested) {
                await sleep(delaySec * 1000);
            }
        }
        if (progTxt) progTxt.innerText = 'اكتمل التشغيل: نجح ' + succeeded + ' • تعذر ' + failed + ' من إجمالي ' + queue.length;
        if (typeof window.showToast === 'function' && succeeded > 0) {
            window.showToast('🎉 تم توسيع المنصة بـ ' + succeeded + ' حزمة تعليمية جديدة بنجاح!', 'success');
        }
    } finally {
        afRunning = false;
        afStopRequested = false;
        if (startBtn) { startBtn.disabled = false; startBtn.innerText = '🚀 بدء التوسيع التلقائي الآن'; }
        if (stopBtn) stopBtn.style.display = 'none';
        updateFactorySummaryStats();
    }
};
