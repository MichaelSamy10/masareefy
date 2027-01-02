import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { CategoryForm } from "@/components/category-form";
import { Modal } from "@/components/modal";
import { removeCategory } from "@/lib/actions";
import { listCategories } from "@/lib/services/categories";
import { getContext } from "@/lib/session";
import type { FlowKind } from "@/lib/types";

export const metadata: Metadata = { title: "التصنيفات" };

const GROUPS: [FlowKind, string, string][] = [
  ["expense", "المصاريف", "ضيف تصنيف مصروف"],
  ["income", "الدخل", "ضيف تصنيف دخل"],
];

export default async function CategoriesPage() {
  const { db, userId } = await getContext();
  const categories = (await listCategories(db, userId)).filter((c) => !c.archived);

  return (
    <>
      <h1 className="text-3xl font-bold">التصنيفات</h1>
      <div className="grid items-start gap-8 md:grid-cols-2">
        {GROUPS.map(([kind, title, add]) => (
          <section key={kind} aria-label={title}>
            <div className="mb-2 flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">{title}</h2>
              <Modal trigger={add} triggerClassName="btn btn-quiet" title={add}>
                <CategoryForm kind={kind} />
              </Modal>
            </div>
            <ul className="divide-y divide-line rounded-2xl bg-surface px-4">
              {categories
                .filter((c) => c.kind === kind)
                .map((category) => (
                  <li key={category.id} className="flex items-center gap-3 py-1.5">
                    <span aria-hidden className="text-xl">
                      {category.emoji}
                    </span>
                    <span className="min-w-0 flex-1 font-medium wrap-anywhere">
                      {category.name}
                      {!category.counted && (
                        <span className="block text-sm font-normal text-muted">مش محسوب في المصاريف</span>
                      )}
                    </span>
                    <Modal trigger="تعديل" triggerClassName="btn-text" triggerLabel={`تعديل ${category.name}`} title="تعديل التصنيف">
                      <CategoryForm kind={kind} category={category} />
                    </Modal>
                    <Modal trigger="مسح" triggerClassName="btn-text text-danger" triggerLabel={`مسح ${category.name}`} title={`مسح ${category.name}`}>
                      <p className="mb-5">
                        هيختفي من الاختيارات، والعمليات القديمة هتفضل باسمه. لو ضفت تصنيف بنفس الاسم هيرجع تاني.
                      </p>
                      <ActionForm action={removeCategory} hidden={{ id: category.id }} submit="امسح التصنيف" />
                    </Modal>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
