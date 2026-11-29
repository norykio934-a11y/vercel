// Nibras Al-Maarefah — AI Curriculum-Grounded Content Expansion Engine (V2)
import {
    db,
    appData,
    currentLoggedInUser,
    gradeNames,
    escapeHtml,
    collection,
    doc,
    addDoc,
    getDocs,
    updateDoc,
    deleteDoc,
    query,
    where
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

// موجّهات المنهج السوداني المعتمدة لمنع شطحات الذكاء الاصطناعي خارج المقرر
const SUDANESE_SYLLABUS_HINTS = {
    'علوم الحاسوب': 'المنهج السوداني لعلوم الحاسوب: الأنظمة العددية (الثنائي، الثماني، العشري، الست عشري) والتحويل بينها، البوابات المنطقية والجبر البولياني وجداول الصواب، الخوارزميات وخرائط التدفق (Flowcharts)، هياكل البيانات الأساسية، قواعد البيانات العلائقية (SQL والمفاتيح الأساسية والأجنبية)، شبكات الحاسوب وبروتوكولات الإنترنت، ومفاهيم البرمجة المهيكلة العامة (يُمنع طرح أسئلة خاصة بلغات غير مدرجة مثل C#/.NET).',
    'تكنولوجيا المعلومات': 'المنهج السوداني لتكنولوجيا المعلومات: مكونات الحاسوب المادية والبرمجية، أنظمة التشغيل، معالجة النصوص والجداول الإلكترونية، أساسيات الإنترنت والأمن السيبراني، والخوارزميات المبسطة.',
    'الفيزياء': 'المنهج السوداني للفيزياء: الحركة الدائرية والتوافقية البسيطة، المجالات (الجاذبية، الكهربائية، المغناطيسية)، التيار الكهربائي وقانون أوم والدوائر، الحث الكهرومغناطيسي، الموجات والضوء، الفيزياء الذرية والنووية والإلكترونيات.',
    'الكيمياء': 'المنهج السوداني للكيمياء: البنية الذرية والجدول الدوري، الروابط الكيميائية، الحساب الكيميائي والمول، الأحماض والقواعد والرقم الهيدروجيني والمعايرة، الكيمياء العضوية (الهيدروكربونات والمجموعات الوظيفية)، الكيمياء الكهربية وسرعة التفاعل والاتزان.',
    'الرياضيات': 'المنهج السوداني للرياضيات: الدوال والنهايات، التفاضل وتطبيقاته، التكامل وتطبيقاته، المصفوفات والمحددات، الإحصاء والاحتمالات، الهندسة التحليلية (الدائرة والقطوع)، والأعداد المركبة وحساب المثلثات.',
    'الرياضيات المتخصصة': 'المنهج السوداني للرياضيات المتخصصة (ثالث ثانوي علمي): مبدأ العد والتباديل والتوافيق، الاحتمالات، الأعداد المركبة، التفاضل والتكامل وتطبيقاتهما، المصفوفات، والدائرة والهندسة التحليلية.',
    'الأحياء': 'المنهج السوداني للأحياء: الخلية والانقسام الخلوي، التغذية والتنفس الخلوي والنقل في النبات والإنسان، الإخراج والتنظيم العصبي والهرموني، التكاثر، الوراثة المندلية والحمض النووي DNA، والبيئة والأمراض.',
    'اللغة العربية': 'المنهج السوداني للغة العربية: قواعد النحو (المرفوعات، المنصوبات، المجرورات، التوابع، الأساليب، المشتقات)، البلاغة (البيان، البديع، المعاني)، والأدب والنصوص العربية والسودانية.',
    'اللغة الإنجليزية': 'Sudanese Secondary/Basic English Curriculum (SPINE / SMILE): Verb tenses, conditionals, passive voice, reported speech, prepositions, relative clauses, vocabulary, synonyms/antonyms, and short reading comprehension.',
    'التربية الإسلامية': 'المنهج السوداني للتربية الإسلامية: القرآن الكريم وعلومه والتجويد، الحديث الشريف، العقيدة الإسلامية، الفقه والعبادات والمعاملات، والسيرة النبوية والأخلاق.',
    'التاريخ': 'المنهج السوداني للتاريخ: تاريخ السودان الحديث والمعاصر (الدولة المهدية، الحكم الثنائي، الحركة الوطنية والاستقلال)، وتاريخ أفريقيا والعالم العربي الحديث.',
    'الجغرافيا': 'المنهج السوداني للجغرافيا: الجغرافيا الطبيعية والمناخ والتضاريس، جغرافية السودان الاقتصادية والزراعة والثروة الحيوانية ونهر النيل، والخرائط والدراسات السكانية.'
};

const ALL_ORDERED_GRADES = ['p1','p2','p3','p4','p5','p6','m1','m2','m3','s1','s2','s3_sci','s3_lit','u1'];

const activeAutoJobs = new Set();
const attemptedAutoJobs = new Set();

let afRunning = false;
let afStopRequested = false;
let afLocalExtractedText = '';
let afLocalFileName = '';
let pdfJsLoadPromise = null;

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
    const na = normalizeTxt(a);
    const nb = normalizeTxt(b);
    return na === nb || na.includes(nb) || nb.includes(na);
}

