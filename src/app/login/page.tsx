import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Rosette } from "@/components/rosette";
import { signInWithGoogle } from "@/lib/actions";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "الدخول" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getUser()) redirect("/");
  const { error } = await searchParams;
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-[#22697a] p-6 text-white">
      <Rosette seed={3} className="absolute -left-40 -top-40 size-[44rem] opacity-30" />
      <Rosette seed={1} className="absolute -bottom-56 -right-48 size-[40rem] opacity-20" />
      <div className="relative w-full max-w-sm">
        <h1 className="text-5xl font-bold">مصاريفي</h1>
        <p className="mt-4 text-lg">سجل اللي بتصرفه، واعرف فلوسك راحت فين.</p>
        {error && (
          <p role="alert" className="mt-6 rounded-lg bg-white p-4 text-[#a8321f]">
            {error === "access_denied"
              ? "الدخول اتلغى. جرب تاني لما تكون جاهز."
              : "ما قدرناش ندخلك. جرب تاني، ولو اتكررت كلم صاحب الموقع."}
          </p>
        )}
        <form action={signInWithGoogle} className="mt-8">
          <button className="btn w-full bg-white text-[#14262e] outline-white hover:bg-[#e3eaec]">
            الدخول بحساب Google
          </button>
        </form>
        <Link href="/privacy" className="mt-6 inline-block underline underline-offset-4 outline-white">
          سياسة الخصوصية
        </Link>
      </div>
    </main>
  );
}
