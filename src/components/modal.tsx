"use client";

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";

const CloseContext = createContext<() => void>(() => {});
export const useCloseModal = () => useContext(CloseContext);

/** Button that opens a dialog. The content is remounted on each open, so forms start fresh. */
export function Modal({
  trigger,
  triggerClassName = "btn btn-primary",
  triggerLabel,
  title,
  children,
}: {
  trigger: React.ReactNode;
  triggerClassName?: string;
  triggerLabel?: string;
  title: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (open) ref.current?.showModal();
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={triggerClassName}
        aria-label={triggerLabel}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {trigger}
      </button>
      {open && (
        <dialog
          ref={ref}
          aria-labelledby={titleId}
          onClose={() => setOpen(false)}
          className="m-auto max-h-[92dvh] w-[min(30rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl bg-surface p-5 text-start text-ink sm:p-6"
        >
          <div className="mb-5 flex items-center justify-between gap-4">
            <h2 id={titleId} className="text-xl font-semibold">
              {title}
            </h2>
            <button type="button" className="btn-text" onClick={() => ref.current?.close()}>
              إغلاق
            </button>
          </div>
          <CloseContext value={() => ref.current?.close()}>{children}</CloseContext>
        </dialog>
      )}
    </>
  );
}