function getSyllabusHint(subjectName) {
    for (const [k, v] of Object.entries(SUDANESE_SYLLABUS_HINTS)) {
        if (subjectsEqual(subjectName, k)) return v;
    }
    return '';
}

function getTodayStamp() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function getStudentDailyCount() {
    return Number(localStorage.getItem('nibras_ai_auto_exp_' + getTodayStamp()) || 0);
}

function bumpStudentDailyCount() {
    localStorage.setItem('nibras_ai_auto_exp_' + getTodayStamp(), String(getStudentDailyCount() + 1));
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

// =========================================================================
// On-Demand PDF.js Loader & Book Text Extractor (Cloud Files + Local PDFs)
// =========================================================================
function loadPdfJsLib() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfJsLoadPromise) return pdfJsLoadPromise;
    pdfJsLoadPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
        s.onload = () => {
            if (window.pdfjsLib) {
                window.pdfjsLib.GlobalWorkerOptions.workerSrc =
                    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
                resolve(window.pdfjsLib);
            } else {
                reject(new Error('pdfjsLib unavailable'));
            }
        };
        s.onerror = () => reject(new Error('تعذر تحميل مكتبة قراءة PDF'));
        document.head.appendChild(s);
    });
    return pdfJsLoadPromise;
}

async function extractTextFromArrayBuffer(arrayBuffer, mimeOrName = '') {
    const lower = String(mimeOrName || '').toLowerCase();
    if (lower.includes('text') || lower.endsWith('.txt') || lower.endsWith('.md')) {
        const txt = new TextDecoder('utf-8').decode(arrayBuffer);
        return txt.replace(/\s+/g, ' ').trim().slice(0, 14000);
    }
    const pdfjs = await loadPdfJsLib();
    const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
    const totalPages = pdf.numPages || 1;
    // نأخذ عينة ذكية تصل إلى 18 صفحة موزعة على الكتاب إذا كان طويلاً
    const maxPagesToRead = Math.min(totalPages, 18);
    const step = totalPages > maxPagesToRead ? (totalPages / maxPagesToRead) : 1;
    let combined = '';
    for (let i = 0; i < maxPagesToRead; i++) {
        const pageNum = Math.min(totalPages, Math.max(1, Math.floor(i * step) + 1));
        try {
            const page = await pdf.getPage(pageNum);
            const content = await page.getTextContent();
            const pageStr = content.items.map(it => it.str || '').join(' ').replace(/\s+/g, ' ').trim();
            if (pageStr) combined += '\n[صفحة ' + pageNum + '] ' + pageStr;
            if (combined.length >= 13500) break;
        } catch (_) {}
    }
    return combined.trim().slice(0, 14000);
}

