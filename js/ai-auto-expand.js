// Nibras Al-Maarefah — AI Curriculum-Grounded Content Expansion Engine (V3 — Zero-Duplicate Guard)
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

const SUDANESE_SYLLABUS_TOPICS = {
    'علوم الحاسوب': [
        'الأنظمة العددية (الثنائي والثماني والعشري والست عشري) والتحويلات والعمليات الثنائية',
        'البوابات المنطقية الأساسية والمركبة والجبر البولياني وجداول الصواب',
        'الخوارزميات وخرائط التدفق (Flowcharts) وهياكل التحكم (التتابع والاختيار والتكرار)',
        'قواعد البيانات العلائقية والجداول والمفاتيح الأساسية والأجنبية ولغة SQL',
        'شبكات الحاسوب وطوبولوجيا الشبكات وبروتوكولات الإنترنت وأمن المعلومات',
        'هياكل البيانات (المصفوفات والمكدس والطابور) ومفاهيم البرمجة المهيكلة العامة (يُمنع C#/.NET)'
    ],
    'تكنولوجيا المعلومات': [
        'مكونات الحاسوب المادية والبرمجية ووحدات الإدخال والإخراج والذاكرة',
        'أنظمة التشغيل وإدارة الملفات والشبكات المحلية',
        'معالجة النصوص والجداول الإلكترونية وقواعد البيانات المبسطة',
        'أساسيات الإنترنت والأمن السيبراني والخوارزميات المبسطة'
    ],
    'الفيزياء': [
        'الحركة الدائرية المنتظمة وقوانين الجذب العام والمجال الجاذبي',
        'الحركة التوافقية البسيطة والبندول والموجات الميكانيكية والصوت',
        'الضوء والانعكاس والانكسار والعدسات والمرايا والتداخل والحيود',
        'الكهرباء الساكنة وقانون كولوم والمجال والجهد الكهربائي والمكثفات',
        'التيار الكهربائي وقانون أوم وتوصيل المقاومات وقوانين كيرشوف والقدرة',
        'المغناطيسية والحث الكهرومغناطيسي والمحولات والفيزياء الذرية والنووية'
    ],
    'الكيمياء': [
        'البنية الذرية والجدول الدوري والتدرج في خواص العناصر والروابط الكيميائية',
        'الحساب الكيميائي والمول والصيغ الكيميائية والمحاليل والتركيز',
        'الأحماض والقواعد والرقم الهيدروجيني pH والمعايرة والأملاح',
        'الكيمياء العضوية: الألكانات والألكينات والألكاينات والمجموعات الوظيفية',
        'الكيمياء الكهربية والأكسدة والاختزال والخلايا الجلفانية والتحليل الكهربي',
        'سرعة التفاعل الكيميائي والاتزان الكيميائي والعوامل المؤثرة عليه'
    ],
    'الرياضيات': [
        'الدوال الحقيقية والنهايات والاتصال',
        'التفاضل وقواعد الاشتقاق وتطبيقات القيم العظمى والصغرى',
        'التكامل غير المحدود والمحدود وحساب المساحات',
        'المصفوفات والمحددات وحل أنظمة المعادلات الخطية',
        'الإحصاء ومقاييس النزعة المركزية والتشتت والاحتمالات',
        'الهندسة التحليلية (معادلة الدائرة والخط المستقيم) والأعداد المركبة وحساب المثلثات'
    ],
    'الرياضيات المتخصصة': [
        'مبدأ العد والتباديل والتوافيق ونظرية ذات الحدين',
        'الاحتمالات الشرطية والأحداث المستقلة والمتنافية',
        'الأعداد المركبة وصورها الجبرية والقطبية ونظرية ديموافر',
        'التفاضل وتطبيقاته الهندسية والفيزيائية والنهايات العظمى والصغرى',
        'التكامل وتطبيقاته في إيجاد المساحات والحجوم الدورانية',
        'المصفوفات والمحددات ومعادلة الدائرة والقطوع المخروطية'
    ],
    'الأحياء': [
        'الخلية الحية وعضياتها والانقسام الميتوزي والميوزي',
        'التغذية والبناء الضوئي والتنفس الخلوي والهضم',
        'النقل في النبات والحيوان والجهاز الدوري والدم',
        'الإخراج والتنظيم العصبي والهرموني وأعضاء الحس',
        'التكاثر في النباتات الزهرية والإنسان',
        'الوراثة المندلية والكروموسومات والحمض النووي DNA والبيئة'
    ],
    'اللغة العربية': [
        'قواعد النحو: المرفوعات (المبتدأ والخبر والفاعل ونائب الفاعل وكان وأخواتها)',
        'قواعد النحو: المنصوبات (المفاعيل والحال والتمييز وإن وأخواتها والمستثنى)',
        'قواعد النحو: المجرورات والتوابع (النعت والعطف والتوكيد والبدل) والممنوع من الصرف',
        'الصرف والمشتقات (اسم الفاعل واسم المفعول وصيغ المبالغة واسم التفضيل والمصادر)',
        'البلاغة: علم البيان (التشبيه والاستعارة والكناية والمجاز) وعلم البديع والمعاني',
        'الأدب العربي والسوداني والنصوص والأساليب النحوية (النداء والشرط والمدح والذم)'
    ],
    'اللغة الإنجليزية': [
        'Verb Tenses (Present, Past, Future, Perfect, and Continuous tenses)',
        'Conditionals (Zero, 1st, 2nd, 3rd), Passive Voice, and Reported Speech',
        'Prepositions, Phrasal Verbs, Conjunctions, and Relative Clauses',
        'Vocabulary, Synonyms, Antonyms, Prefixes, Suffixes, and Word Formation',
        'Comparatives, Superlatives, Modals, Quantifiers, and Subject-Verb Agreement',
        'Sentence Correction, Idioms, and Short Reading Comprehension'
    ],
    'التربية الإسلامية': [
        'علوم القرآن والتجويد وتفسير السور المقررة',
        'الحديث الشريف ومصطلح الحديث وشرح الأحاديث المقررة',
        'العقيدة الإسلامية وأركان الإيمان والتوحيد',
        'الفقه الإسلامي: العبادات والمعاملات وأحكام الأسرة',
        'السيرة النبوية والغزوات والأخلاق الإسلامية'
    ],
    'التاريخ': [
        'تاريخ السودان: الدولة المهدية ومقاومة الاستعمار',
        'الحكم الثنائي والحركة الوطنية السودانية حتى الاستقلال',
        'تاريخ أفريقيا الحديث وحركات التحرر',
        'تاريخ العالم العربي والإسلامي الحديث والمعاصر'
    ],
    'الجغرافيا': [
        'الجغرافيا الطبيعية: التضاريس والمناخ والأقاليم المناخية',
        'جغرافية السودان: حوض النيل والموارد المائية والزراعة',
        'الثروة الحيوانية والمعادن والصناعة والنقل في السودان',
        'الجغرافيا البشرية والسكان وقراءة الخرائط والمساحة'
    ]
};

