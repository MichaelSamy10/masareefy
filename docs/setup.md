# الإعداد والنشر

الموقع بيشتغل على Vercel، وقاعدة البيانات Neon متوصلة من جواه. الـ repo عام، فما ترفعش أي مفتاح أو رابط قاعدة بيانات عليه.

## 1. Vercel وقاعدة البيانات

1. من [vercel.com/new](https://vercel.com/new) اختار الـ repo واعمل المشروع.
2. من صفحة المشروع: **Storage** ثم **Create Database** ثم **Neon**. لازم تكون في نفس region السيرفر المتحدد في `vercel.json` (حاليًا `iad1`، واشنطن)، وإلا كل صفحة هتبقى بطيئة.
3. وصل قاعدة البيانات بالمشروع. `DATABASE_URL` بيتضاف لوحده.

الجداول بتتعمل وتتحدث لوحدها مع كل نشر للموقع الأساسي (`scripts/migrate-on-deploy.mjs`). نسخ الـ preview ما بتلمسهاش.

## 2. الدخول بحساب Google

الخطوة دي والخطوة 3 لازم يخلصوا قبل النشر، وإلا محدش هيعرف يدخل. أي بيانات اتسجلت قبل تشغيل الدخول بتتنقل لوحدها لصاحب `OWNER_EMAIL` أول ما يدخل.

1. افتح [console.cloud.google.com](https://console.cloud.google.com) واعمل مشروع جديد.
2. من **Google Auth Platform** املا اسم التطبيق وإيميلك، واختار الجمهور **External**.
3. من **Clients** اعمل client جديد نوعه **Web application**.
4. في **Authorized redirect URIs** ضيف الاتنين دول:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://YOUR-SITE.vercel.app/api/auth/callback/google`
5. انسخ الـ Client ID في `GOOGLE_CLIENT_ID`، والـ Client secret في `GOOGLE_CLIENT_SECRET`.
6. من **Branding** اكتب اسم التطبيق وإيميل الدعم وإيميل المطور، ورابط الموقع، ورابط `/privacy`، والدومين في **Authorized domains**.
7. من **Audience** اضغط **Publish app**. لو سبته في وضع Testing، مفيش حد هيدخل غير اللي تضيفه كـ test user.

## 3. المفاتيح

في Vercel: **Settings** ثم **Environment Variables**، على بيئة Production:

| الاسم | القيمة |
|---|---|
| `GOOGLE_CLIENT_ID` | من الخطوة 2 |
| `GOOGLE_CLIENT_SECRET` | من الخطوة 2 |
| `BETTER_AUTH_SECRET` | نص عشوائي 32 حرف أو أكتر، مثلًا من `openssl rand -base64 32` |
| `OWNER_EMAIL` | إيميل Google بتاع صاحب الموقع. مسموح له دايمًا، والبيانات القديمة بتروح له |
| `INVITE_ONLY` | مش مطلوبة. `true` تخلي الدخول للي إنت ضايفهم بس |
| `ALLOWED_EMAILS` | الإيميلات المسموح لها لو `INVITE_ONLY` شغالة، وبينها فاصلة |

بعدها اعمل **Redeploy**. `BETTER_AUTH_URL` مش مطلوب على Vercel، إلا لو عايز رابط مختلف عن الدومين الأساسي.

الدخول بيشتغل على الدومين الأساسي بس. نسخ الـ preview ليها روابط مختلفة مش مسجلة في Google.

## 4. التشغيل على جهازك (اختياري)

املا كل القيم اللي في `.env.example` جوه `.env.local`. الأحسن تستخدم قاعدة بيانات منفصلة عن بتاعة الموقع، وتعمل جداولها بـ `npm run db:migrate`.

## مين يقدر يدخل

أي حد عنده حساب Google يقدر يدخل، وبياخد حساب فاضي لوحده.

لو عايز تقفله على ناس معينة، ضيف `INVITE_ONLY` بقيمة `true` في Vercel، واكتب الإيميلات في `ALLOWED_EMAILS`، واعمل Redeploy. اللي مش في القايمة بيخرج فورًا وبياناته بتفضل محفوظة، ولو رجعته هيلاقيها.

## لو عدلت شكل قاعدة البيانات

شغل `npm run db:generate` وارفع ملف الـ migration الجديد مع الكود. هيتنفذ لوحده قبل بناء النسخة الجديدة، فخلي التعديل ما يكسرش النسخة القديمة اللي لسه شغالة وقتها.