async function getBookTextFromCloud(book) {
    if (!book) return '';
    if (book.extractedText && String(book.extractedText).trim().length >= 120) {
        return String(book.extractedText).trim();
    }
    if (book.storageType !== 'cloud_file') return '';

    try {
        const snap = await getDocs(query(collection(db, "book_chunks"), where("bookId", "==", book.docId)));
        if (snap.empty) return '';
        const chunks = snap.docs.map(d => d.data()).sort((a, b) => a.index - b.index);
        const fullDataUrl = chunks.map(c => c.data).join('');
        const mime = book.mimeType || '';
        const fname = book.fileName || book.title || '';
        if (!mime.includes('pdf') && !mime.includes('text') && !/\.pdf$|\.txt$/i.test(fname)) {
            return '';
        }
        const blob = await (await fetch(fullDataUrl)).blob();
        const buf = await blob.arrayBuffer();
        const text = await extractTextFromArrayBuffer(buf, mime || fname);
        if (text && text.length >= 120) {
            // حفظ النص المستخرج في مستند الكتاب بـ Firestore حتى لا نعيد قراءة الـ PDF في كل مرة
            book.extractedText = text.slice(0, 12000);
            updateDoc(doc(db, "books", book.docId), { extractedText: book.extractedText }).catch(() => {});
            return book.extractedText;
        }
    } catch (e) {
        console.warn('getBookTextFromCloud error:', e);
    }
    return '';
}

function getBooksForGradeAndSubject(gradeCode, subjectName) {
    return (appData.books || []).filter(b => {
        const mG = (b.grade === gradeCode) || (b.grade === 's3' && (gradeCode === 's3_sci' || gradeCode === 's3_lit'));
        return mG && subjectsEqual(b.subject || '', subjectName);
    });
}

async function buildCurriculumContext(gradeCode, subjectName, options = {}) {
    const parts = [];
    let sourceLabel = '';

    // 1) نص مقرر مرفق يدوياً أو من ملف PDF محلي اختاره المدير/أمين المكتبة
    if (options.customText && options.customText.trim().length >= 30) {
        parts.push('محتوى المقرر المعتمد المرفق من الإدارة:\n' + options.customText.trim().slice(0, 7500));
        sourceLabel = options.customSourceName || 'المقرر المرفق';
    }

    // 2) قراءة كتاب محدد أو أول كتاب سحابي مرفوع لنفس الصف والمادة في المنصة
    const matchingBooks = getBooksForGradeAndSubject(gradeCode, subjectName);
    let targetBook = null;
    if (options.bookDocId) {
        targetBook = matchingBooks.find(b => b.docId === options.bookDocId) || (appData.books || []).find(b => b.docId === options.bookDocId);
    } else if (!parts.length && matchingBooks.length > 0) {
        targetBook = matchingBooks.find(b => b.extractedText && b.extractedText.length >= 120)
            || matchingBooks.find(b => b.storageType === 'cloud_file')
            || matchingBooks[0];
    }

    if (targetBook && !parts.length) {
        const extracted = await getBookTextFromCloud(targetBook);
        if (extracted && extracted.length >= 120) {
            // نأخذ مقطعاً عشوائياً من النص حتى تتنوع الوحدات في كل توليد جديد
            const chunkLen = 5500;
            const maxOffset = Math.max(0, extracted.length - chunkLen);
            const offset = maxOffset > 0 ? Math.floor(Math.random() * maxOffset) : 0;
            const excerpt = extracted.slice(offset, offset + chunkLen);
            parts.push('مقتطف فعلي من المقرر المرفوع في المنصة ("' + (targetBook.title || subjectName) + '"):\n' + excerpt);
            sourceLabel = targetBook.title || 'الكتاب المرفوع';
        }
    }

    // 3) إضافة عناوين كل المقررات والمذكرات المرفوعة في المنصة لهذه المادة
    if (matchingBooks.length > 0) {
        const titles = matchingBooks.map(b => b.title).filter(Boolean).slice(0, 12);
        if (titles.length) {
            parts.push('عناوين الكتب والمذكرات المرفوعة حالياً في المنصة لهذه المادة: ' + titles.join(' | '));
        }
    }

    // 4) إضافة خريطة المنهج السوداني الرسمي للمادة
    const syllabusHint = getSyllabusHint(subjectName);
    if (syllabusHint) {
        parts.push('موضوعات المنهج السوداني المعتمدة لهذه المادة: ' + syllabusHint);
    }

    return {
        contextText: parts.join('\n\n'),
        hasExtractedBookText: Boolean(sourceLabel),
        sourceLabel
    };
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
    const qText = String(qItem.text || qItem.q || qItem.question || '').trim();
    const opts = qItem.options.slice(0, 4).map(o => String(o || '').trim());
    const cIdx = Math.max(0, Math.min(opts.length - 1, Number(qItem.correctIndex) || 0));
    const pairs = opts.map((t, i) => ({ t, ok: i === cIdx }));
    for (let i = pairs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = pairs[i]; pairs[i] = pairs[j]; pairs[j] = tmp;
    }
    return {
        text: qText,
        q: qText,
        options: pairs.map(p => p.t),
        correctIndex: Math.max(0, pairs.findIndex(p => p.ok))
    };
}