const QUIZ_FOCUS_ANGLES = [
    'ركّز على التعاريف الدقيقة والمفاهيم الأساسية والمصطلحات العلمية للمنهج.',
    'ركّز على التطبيقات العملية والمسائل الحسابية القصيرة وحل المشكلات والاستنتاج.',
    'ركّز على المقارنات بين المفاهيم، وأسئلة التعليل ("لماذا؟" / "ماذا يحدث لو؟")، وتصويب الأخطاء الشائعة.',
    'ركّز على أسئلة الفهم العميق والربط بين الدروس وأسئلة التميز الامتحانية غير المباشرة.'
];

const QUIZ_FOCUS_ANGLES_EN = [
    'Focus on grammar structures, verb forms, and sentence accuracy.',
    'Focus on vocabulary in context, synonyms, antonyms, and word formation.',
    'Focus on prepositions, phrasal verbs, connectors, and error identification.',
    'Focus on conditionals, passive voice, reported speech, and tricky exam distinctions.'
];

const ALL_ORDERED_GRADES = ['p1','p2','p3','p4','p5','p6','m1','m2','m3','s1','s2','s3_sci','s3_lit','u1'];

const activeAutoJobs = new Set();
const attemptedAutoJobs = new Set();

// ذاكرة فورية لكل ما تم توليده في الجلسة الحالية حتى قبل تحديث onSnapshot
const sessionGeneratedQuestions = new Map(); // key: grade|normSubj -> Set<rawText>
const sessionGeneratedCards = new Map();     // key: grade|normSubj -> Set<rawFront>
const sessionGeneratedTitles = new Map();    // key: grade|normSubj|type -> Set<title>
const subjectRunCounter = new Map();         // key: grade|normSubj|type -> number

let afRunning = false;
let afStopRequested = false;
let afLocalExtractedText = '';
let afLocalFileName = '';
let pdfJsLoadPromise = null;

