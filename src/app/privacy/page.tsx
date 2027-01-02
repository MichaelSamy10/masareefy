import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "سياسة الخصوصية" };

/** Public, because Google asks for a link to it. Update it when the stored data changes. */
const SECTIONS = [
  {
    title: "بناخد إيه من حساب Google",
    items: [
      "اسمك وإيميلك وصورة حسابك، عشان نعرف إن الحساب ده بتاعك.",
      "مش بنطلب الوصول لرسايلك ولا ملفاتك ولا جهات اتصالك، وكلمة السر عمرها ما بتوصلنا.",
    ],
  },
  {
    title: "بنخزن إيه",
    items: [
      "اللي بتسجله بنفسك: المحافظ والعمليات والتصنيفات والعمليات الثابتة.",
      "بيانات الدخول: عنوان الـ IP ونوع المتصفح ومفاتيح الدخول اللي Google بتديها للموقع.",
      "ملفات cookies عشان تفضل داخل على حسابك، وعشان نفتكر الوضع الفاتح أو الغامق.",
    ],
  },
  {
    title: "مين بيشوف بياناتك",
    items: [
      "جوه الموقع، كل حساب بيشوف بياناته هو بس.",
      "البيانات متخزنة عند Neon، والموقع شغال على Vercel. صاحب الموقع هو اللي بيدير قاعدة البيانات.",
      "مش بنبيع بياناتك ولا بنستخدمها في إعلانات.",
    ],
  },
  {
    title: "لو عايز تمسح بياناتك",
    items: [
      "تقدر تمسح أي عملية بنفسك من صفحة العمليات.",
      "عشان تمسح حسابك كله، ابعت لإيميل الدعم اللي بيظهر في شاشة الدخول بتاعة Google.",
      "تقدر توقف وصول الموقع لحسابك في أي وقت من إعدادات حساب Google.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-8 px-4 py-10">
      <header>
        <h1 className="text-3xl font-bold">سياسة الخصوصية</h1>
        <p className="mt-3 text-muted">
          مصاريفي (Masareefy) موقع بتسجل فيه مصاريفك ومحافظك. دي البيانات اللي بيحتاجها وبيعمل بيها إيه.
        </p>
      </header>
      {SECTIONS.map(({ title, items }) => (
        <section key={title}>
          <h2 className="text-lg font-semibold">{title}</h2>
          <ul className="mt-2 list-disc space-y-1.5 ps-5">
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-sm text-muted">آخر تحديث: 2 يناير 2027</p>
      <Link href="/login" className="btn btn-primary">
        افتح الموقع
      </Link>
    </main>
  );
}
