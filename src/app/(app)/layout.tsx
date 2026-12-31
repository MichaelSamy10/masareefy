import { Modal } from "@/components/modal";
import { Nav } from "@/components/nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { TransactionForm } from "@/components/transaction-form";
import { signOut } from "@/lib/actions";
import { REQUIRE_SIGN_IN } from "@/lib/config";
import { today } from "@/lib/dates";
import { listCategories } from "@/lib/services/categories";
import { listWallets } from "@/lib/services/wallets";
import { getContext } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { db, user, userId } = await getContext();
  const [wallets, categories] = await Promise.all([
    listWallets(db, userId),
    listCategories(db, userId),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 lg:grid lg:grid-cols-[13rem_1fr] lg:gap-10 lg:px-8 lg:pb-12">
      <header className="flex items-center justify-between gap-3 py-4 lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:items-stretch lg:justify-start lg:gap-6 lg:py-8">
        <p className="font-display text-2xl font-bold text-brand lg:px-3">مصاريفي</p>
        {wallets.some((w) => !w.archived) && (
          <Modal trigger="سجل عملية" title="عملية جديدة">
            <TransactionForm wallets={wallets} categories={categories} today={today()} />
          </Modal>
        )}
        <Nav />
        <div className="flex items-center gap-2 lg:mt-auto lg:flex-col lg:items-stretch">
          <ThemeToggle />
          {REQUIRE_SIGN_IN && (
            <details className="relative lg:px-3">
              <summary className="grid min-h-11 list-none items-center font-medium lg:justify-start">
                حسابي
              </summary>
              <div className="absolute left-0 z-20 w-60 rounded-lg border border-line bg-surface p-3 lg:static lg:w-auto lg:border-0 lg:bg-transparent lg:p-0">
                <p className="text-sm wrap-anywhere text-muted">{user.email}</p>
                <form action={signOut}>
                  <button className="btn-text px-0">خروج</button>
                </form>
              </div>
            </details>
          )}
        </div>
      </header>
      <main className="min-w-0 space-y-8 pt-2 lg:py-8">{children}</main>
    </div>
  );
}
