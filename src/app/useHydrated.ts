import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * False during SSR and hydration, true afterwards. Times are formatted only on
 * the client: the server can't know the viewer's timezone (the container runs
 * in UTC), and even with the same zone, engines disagree on the output ("Sep
 * 24, 2026, 9:29 PM" in Node vs "... at 9:29 PM" in Safari), which fails
 * hydration.
 */
export function useHydrated() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
