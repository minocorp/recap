import type { RecapData } from "./schema.js";

/** Drops everything the owner hid, so it never reaches a visitor's browser. */
export function redactHiddenFields(recap: RecapData): RecapData {
  const { visibility } = recap;
  const next: RecapData = {
    ...recap,
    tokens: { ...recap.tokens },
    activity: { ...recap.activity },
    breakdown: { ...recap.breakdown },
  };
  if (!visibility.showCost) {
    delete next.tokens.estimatedApiCostUsd;
    delete next.tokens.cacheSavingsUsd;
    next.breakdown.models = recap.breakdown.models.map(({ costUsd: _hidden, ...model }) => model);
  }
  if (!visibility.showHours) delete next.activity.byHour;
  if (!visibility.showFocusAreas) delete next.breakdown.focusAreas;
  return next;
}
