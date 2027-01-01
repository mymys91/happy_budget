"use client";

import { useActionState, useEffect, useState, useTransition } from "react";

/**
 * Use these instead of React's useActionState / useTransition when calling server actions.
 *
 * With Next 15, a page inside a loading.tsx boundary sometimes never shows the result of a
 * server action: the data is saved, but the form stays on "Saving..." until something else
 * on the page updates. Re-rendering while the action is pending makes React finish the update.
 * Not reproducible on Next 16, so this file can go after that upgrade.
 */
const RETRY_MS = 300;

function useFinishPending(isPending: boolean) {
  const [, rerender] = useState(0);
  useEffect(() => {
    if (!isPending) return;
    const timer = setInterval(() => rerender((n) => n + 1), RETRY_MS);
    return () => clearInterval(timer);
  }, [isPending]);
}

/** useActionState for a form that posts to a server action. */
export function useFormAction<State, Payload>(action: (state: Awaited<State>, payload: Payload) => State | Promise<State>, initialState: Awaited<State>) {
  const result = useActionState<State, Payload>(action, initialState);
  useFinishPending(result[2]);
  return result;
}

/** useTransition for a button that runs a server action or refreshes the page. */
export function useActionTransition() {
  const result = useTransition();
  useFinishPending(result[0]);
  return result;
}