// =========================================================================
// Core Generator: Quiz or Flashcard Deck -> Permanent Save in Firestore
// =========================================================================
async function generateAndPublishItem({ type, gradeCode, subjectName, count = 6, difficulty = 'medium', roleTag = 'ai_auto', bookDocId = '', customText = '', customSourceName = '' }) {
    const gradeName = gradeNames[gradeCode] || gradeCode;
    const isEng = isEnglishSubj(subjectName);
    const seed = Math.random().toString(36).slice(2, 8) + '-' + Date.now();
    const diffAr = difficulty === 'easy' ? 'سهل وتأسيسي' : (difficulty === 'hard' ? 'صعب وبمستوى الشهادة والتميز' : 'متوسط ومتوازن');

    const ctx = await buildCurriculumContext(gradeCode, subjectName, { bookDocId, customText, customSourceName });

    if (type === 'quiz') {
        const existingTitles = (appData.quizzes || [])
            .filter(q => q.grade === gradeCode && subjectsEqual(q.subject, subjectName))
            .map(q => q.title)
            .filter(Boolean)
            .slice(0, 15);

        const sysPrompt = isEng
            ? 'You are a strict Sudanese curriculum English exam designer. Return ONLY a valid JSON object with ZERO markdown or extra text. Every question MUST have a clear non-empty "text" field and 4 options, 100% in English Language strictly aligned with the provided curriculum excerpt/syllabus.'
            : 'أنت خبير مناهج سودانية ومصمم اختبارات تفاعلية لمنصة نبراس المعرفة. أعد كائن JSON صالح ومكتمل فقط بدون أي نص خارجه أو علامات ماركداون. يجب أن يكون كل سؤال مبنياً بدقة على المقرر المرفوع والمنهج السوداني المحدد فقط، وأن يحتوي على حقل "text" غير فارغ وواضح و4 خيارات دقيقة.';

        const userPrompt = isEng
            ? `Create a brand-new English Language interactive quiz for grade "${gradeName}" (difficulty: ${difficulty}) with ${count} unique multiple-choice questions. Seed: ${seed}.\n` +
              (ctx.contextText ? `\nCURRICULUM SOURCE (base your questions STRICTLY on this):\n${ctx.contextText}\n\n` : '') +
              (existingTitles.length ? `Existing quiz titles (pick a DIFFERENT unit/lesson): ${existingTitles.join(' | ')}\n` : '') +
              `Return ONLY JSON: {"title":"Short descriptive English quiz title","questions":[{"text":"Full clear question sentence in English","options":["Option A","Option B","Option C","Option D"],"correctIndex":0}]}`
            : `أنشئ اختباراً تفاعلياً جديداً لطلاب "${gradeName}" في مادة "${subjectName}" حصراً (${count} أسئلة اختيار من متعدد)، بمستوى صعوبة: ${diffAr}. رمز التنويع: ${seed}.\n` +
              (ctx.contextText ? `\n=== المرجع الدراسي المعتمد (التزم به التزاماً تاماً ولا تخرج عنه) ===\n${ctx.contextText}\n=== نهاية المرجع ===\n\n` : '') +
              (existingTitles.length ? `عناوين الاختبارات الموجودة بالفعل (اختر درساً أو باباً مختلفاً): ${existingTitles.join(' | ')}\n` : '') +
              `شروط إلزامية:\n1- كل سؤال يجب أن يرتبط ارتباطاً مباشراً بالمقرر المرفوع والمنهج السوداني فقط.\n2- يجب كتابة نص السؤال كاملاً داخل حقل "text" (ممنوع ترك السؤال فارغاً).\n3- أعد كائن JSON فقط بهذا الهيكل الدقيق:\n{"title":"عنوان جذاب يوضح الباب أو الدرس من المقرر","questions":[{"text":"نص السؤال كاملاً وواضحاً","options":["خيار 1","خيار 2","خيار 3","خيار 4"],"correctIndex":0}]}`;

        const raw = await callNibrasAiEndpoint(userPrompt, sysPrompt);
        const parsed = extractJsonObject(raw);
        const rawQs = Array.isArray(parsed.questions) ? parsed.questions : (Array.isArray(parsed.quiz) ? parsed.quiz : []);
        const cleanQs = [];
        const seenQ = new Set();
        for (const item of rawQs) {
            const qStr = String((item && (item.text || item.q || item.question)) || '').trim();
            if (!qStr || !Array.isArray(item.options) || item.options.length < 4) continue;
            if (isEng && !/[A-Za-z]{3,}/.test(qStr)) continue;
            const key = qStr.toLowerCase();
            if (seenQ.has(key)) continue;
            seenQ.add(key);
            cleanQs.push(shuffleChoices(item));
        }
        if (cleanQs.length < 3) {
            throw new Error('لم يولّد الذكاء الاصطناعي أسئلة كافية وصالحة لهذه المادة.');
        }

        const finalTitle = String(parsed.title || ('تحدي ' + subjectName + ' — ' + (ctx.sourceLabel || 'المنهج السوداني'))).trim();
        const docPayload = {
            title: finalTitle,
            grade: gradeCode,
            subject: subjectName,
            timeLimit: Math.max(5, Math.ceil(cleanQs.length * 1.2)),
            pointsPerQuestion: 10,
            questions: cleanQs,
            autoGenerated: true,
            curriculumSource: ctx.sourceLabel || 'المنهج السوداني',
            generatedBy: roleTag,
            difficulty: difficulty,
            date: new Date().toLocaleDateString('ar-EG'),
            createdAt: Date.now()
        };
        const ref = await addDoc(collection(db, "quizzes"), docPayload);
        return { id: ref.id, title: finalTitle, count: cleanQs.length, type: 'quiz', fromBook: ctx.hasExtractedBookText, sourceLabel: ctx.sourceLabel };
    } else {
        const existingTitles = (appData.flashcards || [])
            .filter(f => f.grade === gradeCode && subjectsEqual(f.subject, subjectName))
            .map(f => f.title)
            .filter(Boolean)
            .slice(0, 15);

        const sysPrompt = isEng
            ? 'You are a Sudanese curriculum English study-card designer. Return ONLY a valid JSON object with ZERO markdown or extra text. Base every flashcard strictly on the provided curriculum.'
            : 'أنت خبير مناهج سودانية ومصمم بطاقات مراجعة سريعة (Flashcards) لمنصة نبراس المعرفة. أعد كائن JSON صالح ومكتمل فقط بدون أي نص خارجه أو علامات ماركداون، مع الالتزام الصارم بالمقرر المرفوع والمنهج السوداني فقط.';

        const userPrompt = isEng
            ? `Create a brand-new English Language flashcard study deck for grade "${gradeName}" with ${count} concise flashcards. Seed: ${seed}.\n` +
              (ctx.contextText ? `\nCURRICULUM SOURCE:\n${ctx.contextText}\n\n` : '') +
              (existingTitles.length ? `Existing deck titles (choose a DIFFERENT unit): ${existingTitles.join(' | ')}\n` : '') +
              `Return ONLY JSON: {"title":"Short deck title","cards":[{"front":"Term or question","back":"Concise answer + short example"}]}`
            : `أنشئ حزمة بطاقات مراجعة سريعة (Flashcards) جديدة لطلاب "${gradeName}" في مادة "${subjectName}" حصراً تحتوي على ${count} بطاقات مركزة مبنية مباشرة على المقرر المعتمد. رمز التنويع: ${seed}.\n` +
              (ctx.contextText ? `\n=== المرجع الدراسي المعتمد ===\n${ctx.contextText}\n=== نهاية المرجع ===\n\n` : '') +
              (existingTitles.length ? `عناوين الحزم الموجودة بالفعل (اختر موضوعاً مختلفاً): ${existingTitles.join(' | ')}\n` : '') +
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
            curriculumSource: ctx.sourceLabel || 'المنهج السوداني',
            generatedBy: roleTag,
            date: new Date().toLocaleDateString('ar-EG'),
            createdAt: Date.now()
        };
        const ref = await addDoc(collection(db, "flashcards"), docPayload);
        return { id: ref.id, title: finalTitle, count: cleanCards.length, type: 'flashcard', fromBook: ctx.hasExtractedBookText, sourceLabel: ctx.sourceLabel };
    }
}

