# الإعداد والنشر

محتاج ست قيم، موجودين كلهم في `.env.example`. على جهازك بتتحط في `.env.local`، وعلى الموقع بتتحط في إعدادات Vercel. الـ repo عام، فما ترفعش أي قيمة منهم عليه.

## 1. قاعدة البيانات (Neon)

1. اعمل حساب ومشروع جديد على [neon.com](https://neon.com). اختار region قريبة، زي Frankfurt.
2. من **Connect** انسخ الـ connection string وخيار **Connection pooling** متفعل.
3. حطه في `DATABASE_URL`.
4. اعمل الجداول:

```bash
npm run db:migrate
```

## 2. الدخول بحساب Google

1. افتح [console.cloud.google.com](https://console.cloud.google.com) واعمل مشروع جديد.
2. من **Google Auth Platform** املا اسم التطبيق وإيميلك، واختار الجمهور **External**.
3. من **Clients** اعمل client جديد نوعه **Web application**.
4. في **Authorized redirect URIs** ضيف الاتنين دول (غير الدومين للي هيطلعلك من Vercel):
   - `http://localhost:3000/api/auth/callback/google`
   - `https://YOUR-SITE.vercel.app/api/auth/callback/google`
5. انسخ الـ Client ID في `GOOGLE_CLIENT_ID`، والـ Client secret في `GOOGLE_CLIENT_SECRET`.
6. من **Audience** اضغط **Publish app**. لو سبته في وضع Testing، لازم تضيف كل إيميل كـ test user كمان.

## 3. باقي القيم

- `BETTER_AUTH_SECRET`: مفتاح عشوائي. اعمل واحد لجهازك وواحد مختلف للموقع:

```bash
openssl rand -base64 32
```

- `BETTER_AUTH_URL`: رابط الموقع من غير `/` في الآخر. على جهازك `http://localhost:3000`.
- `ALLOWED_EMAILS`: الإيميلات المسموح لها، وبينها فاصلة. لو فاضية محدش يقدر يدخل.

## 4. النشر على Vercel

1. من [vercel.com/new](https://vercel.com/new) اختار الـ repo.
2. قبل ما تضغط Deploy ضيف الست قيم في **Environment Variables**.
3. بعد أول نشر، خد الدومين النهائي وحطه في `BETTER_AUTH_URL` وفي Google (الخطوة 2.4)، واعمل **Redeploy**.

الدخول بيشتغل على الدومين الأساسي بس. نسخ الـ preview بتاعة Vercel ليها روابط مختلفة مش مسجلة في Google.

## تضيف أو تشيل حد

عدل `ALLOWED_EMAILS` في Vercel واعمل Redeploy. اللي يتشال بيخرج فورًا وبياناته بتفضل محفوظة، ولو رجعته هيلاقيها.

## لو عدلت شكل قاعدة البيانات

النشر مش بينفذ الـ migrations لوحده. شغل `npm run db:migrate` على قاعدة بيانات الموقع **قبل** ما ترفع الكود الجديد.
