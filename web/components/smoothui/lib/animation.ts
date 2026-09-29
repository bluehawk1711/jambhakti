import type { Transition } from "motion/react";

/** Near-instant transition for show/hide of floating layers. */
export const DURATION_INSTANT: Transition = { duration: 0.12, ease: "easeOut" };

/** Shared spring for selection indicators, list items and layout motion. */
export const SPRING_DEFAULT: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 34,
  mass: 0.9,
};