// =========================================================================
// Method 1: Student On-Demand Auto-Expansion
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
            '<div style="font-size:36px; margin-bottom:8px;">🤖📚</div>' +
            '<div style="font-size:16px; font-weight:900; color:var(--purple); margin-bottom:6px;">المعلم الذكي يقرأ المقرر ويجهّز ' + label + ' لمادة (' + escapeHtml(subjectName) + ')...</div>' +
            '<div style="font-size:12.5px; font-weight:700; color:var(--text-muted);">سيُحفظ تلقائياً في سحابة المنصة ليظهر لك ولجميع زملاء صفك فوراً ☁️</div>' +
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
// Method 2: Admin & Librarian AI Content Factory (Curriculum-Grounded)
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

window.onAfSubjectChange = function() {
    const gVal = document.getElementById('afGradeSelect')?.value || 's3_sci';
    const subjVal = document.getElementById('afSubjectSelect')?.value || 'ALL_SUBJECTS';
    const bookSel = document.getElementById('afBookSelect');
    if (!bookSel) return;

    if (gVal.startsWith('ALL_') || subjVal === 'ALL_SUBJECTS') {
        bookSel.innerHTML = '<option value="">📚 قراءة تلقائية من مقررات كل مادة مرفوعة + المنهج السوداني</option>';
        return;
    }

    const books = getBooksForGradeAndSubject(gVal, subjVal);
    if (!books.length) {
        bookSel.innerHTML = '<option value="">📘 لا يوجد كتاب مرفوع بعد (سيعتمد المنهج السوداني أو ملف/نص ترفقه بالأسفل)</option>';
        return;
    }

    bookSel.innerHTML = '<option value="">📚 قراءة تلقائية من المقررات المرفوعة لهذه المادة (' + books.length + ')</option>' +
        books.map(b => {
            const tag = b.extractedText ? '✅ مقروء وجاهز' : (b.storageType === 'cloud_file' ? '☁️ ملف سحابي يُقرأ تلقائياً' : '🔗 رابط خارجي');
            return '<option value="' + escapeHtml(b.docId) + '">' + escapeHtml(b.title) + ' (' + tag + ')</option>';
        }).join('');
};

