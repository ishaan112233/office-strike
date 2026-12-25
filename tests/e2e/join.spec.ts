import { expect, test, type Page } from '@playwright/test';

type State = { myId: string; snap?: { timeMs: number; players: { id: string; name: string; pos: { x: number; z: number }; ammo: number }[] } };
const state = (page: Page) => page.evaluate(() => (window as unknown as { __state?: () => State }).__state?.());
const player = async (page: Page, name: string) => (await state(page))?.snap?.players.find((p) => p.name === name);

test('host creates a room, a guest joins by code and moves', async ({ browser }) => {
  const errors: string[] = [];
  const open = async () => {
    const page = await (await browser.newContext()).newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    return page;
  };
  const host = await open();
  await host.fill('#name', 'Hana');
  await host.click('#create');
  await expect(host.locator('#room')).toContainText('Room ', { timeout: 30_000 });
  const code = (await host.locator('#room').textContent())!.match(/Room ([A-Z2-9]{6})/)![1]!;

  const guest = await open();
  await guest.fill('#name', 'Gus');
  await guest.fill('#code', code);
  await guest.click('#join');
  await expect.poll(async () => (await player(host, 'Gus')) !== undefined, { timeout: 30_000 }).toBe(true);
  await expect(guest.locator('#health')).toContainText('Health 100', { timeout: 30_000 });

  const before = (await player(host, 'Gus'))!.pos;
  await guest.keyboard.down('KeyW');
  await guest.waitForTimeout(1500);
  await guest.keyboard.up('KeyW');
  const after = (await player(host, 'Gus'))!.pos;
  expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(2);

  await host.screenshot({ path: 'test-results/host.png' });
  await guest.screenshot({ path: 'test-results/guest.png' });

  await guest.close();
  await expect.poll(async () => (await player(host, 'Gus')) === undefined, { timeout: 30_000 }).toBe(true);
  expect(errors).toEqual([]);
});

test('a guest can still join after the host loses the room service for a moment', async ({ browser }) => {
  const host = await (await browser.newContext()).newPage();
  let drop = () => {};
  await host.routeWebSocket(/\/api\/rooms\//, (ws) => {
    const server = ws.connectToServer();
    drop = () => { void server.close(); void ws.close(); };
  });
  await host.goto('/');
  await host.click('#create');
  await expect(host.locator('#room')).toContainText('Room ', { timeout: 30_000 });
  const code = (await host.locator('#room').textContent())!.match(/Room ([A-Z2-9]{6})/)![1]!;
  await host.waitForTimeout(1000);
  drop();
  await host.waitForTimeout(4000);

  const guest = await (await browser.newContext()).newPage();
  await guest.goto(`/r/${code}`);
  await guest.click('#join');
  await expect(guest.locator('#health')).toContainText('Health 100', { timeout: 30_000 });
});

test('a wrong code gives a clear message', async ({ page }) => {
  await page.goto('/');
  await page.fill('#code', 'ZZZZZZ');
  await page.click('#join');
  await expect(page.locator('#status')).toHaveText('No room with that code.');
});
