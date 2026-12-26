import { expect, test, type Page } from '@playwright/test';

type State = { myId: string; snap?: { timeMs: number; players: { id: string; name: string; pos: { x: number; z: number }; ammo: number }[] } };
const state = (page: Page) => page.evaluate(() => (window as unknown as { __state?: () => State }).__state?.());
async function openPlay(page: Page, path = '/') {
  // software rendering in tests: low graphics keeps the frame rate usable
  await page.addInitScript(() => localStorage.setItem('fps.settings', '{"quality":"low"}'));
  await page.goto(path);
  await page.click('[data-open="play"]');
}
const roomCode = async (host: Page) => {
  await expect(host.locator('#room')).toContainText('Room ', { timeout: 150_000 });
  return (await host.locator('#room').textContent())!.match(/Room ([A-Z2-9]{6})/)![1]!;
};
const player = async (page: Page, name: string) => (await state(page))?.snap?.players.find((p) => p.name === name);

// pages left open by an earlier test keep running a match and starve the next one
test.afterEach(async ({ browser }) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
});

test('host creates a room, a guest joins by code and moves', async ({ browser }) => {
  const errors: string[] = [];
  const open = async () => {
    const page = await (await browser.newContext()).newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await openPlay(page);
    return page;
  };
  const host = await open();
  await host.fill('#name', 'Hana');
  await host.click('[data-weapon="sniper"]');
  await host.click('#create');
  const code = await roomCode(host);
  // the weapon picked on the Play screen is in hand at the start
  await expect(host.locator('#weapon')).toHaveText('Sniper Rifle', { timeout: 150_000 });

  const guest = await open();
  await guest.fill('#name', 'Gus');
  await guest.fill('#code', code);
  await guest.click('#join');
  await expect.poll(async () => (await player(host, 'Gus')) !== undefined, { timeout: 150_000 }).toBe(true);
  await expect(guest.locator('#healthValue')).toHaveText('100', { timeout: 150_000 });

  const before = (await player(host, 'Gus'))!.pos;
  const walked = async () => {
    const now = (await player(host, 'Gus'))!.pos;
    return Math.hypot(now.x - before.x, now.z - before.z);
  };
  // keys only move the player once the game has the mouse
  await guest.click('#resume');
  await expect(guest.locator('#menu')).toBeHidden();
  // held until the player has moved: software rendering makes the pace uneven
  await guest.keyboard.down('KeyW');
  await expect.poll(walked, { timeout: 150_000 }).toBeGreaterThan(2);
  await guest.keyboard.up('KeyW');

  // aiming at the other player and firing uses up ammo and is reported to both
  await guest.mouse.down();
  await guest.waitForTimeout(600);
  await guest.mouse.up();
  await expect.poll(async () => (await player(host, 'Gus'))!.ammo, { timeout: 150_000 }).toBeLessThan(30);
  // holding Q scopes, a quick tap still fires, and letting go leaves the scope
  const beforeTap = (await player(host, 'Gus'))!.ammo;
  await guest.keyboard.down('KeyQ');
  await expect(guest.locator('#cross')).toBeHidden({ timeout: 150_000 });
  await guest.mouse.click(640, 360);
  await expect.poll(async () => (await player(host, 'Gus'))!.ammo, { timeout: 150_000 }).toBeLessThan(beforeTap);
  await expect(guest.locator('#cross')).toBeHidden({ timeout: 150_000 });
  await guest.keyboard.up('KeyQ');
  await expect(guest.locator('#cross')).toBeVisible({ timeout: 150_000 });
  // all three weapons are carried, one number key each
  for (const [key, name] of [['Digit2', 'Sniper Rifle'], ['Digit3', 'Pistol'], ['Digit1', 'Assault Rifle']] as const) {
    await guest.keyboard.press(key);
    await expect(guest.locator('#weapon')).toHaveText(name, { timeout: 150_000 });
  }

  await host.screenshot({ path: 'test-results/host.png' });
  await guest.screenshot({ path: 'test-results/guest.png' });

  await guest.close();
  await expect.poll(async () => (await player(host, 'Gus')) === undefined, { timeout: 150_000 }).toBe(true);
  expect(errors).toEqual([]);
});

test('a guest can still join after the host loses the room service for a moment', async ({ browser }) => {
  const host = await (await browser.newContext()).newPage();
  let drop = () => {};
  await host.routeWebSocket(/\/api\/rooms\//, (ws) => {
    const server = ws.connectToServer();
    drop = () => { void server.close(); void ws.close(); };
  });
  await openPlay(host);
  await host.click('#create');
  const code = await roomCode(host);
  await host.waitForTimeout(1000);
  drop();
  await host.waitForTimeout(4000);

  const guest = await (await browser.newContext()).newPage();
  await openPlay(guest, `/r/${code}`);
  await guest.click('#join');
  await expect(guest.locator('#healthValue')).toHaveText('100', { timeout: 150_000 });
});

test('a wrong code gives a clear message', async ({ page }) => {
  await openPlay(page);
  await page.fill('#code', 'ZZZZZZ');
  await page.click('#join');
  await expect(page.locator('#status')).toHaveText('No room with that code.');
});

test('a changed key is shown, saved, and still there after a reload', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Office Strike');
  await expect(page.locator('.brand')).toHaveText('OFFICE STRIKE');
  await page.click('[data-open="controls"]');
  const box = (action: string, slot = 0) => page.locator(`[data-action="${action}"][data-slot="${slot}"]`);
  await expect(box('jump')).toHaveText('Space');
  // every row fits on a small laptop screen, so none is missed
  await page.setViewportSize({ width: 1280, height: 680 });
  await expect(box('scoreboard')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#keyReset')).toBeInViewport({ ratio: 1 });
  // a key already in use changes places
  await box('crouch').click();
  await page.keyboard.press('KeyQ');
  await expect(box('crouch')).toHaveText('Q');
  await expect(box('aim')).toHaveText('C');
  await expect(page.locator('#keyNote')).toContainText('moved here');
  // mouse buttons: click the waiting box with the button wanted
  await box('jump').click();
  await box('jump').click({ button: 'right' });
  await expect(box('jump')).toHaveText('Right click');
  await box('reload').click();
  await box('reload').click();
  await expect(box('reload')).toHaveText('Left click');
  await expect(box('fire')).toHaveText('R');
  await page.reload();
  await page.click('[data-open="controls"]');
  await expect(box('crouch')).toHaveText('Q');
  await expect(box('jump')).toHaveText('Right click');
  await page.click('#keyReset');
  await expect(box('crouch')).toHaveText('C');
  await expect(box('fire')).toHaveText('Left click');
});

test('the Play screen shows Join on the left and Create room on the right, stacked when narrow', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openPlay(page);
  const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
  let [join, create] = [await box('#join'), await box('#create')];
  expect(join.x + join.width).toBeLessThan(create.x);
  await expect(page.locator('#join')).toHaveClass('primary');
  await expect(page.locator('#create')).not.toHaveClass('primary');
  await expect(page.locator('#minutes option')).toHaveText(['5 minutes', '10 minutes', '15 minutes', '20 minutes']);
  await page.setViewportSize({ width: 520, height: 720 });
  [join, create] = [await box('#join'), await box('#create')];
  expect(join.y + join.height).toBeLessThan(create.y);
  // nothing is cut off: the last button can still be reached
  await page.locator('[data-panel="play"] [data-back]').click();
  await expect(page.locator('[data-panel="main"]')).toBeVisible();
});
