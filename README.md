# مصاريفي (Masareefy)

Dashboard صغيرة لمتابعة المصاريف اليومية، بالعربي وبالجنيه المصري.

- **محافظ** تضيفها بنفسك (كاش، حساب جاري...)، وتعرف رصيد كل واحدة وصرفت منها كام.
- **عمليات**: مصروف أو دخل أو تحويل بين محفظتين، ومع كل عملية ملاحظة لو حبيت.
- **عمليات ثابتة** كل شهر زي المرتب والإيجار، تتسجل لوحدها أو تستنى تأكيدك.
- **ملخص الشهر**: صرفت كام، وإيه أكتر حاجة صرفت فيها، مع اختيار الشهر.
- **تصنيفات** جاهزة تقدر تعدل عليها.
- **من غير تسجيل دخول حاليًا**: أي حد معاه الرابط يشوف البيانات ويعدلها. الدخول بحساب Google جاهز في الكود ومقفول، وتشغيله من `src/lib/config.ts`.

مبني بـ Next.js وTailwind CSS وPostgres (Neon) وDrizzle ORM وBetter Auth.

## التشغيل على جهازك

محتاج Node.js 22 أو أحدث، وقاعدة بيانات Postgres.

```bash
npm install
```

```bash
cp .env.example .env.local
```

املا القيم في `.env.local` (الخطوات بالتفصيل في [docs/setup.md](docs/setup.md))، وبعدها:

```bash
npm run db:migrate
```

```bash
npm run dev
```

## الأوامر

| الأمر | بيعمل إيه |
|---|---|
| `npm run dev` | يشغل الموقع للتطوير على `localhost:3000` |
| `npm run build` | يجهز نسخة النشر |
| `npm test` | يشغل الاختبارات (مش محتاجة قاعدة بيانات ولا إعدادات) |
| `npm run typecheck` | يراجع أنواع TypeScript |
| `npm run db:generate` | يعمل migration جديد بعد تعديل `schema.ts` |
| `npm run db:migrate` | ينفذ الـ migrations على قاعدة البيانات |

## ملفات الشرح

- [docs/setup.md](docs/setup.md): إعداد Neon وGoogle والنشر على Vercel خطوة بخطوة.
- [docs/how-it-works.md](docs/how-it-works.md): كل جزء بيشتغل إزاي وليه، وقواعد الفلوس.
