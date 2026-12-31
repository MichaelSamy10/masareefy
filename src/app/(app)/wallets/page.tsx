import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { BalanceForm } from "@/components/balance-form";
import { Modal } from "@/components/modal";
import { SortableWallets } from "@/components/sortable-wallets";
import { TotalBalance } from "@/components/total-balance";
import { WalletForm } from "@/components/wallet-form";
import { WalletNote } from "@/components/wallet-note";
import { WalletTotalSwitch } from "@/components/wallet-total-switch";
import { archiveWallet, restoreWallet } from "@/lib/actions";
import { formatMoney } from "@/lib/money";
import { listWallets } from "@/lib/services/wallets";
import { getContext } from "@/lib/session";

export const metadata: Metadata = { title: "المحافظ" };

const onNote = "btn-text text-white outline-white";

export default async function WalletsPage() {
  const { db, userId } = await getContext();
  const wallets = await listWallets(db, userId);
  const active = wallets.filter((w) => !w.archived);
  const archived = wallets.filter((w) => w.archived);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">المحافظ</h1>
        <Modal trigger="ضيف محفظة" title="محفظة جديدة">
          <WalletForm />
        </Modal>
      </div>
      {active.length > 0 && <TotalBalance wallets={wallets} />}
      {!active.length && (
        <p className="text-muted">مفيش محافظ. ضيف الكاش أو الحساب الجاري عشان تبدأ تسجل.</p>
      )}
      <SortableWallets
        items={active.map((wallet) => ({
          id: wallet.id,
          name: wallet.name,
          card: (
            <WalletNote wallet={wallet}>
              <WalletTotalSwitch id={wallet.id} name={wallet.name} inTotal={wallet.inTotal} />
              <div className="-mx-2 -mb-3 flex flex-wrap">
                <Modal trigger="ظبط الرصيد" triggerClassName={onNote} triggerLabel={`ظبط رصيد ${wallet.name}`} title={`ظبط رصيد ${wallet.name}`}>
                  <BalanceForm wallet={wallet} />
                </Modal>
                <Modal trigger="تعديل" triggerClassName={onNote} triggerLabel={`تعديل ${wallet.name}`} title="تعديل المحفظة">
                  <WalletForm wallet={wallet} />
                </Modal>
                <Modal trigger="أرشفة" triggerClassName={onNote} triggerLabel={`أرشفة ${wallet.name}`} title={`أرشفة ${wallet.name}`}>
                  <div className="mb-5 space-y-2">
                    <p>
                      هتختفي من القائمة ومن العمليات الجديدة، وعملياتها القديمة هتفضل محفوظة، بس مصاريفها مش هتتحسب في مصاريف الشهور. تقدر ترجعها في أي وقت.
                    </p>
                    {wallet.balance > 0 && (
                      <p>لسه فيها {formatMoney(wallet.balance)}. لو هتستخدمهم، حولهم لمحفظة تانية الأول.</p>
                    )}
                  </div>
                  <ActionForm action={archiveWallet} hidden={{ id: wallet.id }} submit="أرشف المحفظة" />
                </Modal>
              </div>
            </WalletNote>
          ),
        }))}
      />
      {archived.length > 0 && (
        <section aria-labelledby="archived-title">
          <h2 id="archived-title" className="mb-2 text-lg font-semibold">
            المؤرشفة
          </h2>
          <ul className="divide-y divide-line rounded-2xl bg-surface px-4">
            {archived.map((wallet) => (
              <li key={wallet.id} className="flex flex-wrap items-center gap-3 py-2">
                <span className="flex-1 font-medium">{wallet.name}</span>
                <span className="num text-muted">{formatMoney(wallet.balance)}</span>
                <ActionForm
                  action={restoreWallet}
                  hidden={{ id: wallet.id }}
                  submit="رجعها"
                  submitClassName="btn-text"
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