function normalizeTxt(s) {
    return String(s || '').trim().toLowerCase()
        .replace(/[\u064B-\u065F\u0670]/g, '')
        .replace(/[إأآا]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/[^\u0600-\u06FFa-z0-9\s]/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

const AR_STOP_WORDS = new Set(['ما', 'هو', 'هي', 'في', 'من', 'الى', 'على', 'عن', 'التي', 'الذي', 'ان', 'او', 'و', 'لا', 'لم', 'لن', 'كل', 'اي', 'التالي', 'الاتي', 'الاتية', 'التالية', 'يعد', 'يعتبر', 'تعتبر', 'تعرف', 'يعرف', 'بين', 'عند', 'هذا', 'هذه', 'the', 'is', 'are', 'of', 'in', 'to', 'a', 'an', 'for', 'which', 'what', 'correct', 'choose', 'following']);

function getSignatureTokens(text) {
    return new Set(
        normalizeTxt(text)
            .split(' ')
            .filter(w => w.length >= 2 && !AR_STOP_WORDS.has(w))
    );
}

function isTooSimilar(textA, textB) {
    const na = normalizeTxt(textA);
    const nb = normalizeTxt(textB);
    if (!na || !nb) return false;
    if (na === nb) return true;
    if (na.length >= 18 && nb.length >= 18 && (na.includes(nb) || nb.includes(na))) return true;
    const tokA = getSignatureTokens(na);
    const tokB = getSignatureTokens(nb);
    if (tokA.size === 0 || tokB.size === 0) return false;
    let inter = 0;
    for (const w of tokA) {
        if (tokB.has(w)) inter++;
    }
    const union = tokA.size + tokB.size - inter;
    const jaccard = union > 0 ? (inter / union) : 0;
    const overlapMin = inter / Math.min(tokA.size, tokB.size);
    return jaccard >= 0.50 || (inter >= 4 && overlapMin >= 0.72);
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

function getSyllabusTopicsList(subjectName) {
    for (const [k, v] of Object.entries(SUDANESE_SYLLABUS_TOPICS)) {
        if (subjectsEqual(subjectName, k)) return v;
    }
    return [];
}

function getBucketKey(gradeCode, subjectName, suffix = '') {
    return gradeCode + '|' + normalizeTxt(subjectName) + (suffix ? ('|' + suffix) : '');
}

function collectAllExistingQuestions(gradeCode, subjectName) {
    const list = [];
    const seen = new Set();
    const push = (txt) => {
        const clean = String(txt || '').trim();
        if (!clean) return;
        const n = normalizeTxt(clean);
        if (!n || seen.has(n)) return;
        seen.add(n);
        list.push(clean);
    };
    (appData.quizzes || []).forEach(qz => {
        const mG = (qz.grade === gradeCode) || (qz.grade === 's3' && (gradeCode === 's3_sci' || gradeCode === 's3_lit'));
        if (!mG || !subjectsEqual(qz.subject, subjectName)) return;
        if (Array.isArray(qz.questions)) {
            qz.questions.forEach(item => push(item && (item.text || item.q || item.question)));
        }
        if (qz.q1 && qz.q1.text) push(qz.q1.text);
        if (qz.q2 && qz.q2.text) push(qz.q2.text);
    });
    const sess = sessionGeneratedQuestions.get(getBucketKey(gradeCode, subjectName));
    if (sess) sess.forEach(push);
    return list;
}

function collectAllExistingCardFronts(gradeCode, subjectName) {
    const list = [];
    const seen = new Set();
    const push = (txt) => {
        const clean = String(txt || '').trim();
        if (!clean) return;
        const n = normalizeTxt(clean);
        if (!n || seen.has(n)) return;
        seen.add(n);
        list.push(clean);
    };
    (appData.flashcards || []).forEach(fc => {
        const mG = (fc.grade === gradeCode) || (fc.grade === 's3' && (gradeCode === 's3_sci' || gradeCode === 's3_lit'));
        if (!mG || !subjectsEqual(fc.subject, subjectName)) return;
        if (Array.isArray(fc.cards)) {
            fc.cards.forEach(c => push(c && c.front));
        }
    });
    const sess = sessionGeneratedCards.get(getBucketKey(gradeCode, subjectName));
    if (sess) sess.forEach(push);
    return list;
}

function collectAllExistingTitles(type, gradeCode, subjectName) {
    const set = new Set();
    const arr = type === 'quiz' ? (appData.quizzes || []) : (appData.flashcards || []);
    arr.forEach(item => {
        if (item.grade === gradeCode && subjectsEqual(item.subject, subjectName) && item.title) {
            set.add(String(item.title).trim());
        }
    });
    const sess = sessionGeneratedTitles.get(getBucketKey(gradeCode, subjectName, type));
    if (sess) sess.forEach(t => set.add(t));
    return Array.from(set);
}

function rememberSessionItem(type, gradeCode, subjectName, title, texts) {
    const tKey = getBucketKey(gradeCode, subjectName, type);
    if (!sessionGeneratedTitles.has(tKey)) sessionGeneratedTitles.set(tKey, new Set());
    if (title) sessionGeneratedTitles.get(tKey).add(title);

    const bKey = getBucketKey(gradeCode, subjectName);
    const mapRef = type === 'quiz' ? sessionGeneratedQuestions : sessionGeneratedCards;
    if (!mapRef.has(bKey)) mapRef.set(bKey, new Set());
    const setRef = mapRef.get(bKey);
    (texts || []).forEach(t => { if (t) setRef.add(String(t).trim()); });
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
// On-Demand PDF.js Loader & Book Text Extractor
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
        return txt.replace(/\s+/g, ' ').trim().slice(0, 18000);
    }
    const pdfjs = await loadPdfJsLib();
    const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
    const totalPages = pdf.numPages || 1;
    const maxPagesToRead = Math.min(totalPages, 24);
    const step = totalPages > maxPagesToRead ? (totalPages / maxPagesToRead) : 1;
    let combined = '';
    for (let i = 0; i < maxPagesToRead; i++) {
        const pageNum = Math.min(totalPages, Math.max(1, Math.floor(i * step) + 1));
        try {
            const page = await pdf.getPage(pageNum);
            const content = await page.getTextContent();
            const pageStr = content.items.map(it => it.str || '').join(' ').replace(/\s+/g, ' ').trim();
            if (pageStr) combined += '\n[صفحة ' + pageNum + '] ' + pageStr;
            if (combined.length >= 17500) break;
        } catch (_) {}
    }
    return combined.trim().slice(0, 18000);
}

function dataUrlToArrayBuffer(dataUrl) {
    const str = String(dataUrl || '');
    const commaIdx = str.indexOf(',');
    const b64 = commaIdx >= 0 ? str.slice(commaIdx + 1) : str;
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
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
        let buf;
        try {
            buf = dataUrlToArrayBuffer(fullDataUrl);
        } catch (_) {
            const blob = await (await fetch(fullDataUrl)).blob();
            buf = await blob.arrayBuffer();
        }
        const text = await extractTextFromArrayBuffer(buf, mime || fname);
        if (text && text.length >= 120) {
            book.extractedText = text.slice(0, 15000);
            updateDoc(doc(db, "books", book.docId), { extractedText: book.extractedText }).catch(() => {});
            return book.extractedText;
        }
    } catch (e) {
        console.warn('getBookTextFromCloud error:', e);
    }
    return '';
}

function getBooksForGrade(gradeCode) {
    return (appData.books || []).filter(b => {
        if (!gradeCode) return true;
        return (b.grade === gradeCode) || (b.grade === 's3' && (gradeCode === 's3_sci' || gradeCode === 's3_lit'));
    });
}

function getBooksForGradeAndSubject(gradeCode, subjectName) {
    return getBooksForGrade(gradeCode).filter(b => subjectsEqual(b.subject || '', subjectName));
}

window.getGradeRepositorySubjects = function(gradeCode) {
    const bookSubjs = new Set();
    const otherSubjs = new Set();
    const mG = (g) => !gradeCode || (g === gradeCode) || (g === 's3' && (gradeCode === 's3_sci' || gradeCode === 's3_lit'));
    (appData.books || []).forEach(b => {
        if (mG(b.grade) && b.subject && b.subject.trim()) bookSubjs.add(b.subject.trim());
    });
    (appData.subjects || []).forEach(s => {
        if (mG(s.grade) && s.name && s.name.trim() && !bookSubjs.has(s.name.trim())) otherSubjs.add(s.name.trim());
    });
    (appData.quizzes || []).forEach(q => {
        if (mG(q.grade) && q.subject && q.subject.trim() && !bookSubjs.has(q.subject.trim())) otherSubjs.add(q.subject.trim());
    });
    return {
        bookSubjects: Array.from(bookSubjs),
        otherSubjects: Array.from(otherSubjs),
        allRepoSubjects: Array.from(new Set([...bookSubjs, ...otherSubjs]))
    };
};

// تقطيع النص الطويل إلى شرائح مختلفة تماماً لكل اختبار (الاختبار 1 يقرأ جزءاً، الاختبار 2 يقرأ جزءاً آخر)
function pickDistinctTextSlice(fullText, sliceIndex, totalSlices = 3) {
    const clean = String(fullText || '').trim();
    if (clean.length <= 2800) return clean;
    const segments = Math.max(2, Math.min(5, totalSlices || Math.ceil(clean.length / 4500)));
    const segIdx = sliceIndex % segments;
    const segLen = Math.ceil(clean.length / segments);
    const start = Math.max(0, segIdx * segLen);
    const end = Math.min(clean.length, start + Math.max(4500, segLen));
    return clean.slice(start, end);
}

async function buildCurriculumContext(gradeCode, subjectName, options = {}) {
    const parts = [];
    let sourceLabel = '';
    const sliceIndex = Number(options.sliceIndex) || 0;
    const totalSlices = Number(options.totalSlices) || 3;

    // وضع التحدي/الامتحان الشامل لكل مواد وكتب الصف في المستودع
    if (!subjectName || subjectName === 'ALL') {
        const gradeBooks = getBooksForGrade(gradeCode);
        const repoInfo = window.getGradeRepositorySubjects(gradeCode);
        const allowedSubjects = repoInfo.allRepoSubjects.length
            ? repoInfo.allRepoSubjects
            : window.getStandardSubjectsForGrade(gradeCode);

        const readableBooks = gradeBooks.filter(b => (b.extractedText && b.extractedText.length >= 120) || b.storageType === 'cloud_file');
        const extractedSources = [];
        const maxBooksToRead = Math.min(readableBooks.length, 3);

        for (let k = 0; k < maxBooksToRead; k++) {
            const b = readableBooks[(sliceIndex + k) % readableBooks.length];
            const txt = await getBookTextFromCloud(b);
            if (txt && txt.length >= 120) {
                const seg = pickDistinctTextSlice(txt, sliceIndex + k, totalSlices).slice(0, 2200);
                parts.push('مقتطف فعلي من كتاب المستودع لمادة "' + (b.subject || 'مقرر') + '" — ("' + (b.title || 'كتاب') + '"):\n' + seg);
                extractedSources.push(b.title || b.subject);
            }
        }
        if (extractedSources.length) {
            sourceLabel = extractedSources.slice(0, 2).join(' + ');
        }

        if (gradeBooks.length > 0) {
            const grouped = gradeBooks.slice(0, 20).map(b => '[' + (b.subject || 'عام') + ': ' + (b.title || 'مقرر') + ']');
            parts.push('قائمة كتب ومذكرات هذا الصف المرفوعة فعلياً في مستودع المنصة:\n' + grouped.join(' | '));
        }

        parts.push('المواد المعتمدة حصراً لهذا الصف (يُمنع طرح أي سؤال من خارجها): ' + allowedSubjects.join('، '));

        const syllabusNotes = [];
        allowedSubjects.slice(0, 6).forEach(sub => {
            const tList = getSyllabusTopicsList(sub);
            if (tList.length) {
                syllabusNotes.push(sub + ': ' + tList[sliceIndex % tList.length]);
            }
        });
        if (syllabusNotes.length) {
            parts.push('محاور المنهج السوداني المعتمدة لمواد هذا الصف:\n- ' + syllabusNotes.join('\n- '));
        }

        return {
            contextText: parts.join('\n\n'),
            hasExtractedBookText: extractedSources.length > 0,
            hasRepoBooks: gradeBooks.length > 0,
            allowedSubjects: allowedSubjects,
            sourceLabel: sourceLabel || (gradeBooks.length ? 'كتب الصف في المستودع' : ''),
            chosenTopic: ''
        };
    }

    // 1) نص مرفق يدوياً أو من PDF محلي — مقسّم إلى شرائح مختلفة لكل اختبار
    if (options.customText && options.customText.trim().length >= 30) {
        const excerpt = pickDistinctTextSlice(options.customText, sliceIndex, totalSlices);
        parts.push('الجزء المخصص لهذا الاختبار من المقرر المرفق (النموذج #' + (sliceIndex + 1) + '):\n' + excerpt);
        sourceLabel = options.customSourceName || 'المقرر المرفق';
    }

    // 2) كتاب محدد أو كتاب سحابي مرفوع — مع تبديل الكتاب/الشريحة في كل مرة
    const matchingBooks = getBooksForGradeAndSubject(gradeCode, subjectName);
    let targetBook = null;
    if (options.bookDocId) {
        targetBook = matchingBooks.find(b => b.docId === options.bookDocId) || (appData.books || []).find(b => b.docId === options.bookDocId);
    } else if (!parts.length && matchingBooks.length > 0) {
        const readableBooks = matchingBooks.filter(b => (b.extractedText && b.extractedText.length >= 120) || b.storageType === 'cloud_file');
        targetBook = readableBooks.length > 0
            ? readableBooks[sliceIndex % readableBooks.length]
            : matchingBooks[sliceIndex % matchingBooks.length];
    }

    if (targetBook && !parts.length) {
        const extracted = await getBookTextFromCloud(targetBook);
        if (extracted && extracted.length >= 120) {
            const excerpt = pickDistinctTextSlice(extracted, sliceIndex, totalSlices);
            parts.push('مقتطف فعلي (الجزء ' + ((sliceIndex % Math.max(2, totalSlices)) + 1) + ') من المقرر المرفوع في المنصة ("' + (targetBook.title || subjectName) + '"):\n' + excerpt);
            sourceLabel = targetBook.title || 'الكتاب المرفوع';
        }
    }

    // 3) عناوين المقررات المرفوعة لهذه المادة
    if (matchingBooks.length > 0) {
        const titles = matchingBooks.map(b => b.title).filter(Boolean).slice(0, 12);
        if (titles.length) {
            parts.push('عناوين الكتب والمذكرات المرفوعة في المنصة لهذه المادة: ' + titles.join(' | '));
        }
    }

    // 4) اختيار وحدة/محور محدد من المنهج السوداني لهذا الاختبار تحديداً حتى لا يتشابه مع غيره
    const topicsList = getSyllabusTopicsList(subjectName);
    let chosenTopic = '';
    if (topicsList.length > 0) {
        chosenTopic = topicsList[sliceIndex % topicsList.length];
        parts.push('المحور/الوحدة المستهدفة حصراً في هذا الاختبار من المنهج السوداني: ' + chosenTopic);
        parts.push('بقية وحدات المنهج السوداني لهذه المادة للمعرفة العامة: ' + topicsList.join(' | '));
    }

    return {
        contextText: parts.join('\n\n'),
        hasExtractedBookText: Boolean(sourceLabel),
        hasRepoBooks: matchingBooks.length > 0,
        allowedSubjects: [subjectName],
        sourceLabel,
        chosenTopic
    };
}

window.buildNibrasCurriculumContext = buildCurriculumContext;

async function callNibrasAiEndpoint(prompt, systemInstruction, temperature = 0.92) {
    const payload = {
        message: prompt,
        prompt: prompt,
        systemInstruction: systemInstruction,
        temperature: temperature
    };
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
// Core Generator with Anti-Duplicate Filter + Automatic Top-Up Retry
// =========================================================================
async function generateAndPublishItem({ type, gradeCode, subjectName, count = 6, difficulty = 'medium', roleTag = 'ai_auto', bookDocId = '', customText = '', customSourceName = '', packIndex = -1, totalPacks = 1 }) {
    const gradeName = gradeNames[gradeCode] || gradeCode;
    const isEng = isEnglishSubj(subjectName);
    const diffAr = difficulty === 'easy' ? 'سهل وتأسيسي' : (difficulty === 'hard' ? 'صعب وبمستوى الشهادة والتميز' : 'متوسط ومتوازن');

    const runKey = getBucketKey(gradeCode, subjectName, type);
    const existingTitles = collectAllExistingTitles(type, gradeCode, subjectName);
    const prevRunCnt = subjectRunCounter.get(runKey) || existingTitles.length;
    const effectiveIndex = packIndex >= 0 ? (existingTitles.length + packIndex) : prevRunCnt;
    subjectRunCounter.set(runKey, effectiveIndex + 1);

    const ctx = await buildCurriculumContext(gradeCode, subjectName, {
        bookDocId,
        customText,
        customSourceName,
        sliceIndex: effectiveIndex,
        totalSlices: Math.max(3, totalPacks, existingTitles.length + 2)
    });

    if (type === 'quiz') {
        const bannedQuestions = collectAllExistingQuestions(gradeCode, subjectName);
        const angle = isEng
            ? QUIZ_FOCUS_ANGLES_EN[effectiveIndex % QUIZ_FOCUS_ANGLES_EN.length]
            : QUIZ_FOCUS_ANGLES[effectiveIndex % QUIZ_FOCUS_ANGLES.length];

        const acceptedQs = [];
        let suggestedTitle = '';

        // حتى محاولتين: الأولى تولّد count+3، وإن تم استبعاد أسئلة مكررة تكمل المحاولة الثانية النقص فوراً
        for (let attempt = 0; attempt < 2 && acceptedQs.length < count; attempt++) {
            const neededNow = attempt === 0 ? Math.min(14, count + 3) : Math.min(12, (count - acceptedQs.length) + 3);
            const seed = Math.random().toString(36).slice(2, 8) + '-' + Date.now() + '-A' + attempt;
            const allBanned = [...acceptedQs.map(x => x.text), ...bannedQuestions];
            const bannedPromptList = allBanned.slice(0, 35).map((q, idx) => (idx + 1) + ') ' + q.slice(0, 110)).join('\n');

            const sysPrompt = isEng
                ? 'You are a strict Sudanese curriculum English exam designer. Return ONLY a valid JSON object with ZERO markdown or extra text. Every question MUST be 100% BRAND-NEW, completely different from the banned questions list, with a clear non-empty "text" field and 4 distinct options.'
                : 'أنت خبير مناهج سودانية ومصمم اختبارات تفاعلية لمنصة نبراس المعرفة. أعد كائن JSON صالح ومكتمل فقط بدون أي نص خارجه أو علامات ماركداون. يُمنع منعاً باتاً تكرار أو إعادة صياغة أي سؤال من قائمة الأسئلة المحظورة. يجب أن يحتوي كل سؤال على حقل "text" غير فارغ و4 خيارات دقيقة ومرتبطة بالمقرر.';

            const userPrompt = isEng
                ? `Create ${neededNow} 100% BRAND-NEW English Language multiple-choice questions for grade "${gradeName}" (Model #${effectiveIndex + 1}, difficulty: ${difficulty}).\n` +
                  `MANDATORY FOCUS FOR THIS MODEL: ${angle}\n` +
                  (ctx.chosenTopic ? `TARGET TOPIC: ${ctx.chosenTopic}\n` : '') +
                  (ctx.contextText ? `\nCURRICULUM SOURCE:\n${ctx.contextText}\n\n` : '') +
                  (existingTitles.length ? `Existing quiz titles (use a NEW title): ${existingTitles.slice(0, 12).join(' | ')}\n` : '') +
                  (bannedPromptList ? `\nSTRICTLY BANNED QUESTIONS (DO NOT repeat or rephrase ANY of these):\n${bannedPromptList}\n` : '') +
                  `Seed: ${seed}\nReturn ONLY JSON: {"title":"Unique descriptive English quiz title","questions":[{"text":"Full clear new question in English","options":["Option A","Option B","Option C","Option D"],"correctIndex":0}]}`
                : `أنشئ ${neededNow} سؤال اختيار من متعدد جديداً ومبتكراً 100% لطلاب "${gradeName}" في مادة "${subjectName}" حصراً (النموذج رقم #${effectiveIndex + 1}، مستوى الصعوبة: ${diffAr}).\n` +
                  `زاوية التركيز الإلزامية لهذا النموذج: ${angle}\n` +
                  (ctx.contextText ? `\n=== المرجع الدراسي المعتمد (التزم به التزاماً تاماً) ===\n${ctx.contextText}\n=== نهاية المرجع ===\n\n` : '') +
                  (existingTitles.length ? `عناوين الاختبارات السابقة (اختر عنواناً جديداً ومختلفاً): ${existingTitles.slice(0, 12).join(' | ')}\n` : '') +
                  (bannedPromptList ? `\n=== قائمة الأسئلة الموجودة سابقاً (ممنوع منعاً باتاً تكرار أي منها أو حتى إعادة صياغته!) ===\n${bannedPromptList}\n=== نهاية القائمة المحظورة ===\n` : '') +
                  `رمز التنويع: ${seed}\nشروط إلزامية:\n1- كل سؤال يجب أن يكون جديداً تماماً وغير موجود في القائمة المحظورة.\n2- يجب كتابة نص السؤال كاملاً داخل حقل "text".\n3- أعد كائن JSON فقط بهذا الهيكل:\n{"title":"عنوان جديد ومميز يوضح المحور أو الدرس","questions":[{"text":"نص السؤال الجديد كاملاً","options":["خيار 1","خيار 2","خيار 3","خيار 4"],"correctIndex":0}]}`;

            const raw = await callNibrasAiEndpoint(userPrompt, sysPrompt, attempt === 0 ? 0.92 : 1.0);
            const parsed = extractJsonObject(raw);
            if (!suggestedTitle && parsed && parsed.title) {
                suggestedTitle = String(parsed.title).trim();
            }
            const rawQs = Array.isArray(parsed.questions) ? parsed.questions : (Array.isArray(parsed.quiz) ? parsed.quiz : []);

            for (const item of rawQs) {
                if (acceptedQs.length >= count) break;
                const qStr = String((item && (item.text || item.q || item.question)) || '').trim();
                if (!qStr || qStr.length < 8 || !Array.isArray(item.options) || item.options.length < 4) continue;
                if (isEng && !/[A-Za-z]{3,}/.test(qStr)) continue;

                // فحص صارم ضد التكرار أو التشابه مع كل الأسئلة القديمة أو المقبولة
                const dupAgainstOld = bannedQuestions.some(oldQ => isTooSimilar(qStr, oldQ));
                if (dupAgainstOld) continue;
                const dupAgainstNew = acceptedQs.some(acc => isTooSimilar(qStr, acc.text));
                if (dupAgainstNew) continue;

                acceptedQs.push(shuffleChoices(item));
            }
        }

        if (acceptedQs.length < 3) {
            throw new Error('لم تتوفر أسئلة جديدة غير مكررة كافية (الأسئلة المولّدة تشابهت مع الموجودة). أضف نص درس أو باب جديد وحاول مرة أخرى.');
        }

        // ضمان عنوان مختلف عن العناوين الموجودة
        let finalTitle = suggestedTitle || ('تحدي ' + subjectName + ' — نموذج ' + (effectiveIndex + 1));
        if (existingTitles.some(t => normalizeTxt(t) === normalizeTxt(finalTitle))) {
            finalTitle = finalTitle + ' (نموذج ' + (effectiveIndex + 1) + ')';
        }

        // تسجيل الأسئلة فوراً في الذاكرة المحلية قبل الحفظ لمنع أي تكرار في الحزمة التالية مباشرة
        rememberSessionItem('quiz', gradeCode, subjectName, finalTitle, acceptedQs.map(x => x.text));

        const docPayload = {
            title: finalTitle,
            grade: gradeCode,
            subject: subjectName,
            timeLimit: Math.max(5, Math.ceil(acceptedQs.length * 1.2)),
            pointsPerQuestion: 10,
            questions: acceptedQs,
            autoGenerated: true,
            curriculumSource: ctx.sourceLabel || ctx.chosenTopic || 'المنهج السوداني',
            generatedBy: roleTag,
            difficulty: difficulty,
            date: new Date().toLocaleDateString('ar-EG'),
            createdAt: Date.now()
        };
        const ref = await addDoc(collection(db, "quizzes"), docPayload);
        return { id: ref.id, title: finalTitle, count: acceptedQs.length, type: 'quiz', fromBook: ctx.hasExtractedBookText, sourceLabel: ctx.sourceLabel };
    } else {
        const bannedFronts = collectAllExistingCardFronts(gradeCode, subjectName);
        const acceptedCards = [];
        let suggestedTitle = '';

        for (let attempt = 0; attempt < 2 && acceptedCards.length < count; attempt++) {
            const neededNow = attempt === 0 ? Math.min(14, count + 3) : Math.min(12, (count - acceptedCards.length) + 3);
            const seed = Math.random().toString(36).slice(2, 8) + '-' + Date.now() + '-C' + attempt;
            const allBanned = [...acceptedCards.map(c => c.front), ...bannedFronts];
            const bannedListStr = allBanned.slice(0, 35).map((f, idx) => (idx + 1) + ') ' + f.slice(0, 90)).join('\n');

            const sysPrompt = isEng
                ? 'You are a Sudanese curriculum English study-card designer. Return ONLY a valid JSON object with ZERO markdown or extra text. Every flashcard MUST be 100% BRAND-NEW and NOT in the banned list.'
                : 'أنت خبير مناهج سودانية ومصمم بطاقات مراجعة سريعة (Flashcards) لمنصة نبراس المعرفة. أعد كائن JSON صالح ومكتمل فقط بدون أي نص خارجه أو علامات ماركداون. يُمنع تكرار أي بطاقة من القائمة المحظورة.';

            const userPrompt = isEng
                ? `Create ${neededNow} 100% BRAND-NEW English Language flashcards for grade "${gradeName}" (Deck #${effectiveIndex + 1}).\n` +
                  (ctx.contextText ? `\nCURRICULUM SOURCE:\n${ctx.contextText}\n\n` : '') +
                  (bannedListStr ? `\nSTRICTLY BANNED FRONTS (DO NOT repeat):\n${bannedListStr}\n` : '') +
                  `Seed: ${seed}\nReturn ONLY JSON: {"title":"Unique deck title","cards":[{"front":"New term or question","back":"Concise answer + short example"}]}`
                : `أنشئ ${neededNow} بطاقة مراجعة سريعة (Flashcards) جديدة تماماً وغير مكررة لطلاب "${gradeName}" في مادة "${subjectName}" حصراً (الحزمة #${effectiveIndex + 1}).\n` +
                  (ctx.contextText ? `\n=== المرجع الدراسي المعتمد ===\n${ctx.contextText}\n=== نهاية المرجع ===\n\n` : '') +
                  (bannedListStr ? `\n=== بطاقات موجودة مسبقاً (ممنوع تكرار أي منها) ===\n${bannedListStr}\n` : '') +
                  `رمز التنويع: ${seed}\nأعد كائن JSON فقط بهذا الهيكل:\n{"title":"عنوان جديد ومميز لحزمة المراجعة","cards":[{"front":"السؤال أو المصطلح الجديد","back":"الإجابة المختصرة الدقيقة"}]}`;

            const raw = await callNibrasAiEndpoint(userPrompt, sysPrompt, attempt === 0 ? 0.92 : 1.0);
            const parsed = extractJsonObject(raw);
            if (!suggestedTitle && parsed && parsed.title) {
                suggestedTitle = String(parsed.title).trim();
            }
            const rawCards = Array.isArray(parsed.cards) ? parsed.cards : (Array.isArray(parsed.flashcards) ? parsed.flashcards : []);
            for (const c of rawCards) {
                if (acceptedCards.length >= count) break;
                if (!c || !c.front || !c.back) continue;
                const fr = String(c.front).trim();
                const bk = String(c.back).trim();
                if (!fr || !bk) continue;
                if (bannedFronts.some(oldF => isTooSimilar(fr, oldF))) continue;
                if (acceptedCards.some(acc => isTooSimilar(fr, acc.front))) continue;
                acceptedCards.push({ front: fr, back: bk });
            }
        }

        if (acceptedCards.length < 3) {
            throw new Error('لم تتوفر بطاقات جديدة غير مكررة كافية لهذه المادة حالياً.');
        }

        let finalTitle = suggestedTitle || ('بطاقات مراجعة ' + subjectName + ' — حزمة ' + (effectiveIndex + 1));
        if (existingTitles.some(t => normalizeTxt(t) === normalizeTxt(finalTitle))) {
            finalTitle = finalTitle + ' (حزمة ' + (effectiveIndex + 1) + ')';
        }

        rememberSessionItem('flashcard', gradeCode, subjectName, finalTitle, acceptedCards.map(c => c.front));

        const docPayload = {
            title: finalTitle,
            grade: gradeCode,
            subject: subjectName,
            cards: acceptedCards,
            autoGenerated: true,
            curriculumSource: ctx.sourceLabel || ctx.chosenTopic || 'المنهج السوداني',
            generatedBy: roleTag,
            date: new Date().toLocaleDateString('ar-EG'),
            createdAt: Date.now()
        };
        const ref = await addDoc(collection(db, "flashcards"), docPayload);
        return { id: ref.id, title: finalTitle, count: acceptedCards.length, type: 'flashcard', fromBook: ctx.hasExtractedBookText, sourceLabel: ctx.sourceLabel };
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

    const label = type === 'quiz' ? 'اختبار تفاعلي جديد بأسئلة غير مكررة' : 'حزمة بطاقات مراجعة 3D جديدة';
    setAutoSlotHtml(type,
        '<div style="text-align:center; padding:26px 18px; background:linear-gradient(135deg, rgba(139,92,246,0.12), rgba(6,182,212,0.1)); border:1.5px dashed var(--purple); border-radius:20px;">' +
            '<div style="font-size:36px; margin-bottom:8px;">🤖📚</div>' +
            '<div style="font-size:16px; font-weight:900; color:var(--purple); margin-bottom:6px;">المعلم الذكي يقرأ المقرر ويجهّز ' + label + ' لمادة (' + escapeHtml(subjectName) + ')...</div>' +
            '<div style="font-size:12.5px; font-weight:700; color:var(--text-muted);">مع فحص تلقائي لمنع تكرار أي سؤال سابق ☁️</div>' +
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
            window.showToast('✨ تم توليد وحفظ "' + res.title + '" (' + res.count + (type === 'quiz' ? ' أسئلة جديدة' : ' بطاقات جديدة') + ') في المنصة!', 'success');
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
// Method 2: Admin & Librarian AI Content Factory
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
            infoEl.innerText = '✅ تم استخراج ' + text.length + ' حرفاً من "' + file.name + '"! سيتم التوليد 100% من هذا المقرر مع توزيع الأجزاء بين الاختبارات.';
        }

        const selectedBookId = document.getElementById('afBookSelect')?.value || '';
        if (selectedBookId) {
            updateDoc(doc(db, "books", selectedBookId), { extractedText: text.slice(0, 15000) }).catch(() => {});
            const bObj = (appData.books || []).find(b => b.docId === selectedBookId);
            if (bObj) bObj.extractedText = text.slice(0, 15000);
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

    // تصفير الذاكرة المحلية للمواد المحذوفة حتى يبدأ التوليد من جديد
    for (const gCode of grades) {
        const subjs = subjVal === 'ALL_SUBJECTS' ? getMergedSubjectsForGrade(gCode) : [subjVal];
        for (const sName of subjs) {
            sessionGeneratedQuestions.delete(getBucketKey(gCode, sName));
            sessionGeneratedCards.delete(getBucketKey(gCode, sName));
            sessionGeneratedTitles.delete(getBucketKey(gCode, sName, 'quiz'));
            sessionGeneratedTitles.delete(getBucketKey(gCode, sName, 'flashcard'));
            subjectRunCounter.delete(getBucketKey(gCode, sName, 'quiz'));
            subjectRunCounter.delete(getBucketKey(gCode, sName, 'flashcard'));
        }
    }

    appendFactoryLog('🗑️ تم حذف ' + deleted + ' عنصر مولّد آلياً بنجاح (يمكنك الآن إعادة التوليد بأسئلة مختلفة 100%).', 'warn');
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
                    queue.push({ gradeCode: gCode, subjectName: sName, type: t, packIndex: p, totalPacks: packsPerSubj });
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

    if (startBtn) { startBtn.disabled = true; startBtn.innerText = '⏳ جاري التوليد المنهجي بدون تكرار...'; }
    if (stopBtn) stopBtn.style.display = 'inline-flex';
    if (progWrap) progWrap.style.display = 'block';
    if (logBox) logBox.innerHTML = '';

    let done = 0;
    let succeeded = 0;
    let failed = 0;

    appendFactoryLog('🚀 بدء التوليد المنهجي المضاد للتكرار: ' + queue.length + ' حزمة مستهدفة بفاصل ' + delaySec + ' ثوانٍ...', 'info');

    try {
        for (let i = 0; i < queue.length; i++) {
            if (afStopRequested) {
                appendFactoryLog('⏹️ تم إيقاف التشغيل يدوياً بعد إنجاز ' + succeeded + ' حزمة.', 'warn');
                break;
            }
            const task = queue[i];
            const gLabel = gradeNames[task.gradeCode] || task.gradeCode;
            const tLabel = task.type === 'quiz' ? 'اختبار' : 'بطاقات 3D';
            if (progTxt) progTxt.innerText = 'جاري توليد ' + tLabel + ' (نموذج #' + (task.packIndex + 1) + '): ' + gLabel + ' • ' + task.subjectName + ' (' + (i + 1) + '/' + queue.length + ')';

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
                    customSourceName: customSourceName,
                    packIndex: task.packIndex,
                    totalPacks: task.totalPacks
                });
                succeeded++;
                const srcTag = res.fromBook ? (' [📖 من: ' + res.sourceLabel + ']') : ' [🇸🇩 المنهج السوداني]';
                appendFactoryLog('✅ [' + gLabel + ' • ' + task.subjectName + '] ' + tLabel + ': "' + res.title + '" (' + res.count + ' فريدة)' + srcTag, 'ok');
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
            window.showToast('🎉 تم توسيع المنصة بـ ' + succeeded + ' حزمة تعليمية فريدة بدون تكرار!', 'success');
        }
    } finally {
        afRunning = false;
        afStopRequested = false;
        if (startBtn) { startBtn.disabled = false; startBtn.innerText = '🚀 بدء التوسيع التلقائي الآن'; }
        if (stopBtn) stopBtn.style.display = 'none';
        updateFactorySummaryStats();
    }
};