window.onAfGradeChange = function() {
    const gVal = document.getElementById('afGradeSelect')?.value || 's3_sci';
    const subSel = document.getElementById('afSubjectSelect');
    if (!subSel) return;
    if (gVal.startsWith('ALL_')) {
        subSel.innerHTML = '<option value="ALL_SUBJECTS">✨ جميع مواد الصفوف المختارة تلقائياً</option>';
        window.onAfSubjectChange();
        return;
    }
    const subjs = getMergedSubjectsForGrade(gVal);
    subSel.innerHTML = '<option value="ALL_SUBJECTS">✨ جميع مواد هذا الصف (' + subjs.length + ' مواد)</option>' +
        subjs.map(s => '<option value="' + escapeHtml(s) + '">📘 ' + escapeHtml(s) + '</option>').join('');
    window.onAfSubjectChange();
};

window.handleAfLocalFilePicked = async function(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    const infoEl = document.getElementById('afLocalPdfInfo');
    if (!file) return;
    if (infoEl) {
        infoEl.style.display = 'block';
        infoEl.style.color = 'var(--purple)';
        infoEl.innerText = '⏳ جاري قراءة واستخراج النص من الملف (' + file.name + ')...';
    }
    try {
        const buf = await file.arrayBuffer();
        const text = await extractTextFromArrayBuffer(buf, file.type || file.name);
        if (!text || text.length < 80) {
            afLocalExtractedText = '';
            afLocalFileName = '';
            if (infoEl) {
                infoEl.style.color = 'var(--danger)';
                infoEl.innerText = '⚠️ هذا الـ PDF عبارة عن صور ممسوحة ضوئياً (بدون نص قابل للنسخ). انسخ عناوين الدروس أو الملخص في المربع بالأسفل ليولّد منه بالضبط!';
            }
            return;
        }
        afLocalExtractedText = text;
        afLocalFileName = file.name;
        if (infoEl) {
            infoEl.style.color = 'var(--success)';
            infoEl.innerText = '✅ تم استخراج ' + text.length + ' حرفاً من "' + file.name + '"! سيتم التوليد 100% من هذا المقرر.';
        }

        // إذا كان المدير قد اختار كتاباً (حتى لو كان رابط Drive)، نحفظ النص المستخرج فيه سحابياً ليستفيد منه الطلاب أيضاً!
        const selectedBookId = document.getElementById('afBookSelect')?.value || '';
        if (selectedBookId) {
            updateDoc(doc(db, "books", selectedBookId), { extractedText: text.slice(0, 12000) }).catch(() => {});
            const bObj = (appData.books || []).find(b => b.docId === selectedBookId);
            if (bObj) bObj.extractedText = text.slice(0, 12000);
            window.onAfSubjectChange();
        }
    } catch (e) {
        afLocalExtractedText = '';
        afLocalFileName = '';
        if (infoEl) {
            infoEl.style.color = 'var(--danger)';
            infoEl.innerText = '❌ تعذر قراءة الملف: ' + (e.message || 'تأكد أنه PDF أو TXT سليم.');
        }
    }
};

