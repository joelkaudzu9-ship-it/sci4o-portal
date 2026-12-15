"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";

type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" styles the confirm button red for destructive actions. */
  tone?: "default" | "danger";
};

type Pending = ConfirmOptions & { resolve: (value: boolean) => void };

/**
 * Accessible replacement for window.confirm built on the native <dialog>
 * element (focus trap, Escape to cancel, inert background).
 *
 *   const { confirm, dialog } = useConfirm();
 *   if (!(await confirm({ title: "Remove account?" }))) return;
 *   ...
 *   return <>{dialog}...</>;
 */
export function useConfirm(): {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  dialog: ReactNode;
} {
  const [pending, setPending] = useState<Pending | null>(null);
  const ref = useRef<HTMLDialogElement>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => setPending({ ...options, resolve })),
    [],
  );

  useEffect(() => {
    const element = ref.current;
    if (pending && element && !element.open) element.showModal();
  }, [pending]);

  function settle(value: boolean) {
    pending?.resolve(value);
    ref.current?.close();
    setPending(null);
  }

  const dialog = pending ? (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      aria-describedby={pending.description ? "confirm-description" : undefined}
      onCancel={(event) => {
        event.preventDefault();
        settle(false);
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) settle(false);
      }}
      className="m-auto w-[min(420px,calc(100vw-32px))] rounded-2xl border border-[#e1e8f2] bg-white p-0 text-[#17243B] shadow-[0_30px_80px_rgba(16,38,92,0.28)] backdrop:bg-[#071d3d]/55 backdrop:backdrop-blur-[2px]"
    >
      <div className="p-6">
        <h2 id="confirm-title" className="text-lg font-extrabold tracking-tight text-[#10265C]">
          {pending.title}
        </h2>
        {pending.description && (
          <p id="confirm-description" className="mt-2 text-sm leading-6 text-[#55637a]">
            {pending.description}
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            autoFocus
            onClick={() => settle(false)}
            className="min-h-11 rounded-xl border border-[#d5dcea] bg-white px-5 text-sm font-bold text-[#10265C] transition hover:bg-[#f5f8fd] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1769E8]"
          >
            {pending.cancelLabel ?? "Cancel"}
          </button>
          <button
            type="button"
            onClick={() => settle(true)}
            className={`min-h-11 rounded-xl px-5 text-sm font-bold text-white transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1769E8] ${
              pending.tone === "danger"
                ? "bg-[#c4202e] hover:bg-[#a51b27]"
                : "bg-[#10265C] hover:bg-[#1a3a80]"
            }`}
          >
            {pending.confirmLabel ?? "Confirm"}
          </button>
        </div>
      </div>
    </dialog>
  ) : null;

  return { confirm, dialog };
}
