"use client";

import { useOptimistic, useState, useTransition } from "react";
import { setWalletInTotal } from "@/lib/actions";

/** Counts a wallet in the total or leaves it out. Moves at once, and moves back if saving fails. */
export function WalletTotalSwitch({ id, name, inTotal }: {
  id: string;
  name: string;
  inTotal: boolean;
}) {
  const [on, setOn] = useOptimistic(inTotal);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const change = () =>
    startTransition(async () => {
      setOn(!on);
      setError("");
      const form = new FormData();
      form.set("id", id);
      form.set("inTotal", String(!on));
      try {
        const result = await setWalletInTotal(form);
        if (!result.ok) setError(result.error);
      } catch {
        setError("ما قدرناش نوصل للسيرفر. اتأكد من الإنترنت وجرب تاني.");
      }
    });

  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={`احسب ${name} في الإجمالي`}
        disabled={pending}
        onClick={change}
        className="flex min-h-11 w-full items-center justify-between gap-3 outline-white"
      >
        احسبها في الإجمالي
        <span
          aria-hidden
          className={`flex h-6 w-11 rounded-full border-2 border-white p-0.5 transition-colors ${on ? "justify-end bg-white" : "justify-start bg-transparent"}`}
        >
          <span
            className={`size-4 rounded-full ${on ? "bg-[#14262e]" : "bg-white"}`}
          />
        </span>
      </button>
      {error && (
        <p role="alert" className="text-sm font-medium">
          {error}
        </p>
      )}
    </>
  );
}
