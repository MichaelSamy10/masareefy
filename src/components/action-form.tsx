"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/actions";
import { useCloseModal } from "./modal";

/**
 * Form that calls a server action. On error it shows the message and keeps what was typed
 * (a plain form action would clear the fields). On success it closes the modal.
 */
export function ActionForm({
  action,
  submit,
  submitClassName = "btn btn-primary w-full",
  hidden,
  children,
  className = "space-y-4",
}: {
  action: (form: FormData) => Promise<ActionResult>;
  submit: string;
  submitClassName?: string;
  hidden?: Record<string, string>;
  children?: React.ReactNode;
  className?: string;
}) {
  const close = useCloseModal();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  return (
    <form
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        const form = new FormData(event.currentTarget);
        startTransition(async () => {
          setError("");
          try {
            const result = await action(form);
            if (result.ok) close();
            else setError(result.error);
          } catch {
            setError("ما قدرناش نوصل للسيرفر. اتأكد من الإنترنت وجرب تاني.");
          }
        });
      }}
    >
      {Object.entries(hidden ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children}
      {error && (
        <p role="alert" className="font-medium text-danger">
          {error}
        </p>
      )}
      <button className={submitClassName} disabled={pending}>
        {pending ? "لحظة..." : submit}
      </button>
    </form>
  );
}
