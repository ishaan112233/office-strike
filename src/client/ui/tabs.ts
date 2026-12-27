/**
 * Tabs: each is a button with `role="tab"` whose `aria-controls` names its panel, and only the chosen
 * panel shows. Arrows, Home and End move between them. A new tab is one button and one panel in the page.
 */
const STEP: Record<string, (at: number, count: number) => number> = {
  ArrowLeft: (at, count) => (at + count - 1) % count,
  ArrowRight: (at, count) => (at + 1) % count,
  Home: () => 0,
  End: (_, count) => count - 1,
};

/** The tab marked `aria-selected="true"` in the page is the one open at first. */
export function createTabs(list: HTMLElement): void {
  const tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];

  function select(chosen: HTMLElement): void {
    for (const tab of tabs) {
      const on = tab === chosen;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1; // Tab goes into the panel, not through every tab
      document.getElementById(tab.getAttribute('aria-controls')!)!.toggleAttribute('data-off', !on);
    }
  }

  for (const tab of tabs) tab.addEventListener('click', () => select(tab));
  list.addEventListener('keydown', (e) => {
    const at = tabs.indexOf(e.target as HTMLElement);
    const step = STEP[e.key];
    if (at < 0 || !step) return;
    e.preventDefault();
    const next = tabs[step(at, tabs.length)]!;
    select(next);
    next.focus();
  });
  select(tabs.find((tab) => tab.getAttribute('aria-selected') === 'true') ?? tabs[0]!);
}
