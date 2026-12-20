import { useAppActive, useReduceMotion, useScreenFocused } from '../hooks/useAnimationGates';

/** What decides whether an animation may run: reduced motion, the screen's focus and the app's state. */
export function useAnimationGatesFor(autoplay: boolean) {
  const reduced = useReduceMotion();
  const focused = useScreenFocused();
  const active = useAppActive();
  return { reduced, running: autoplay && !reduced && focused && active };
}
