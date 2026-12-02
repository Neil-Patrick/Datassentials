"use client";

import { createContext, useContext } from "react";

/**
 * What the hero's buttons can ask the tool to do. Provided by DatasetChecker,
 * so the hero reuses the tool's own file input and sample list instead of
 * duplicating them.
 */
export interface ToolActions {
  /** Bring the load panel into view and open the file picker. */
  chooseFile: () => void;
  /** Bring the sample list into view (unfolding it) and focus the first sample. */
  showSamples: () => void;
}

const noop = () => {};

export const ToolActionsContext = createContext<ToolActions>({ chooseFile: noop, showSamples: noop });

export function useToolActions(): ToolActions {
  return useContext(ToolActionsContext);
}

/** Smooth scrolling, unless the visitor asked for reduced motion. */
export function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}
