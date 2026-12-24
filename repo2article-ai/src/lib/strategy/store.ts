/**
 * Content Strategy Planner Store (globalThis-backed).
 */

import type {
  ContentStrategyItem,
  StrategyPriority,
  StrategyStage,
} from "../types";
import { generateId } from "../utils";

const globalForStrategy = globalThis as typeof globalThis & {
  __repo2articleStrategy?: Map<string, ContentStrategyItem>;
};
const items =
  globalForStrategy.__repo2articleStrategy ?? new Map<string, ContentStrategyItem>();
globalForStrategy.__repo2articleStrategy = items;

export function listStrategyItems(): ContentStrategyItem[] {
  const priorityOrder: Record<StrategyPriority, number> = {
    high: 3,
    medium: 2,
    low: 1,
  };
  return Array.from(items.values()).sort((a, b) => {
    const pDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
    if (pDiff !== 0) return pDiff;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

export function getStrategyItem(id: string): ContentStrategyItem | undefined {
  return items.get(id);
}

export function createStrategyItem(
  input: Omit<ContentStrategyItem, "id" | "createdAt" | "updatedAt">
): ContentStrategyItem {
  // Deduplicate if the same opportunity is already in the roadmap
  if (input.opportunityId) {
    const existing = Array.from(items.values()).find(
      (i) => i.opportunityId === input.opportunityId
    );
    if (existing) return existing;
  }
  const now = new Date().toISOString();
  const item: ContentStrategyItem = {
    ...input,
    id: generateId(),
    createdAt: now,
    updatedAt: now,
  };
  items.set(item.id, item);
  return item;
}

export function updateStrategyItem(
  id: string,
  patch: Partial<Pick<ContentStrategyItem, "stage" | "priority" | "targetDate" | "notes" | "draftId" | "title">>
): ContentStrategyItem | null {
  const existing = items.get(id);
  if (!existing) return null;
  const updated: ContentStrategyItem = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  items.set(id, updated);
  return updated;
}

export function deleteStrategyItem(id: string): boolean {
  return items.delete(id);
}

export function getStrategySummary(): Record<StrategyStage, number> {
  const summary: Record<StrategyStage, number> = {
    backlog: 0,
    planned: 0,
    drafting: 0,
    review: 0,
    published: 0,
  };
  for (const item of Array.from(items.values())) {
    summary[item.stage] = (summary[item.stage] || 0) + 1;
  }
  return summary;
}
