"use client";
import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";

export type ActionState = { error?: string; ok?: string; at?: number } | undefined;
type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

export function ActionForm({
  action,
  children,
  className = "",
  confirm,
  resetOnSuccess = false,
  inlineMessage = true,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  confirm?: string;
  resetOnSuccess?: boolean;
  inlineMessage?: boolean;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
    if (state?.error && !inlineMessage) alert(state.error);
  }, [state, resetOnSuccess, inlineMessage]);
  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {children}
      {inlineMessage && state?.error && <p className="mt-2 w-full text-sm text-red-300">{state.error}</p>}
      {inlineMessage && state?.ok && <p className="mt-2 w-full text-sm text-emerald-300">{state.ok}</p>}
    </form>
  );
}

export function SubmitButton({ children, className = "btn-primary", pendingText }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? (pendingText ?? "Ukládám…") : children}
    </button>
  );
}
