"use client";

import type { ReactNode } from "react";

/* Staggered page entrance. Use `ref={stagger}` on an element that mounts
   with a new page (a keyed view or tab, or a route template). Every block in
   it gets its order on the page (--i) and every row its order inside its block
   (--r); CSS turns those into animation delays, so the page builds itself
   top to bottom. Blocks that arrive a moment later (data fetched after mount)
   are numbered as their own batch. Rows added later, such as search results,
   are not marked, so they appear at once. */
const BLOCKS = [
  ".cs-pagehead",
  ".cs-detailhead",
  ".cs-tabs",
  ".cs-hero",
  ".cs-stat",
  ".cs-panel",
  ".cs-profile-hero",
  ".cs-profile-stat",
  ".staff-heading",
  ".staff-panel",
  '[data-slot="card"]',
  '[data-slot="tabs-list"]',
].join(",");
const ROWS = [
  "tbody tr",
  ".cs-row",
  ".cs-person",
  ".cs-profile-row",
  ".cs-kv > div",
  ".staff-panel li",
].join(",");
const WATCH_MS = 4000;

function mark(blocks: Element[]) {
  blocks.forEach((block, i) => {
    if (!(block instanceof HTMLElement) || block.dataset.stagger) return;
    block.dataset.stagger = "block";
    block.style.setProperty("--i", String(Math.min(i, 10)));
    block.querySelectorAll(ROWS).forEach((row, j) => {
      if (!(row instanceof HTMLElement) || row.dataset.stagger) return;
      row.dataset.stagger = "row";
      row.style.setProperty("--r", String(Math.min(j, 12)));
    });
  });
}

export function stagger(root: HTMLElement | null) {
  if (!root) return;
  mark([...root.querySelectorAll(BLOCKS)]);
  const watcher = new MutationObserver((changes) => {
    const added: Element[] = [];
    for (const change of changes)
      for (const node of change.addedNodes)
        if (node instanceof HTMLElement) {
          if (node.matches(BLOCKS)) added.push(node);
          added.push(...node.querySelectorAll(BLOCKS));
        }
    if (added.length) mark(added);
  });
  watcher.observe(root, { childList: true, subtree: true });
  const stop = setTimeout(() => watcher.disconnect(), WATCH_MS);
  return () => {
    clearTimeout(stop);
    watcher.disconnect();
  };
}

export function StaggerIn({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className} ref={stagger}>
      {children}
    </div>
  );
}