window.clearAfLocalFile = function() {
    afLocalExtractedText = '';
    afLocalFileName = '';
    const inp = document.getElementById('afLocalPdfInput');
    if (inp) inp.value = '';
    const infoEl = document.getElementById('afLocalPdfInfo');
    if (infoEl) { infoEl.style.display = 'none'; infoEl.innerText = ''; }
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

window.cleanupAiGeneratedForSelection = async function() {
    if (afRunning) return;
    const gVal = document.getElementById('afGradeSelect')?.value || 's3_sci';
    const subjVal = document.getElementById('afSubjectSelect')?.value || 'ALL_SUBJECTS';
    const grades = resolveTargetGrades(gVal);

    const targetQuizzes = (appData.quizzes || []).filter(q =>
        q.autoGenerated && grades.includes(q.grade) && (subjVal === 'ALL_SUBJECTS' || subjectsEqual(q.subject, subjVal))
    );
    const targetCards = (appData.flashcards || []).filter(f =>
        f.autoGenerated && grades.includes(f.grade) && (subjVal === 'ALL_SUBJECTS' || subjectsEqual(f.subject, subjVal))
    );
    const total = targetQuizzes.length + targetCards.length;
    if (!total) {
        if (typeof window.showToast === 'function') window.showToast('لا يوجد محتوى مولّد بالـ AI ضمن هذا النطاق لحذفه.', 'info');
        return;
    }
    if (!confirm('سيتم حذف (' + targetQuizzes.length + ' اختبار AI و ' + targetCards.length + ' حزمة بطاقات AI) ضمن النطاق المختار فقط (المحتوى المضاف يدوياً لن يُمس). هل أنت متأكد؟')) return;

    let deleted = 0;
    for (const q of targetQuizzes) {
        try { await deleteDoc(doc(db, "quizzes", q.docId)); deleted++; } catch (_) {}
    }
    for (const f of targetCards) {
        try { await deleteDoc(doc(db, "flashcards", f.docId)); deleted++; } catch (_) {}
    }
    appendFactoryLog('🗑️ تم حذف ' + deleted + ' عنصر مولّد آلياً بنجاح (يمكنك الآن إعادة التوليد من المقرر).', 'warn');
    if (typeof window.showToast === 'function') window.showToast('🗑️ تم تنظيف ' + deleted + ' عنصر AI بنجاح!', 'success');
    updateFactorySummaryStats();
};

window.stopAiFactoryRun = function() {
    if (!afRunning) return;
    afStopRequested = true;
    appendFactoryLog('⏹️ جاري الإيقاف بعد انتهاء المهمة الحالية...', 'warn');
};

window.startAiFactoryRun = async function() {
    if (afRunning) return;
    const gVal = document.getElementById('afGradeSelect')?.value || 's3_sci';
    const subjVal = document.getElementById('afSubjectSelect')?.value || 'ALL_SUBJECTS';
    const selectedBookId = document.getElementById('afBookSelect')?.value || '';
    const manualSyllabusText = (document.getElementById('afSyllabusInput')?.value || '').trim();
    const contentType = document.getElementById('afTypeSelect')?.value || 'both';
    const itemsCount = Math.max(4, Math.min(12, Number(document.getElementById('afItemsCount')?.value || 6)));
    const packsPerSubj = Math.max(1, Math.min(3, Number(document.getElementById('afPacksPerSubj')?.value || 1)));
    const difficulty = document.getElementById('afDifficultySelect')?.value || 'medium';
    const delaySec = Math.max(3, Math.min(15, Number(document.getElementById('afDelaySelect')?.value || 5)));
    const skipCovered = Boolean(document.getElementById('afSkipCovered')?.checked);

    const targetGrades = resolveTargetGrades(gVal);
    const typesToRun = contentType === 'both' ? ['quiz', 'flashcard'] : [contentType];

    const combinedCustomText = [manualSyllabusText, afLocalExtractedText].filter(Boolean).join('\n\n');
    const customSourceName = afLocalFileName || (manualSyllabusText ? 'ملخص المقرر المدخل' : '');

    const queue = [];
    for (const gCode of targetGrades) {
        const subjs = (subjVal === 'ALL_SUBJECTS') ? getMergedSubjectsForGrade(gCode) : [subjVal];
        for (const sName of subjs) {
            for (const t of typesToRun) {
                const existingCnt = (t === 'quiz' ? (appData.quizzes || []) : (appData.flashcards || []))
                    .filter(x => x.grade === gCode && subjectsEqual(x.subject, sName)).length;
                if (skipCovered && existingCnt >= 2 && !combinedCustomText && !selectedBookId) continue;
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

    if (startBtn) { startBtn.disabled = true; startBtn.innerText = '⏳ جاري التوليد من المقرر...'; }
    if (stopBtn) stopBtn.style.display = 'inline-flex';
    if (progWrap) progWrap.style.display = 'block';
    if (logBox) logBox.innerHTML = '';

    let done = 0;
    let succeeded = 0;
    let failed = 0;

    appendFactoryLog('🚀 بدء التوليد المنهجي: ' + queue.length + ' حزمة مستهدفة بفاصل ' + delaySec + ' ثوانٍ...', 'info');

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
                    roleTag: (currentLoggedInUser?.role || 'admin') + '_factory',
                    bookDocId: (subjVal !== 'ALL_SUBJECTS') ? selectedBookId : '',
                    customText: (subjVal !== 'ALL_SUBJECTS') ? combinedCustomText : '',
                    customSourceName: customSourceName
                });
                succeeded++;
                const srcTag = res.fromBook ? (' [📖 من: ' + res.sourceLabel + ']') : ' [🇸🇩 المنهج السوداني]';
                appendFactoryLog('✅ [' + gLabel + ' • ' + task.subjectName + '] ' + tLabel + ': "' + res.title + '" (' + res.count + ')' + srcTag, 'ok');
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
            window.showToast('🎉 تم توسيع المنصة بـ ' + succeeded + ' حزمة تعليمية مرتبطة بالمقرر بنجاح!', 'success');
        }
    } finally {
        afRunning = false;
        afStopRequested = false;
        if (startBtn) { startBtn.disabled = false; startBtn.innerText = '🚀 بدء التوسيع التلقائي الآن'; }
        if (stopBtn) stopBtn.style.display = 'none';
        updateFactorySummaryStats();
    }
};
