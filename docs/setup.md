# الإعداد والنشر

الموقع بيشتغل على Vercel، وقاعدة البيانات Neon متوصلة من جواه. الـ repo عام، فما ترفعش أي مفتاح أو رابط قاعدة بيانات عليه.

## 1. Vercel وقاعدة البيانات

1. من [vercel.com/new](https://vercel.com/new) اختار الـ repo واعمل المشروع.
2. من صفحة المشروع: **Storage** ثم **Create Database** ثم **Neon**. لازم تكون في نفس region السيرفر المتحدد في `vercel.json` (حاليًا `iad1`، واشنطن)، وإلا كل صفحة هتبقى بطيئة.
3. وصل قاعدة البيانات بالمشروع. `DATABASE_URL` بيتضاف لوحده.

الجداول بتتعمل وتتحدث لوحدها مع كل نشر للموقع الأساسي (`scripts/migrate-on-deploy.mjs`). نسخ الـ preview ما بتلمسهاش.

## 2. الدخول بحساب Google (مقفول حاليًا)

الخطوة دي والخطوة 3 مش مطلوبين طول ما `REQUIRE_SIGN_IN` بـ `false` في `src/lib/config.ts`. لما تحب تشغله، كملهم الأول وبعدها خليه `true`. البيانات المتسجلة قبل كده بتتنقل لوحدها لصاحب `OWNER_EMAIL` أول ما يدخل.

1. افتح [console.cloud.google.com](https://console.cloud.google.com) واعمل مشروع جديد.
2. من **Google Auth Platform** املا اسم التطبيق وإيميلك، واختار الجمهور **External**.
3. من **Clients** اعمل client جديد نوعه **Web application**.
4. في **Authorized redirect URIs** ضيف الاتنين دول:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://YOUR-SITE.vercel.app/api/auth/callback/google`
5. انسخ الـ Client ID في `GOOGLE_CLIENT_ID`، والـ Client secret في `GOOGLE_CLIENT_SECRET`.
6. من **Audience** اضغط **Publish app**. لو سبته في وضع Testing، لازم تضيف كل إيميل كـ test user كمان.

## 3. المفاتيح

في Vercel: **Settings** ثم **Environment Variables**، على بيئة Production:

| الاسم | القيمة |
|---|---|
| `GOOGLE_CLIENT_ID` | من الخطوة 2 |
| `GOOGLE_CLIENT_SECRET` | من الخطوة 2 |
| `BETTER_AUTH_SECRET` | نص عشوائي 32 حرف أو أكتر، مثلًا من `openssl rand -base64 32` |
| `OWNER_EMAIL` | إيميل Google بتاع صاحب الموقع. مسموح له دايمًا، والبيانات القديمة بتروح له |
| `ALLOWED_EMAILS` | إيميلات باقي الناس، وبينها فاصلة. مش مطلوبة لو إنت لوحدك |

بعدها اعمل **Redeploy**. `BETTER_AUTH_URL` مش مطلوب على Vercel، إلا لو عايز رابط مختلف عن الدومين الأساسي.

الدخول بيشتغل على الدومين الأساسي بس. نسخ الـ preview ليها روابط مختلفة مش مسجلة في Google.

## 4. التشغيل على جهازك (اختياري)

املا كل القيم اللي في `.env.example` جوه `.env.local`. الأحسن تستخدم قاعدة بيانات منفصلة عن بتاعة الموقع، وتعمل جداولها بـ `npm run db:migrate`.

## تضيف أو تشيل حد

عدل `ALLOWED_EMAILS` في Vercel واعمل Redeploy. اللي يتشال بيخرج فورًا وبياناته بتفضل محفوظة، ولو رجعته هيلاقيها.

## لو عدلت شكل قاعدة البيانات

شغل `npm run db:generate` وارفع ملف الـ migration الجديد مع الكود. هيتنفذ لوحده قبل بناء النسخة الجديدة، فخلي التعديل ما يكسرش النسخة القديمة اللي لسه شغالة وقتها.
