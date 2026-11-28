حزمة التوافق مع Vercel لمنصة نبراس المعرفة
===========================================

خطوات التشغيل السريعة:
1. فك الضغط عن هذا الملف داخل مجلد مشروعك الرئيسي (بجانب index.html ومجلد netlify).
2. تأكد أن المجلد يحتوي على:
   - vercel.json
   - api/gemini.js
   - api/send-push.js
   - api/tts.js
3. ارفع الملفات على مستودعك الجديد في GitHub.
4. اربط المستودع بموقع vercel.com وأضف متغيرات البيئة:
   - GEMINI_API_KEYS (أو GEMINI_API_KEY)
   - GROQ_API_KEY
   - متغيرات Firebase الخاصة بالإشعارات
5. اضغط Deploy، وبعد النشر افتح:
   https://your-site.vercel.app/api/gemini
   للتأكد من ظهور "version":"v22-vercel-gemini-groq" و "groqKeysCount":1
