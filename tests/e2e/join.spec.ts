import { expect, test, type Page } from '@playwright/test';

type State = { myId: string; snap?: { timeMs: number; players: { id: string; name: string; pos: { x: number; z: number }; ammo: number }[] } };
const state = (page: Page) => page.evaluate(() => (window as unknown as { __state?: () => State }).__state?.());
async function openPlay(page: Page, path = '/') {
  // software rendering in tests: low graphics keeps the frame rate usable
  await page.addInitScript(() => localStorage.setItem('fps.settings', '{"quality":"low"}'));
  await page.goto(path);
  await page.click('[data-open="play"]');
}
/** Join is the tab that is open at first */
async function openCreate(page: Page) {
  await openPlay(page);
  await page.click('#tabCreate');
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
  await host.click('#tabCreate');
  await host.fill('[data-form="create"] [data-player-name]', 'Hana');
  await host.selectOption('#bots', '');
  await host.click('#create');
  const code = await roomCode(host);
  // the host can copy the invite link from the pause menu
  await host.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await host.click('#share');
  await expect(host.locator('#share')).toHaveText('Link copied');
  expect(await host.evaluate(() => navigator.clipboard.readText())).toMatch(new RegExp(`/r/${code}$`));
  // nobody picks a gun any more: the rifle is in hand at the start
  await expect(host.locator('#weapon')).toHaveText('Assault Rifle', { timeout: 150_000 });

  const guest = await open();
  await guest.fill('[data-form="join"] [data-player-name]', 'Gus');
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
    await expect(guest.locator('.slot.active')).toHaveAttribute('title', name);
  }
  // key 4 takes out a grenade, again takes the other kind; hold Fire and let go to throw it
  for (const name of ['Damage grenade', 'Flash grenade']) {
    await guest.keyboard.press('Digit4');
    await expect(guest.locator('#weapon')).toHaveText(name, { timeout: 150_000 });
  }
  await guest.mouse.down();
  await guest.waitForTimeout(600);
  await guest.mouse.up();
  await expect(guest.locator('#handCount')).toHaveText('2', { timeout: 150_000 });
  await guest.keyboard.press('Digit1');
  await expect(guest.locator('#weapon')).toHaveText('Assault Rifle', { timeout: 150_000 });
  await expect(guest.locator('#tally')).toHaveText('Kills: 0Deaths: 0');

  await host.screenshot({ path: 'test-results/host.png' });
  await guest.screenshot({ path: 'test-results/guest.png' });

  await guest.close();
  await expect.poll(async () => (await player(host, 'Gus')) === undefined, { timeout: 150_000 }).toBe(true);
  expect(errors).toEqual([]);
});

test('a reload is shown until the gun can fire again, and a gun with nothing left says so', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // note each recording the game plays (the made-up noise buffer lasts a full second, the recordings are short)
  await page.addInitScript(() => {
    const heard: number[] = [];
    Object.assign(window, { __heard: heard });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...args: Parameters<typeof start>) {
      if (this.buffer && this.buffer.duration < 0.6) heard.push(this.buffer.duration);
      start.apply(this, args);
    };
  });
  await openCreate(page);
  await page.fill('[data-form="create"] [data-player-name]', 'Hana');
  await page.selectOption('#bots', '');
  await page.click('#create');
  await roomCode(page);
  await expect(page.locator('#healthValue')).toHaveText('100', { timeout: 150_000 });
  await page.click('#resume');
  await expect(page.locator('#menu')).toBeHidden();
  const sign = page.locator('#gunSignText');
  await expect(sign).toBeHidden();
  const cross = page.locator('#cross');
  await expect(cross).toBeVisible();

  // one round gone, then reload by key
  await page.mouse.down();
  await expect(page.locator('#ammoValue')).not.toHaveText('30', { timeout: 150_000 });
  await page.mouse.up();
  await page.keyboard.press('KeyR');
  await expect(sign).toHaveText('Reloading', { timeout: 150_000 });
  // taking up another gun ends it at once
  await page.keyboard.press('Digit3');
  await expect(page.locator('#weapon')).toHaveText('Pistol', { timeout: 150_000 });
  await expect(sign).toBeHidden();
  await page.keyboard.press('Digit1');
  await expect(page.locator('#weapon')).toHaveText('Assault Rifle', { timeout: 150_000 });
  await page.evaluate(() => (window as unknown as { __heard: number[] }).__heard.splice(0));
  await page.keyboard.press('KeyR');
  await expect(sign).toHaveText('Reloading', { timeout: 150_000 });
  await expect(cross).toBeHidden(); // the ring is where the crosshair would be
  await page.screenshot({ path: 'test-results/reloading.png' });
  await expect(sign).toBeHidden({ timeout: 150_000 });
  await expect(cross).toBeVisible();
  await expect(page.locator('#ammoValue')).toHaveText('30');
  // magazine out, magazine in, handle back, handle forward: four different recordings
  const heard = await page.evaluate(() => (window as unknown as { __heard: number[] }).__heard);
  expect(new Set(heard.map((d) => d.toFixed(2))).size).toBeGreaterThanOrEqual(3);
  expect(heard).toHaveLength(4);

  // the trigger held down until every round is spent
  await page.mouse.down();
  await expect(sign).toHaveText('No ammo', { timeout: 300_000 });
  await expect(page.locator('#ammoValue')).toHaveText('0');
  await expect(cross).toBeVisible(); // the word sits below it
  await page.screenshot({ path: 'test-results/no-ammo.png' });
  await page.mouse.up();
  expect(errors).toEqual([]);
});

test('a guest can still join after the host loses the room service for a moment', async ({ browser }) => {
  const host = await (await browser.newContext()).newPage();
  let drop = () => {};
  await host.routeWebSocket(/\/api\/rooms\//, (ws) => {
    const server = ws.connectToServer();
    drop = () => { void server.close(); void ws.close(); };
  });
  await openCreate(host);
  await host.selectOption('#bots', '');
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

test('bots keep the room at 10, and make way for a guest', async ({ browser }) => {
  const host = await (await browser.newContext()).newPage();
  const errors: string[] = [];
  host.on('pageerror', (e) => errors.push(e.message));
  await openCreate(host);
  await expect(host.locator('#bots option')).toHaveText(['Medium', 'High', 'No bots']);
  await expect(host.locator('#bots')).toHaveValue('medium');
  await host.selectOption('#bots', 'high');
  await host.click('#create');
  const code = await roomCode(host);
  const names = async () => (await state(host))?.snap?.players.map((p) => p.name) ?? [];
  const bots = async () => (await names()).filter((n) => n.startsWith('BOT ')).length;
  await expect.poll(bots, { timeout: 150_000 }).toBe(9);
  expect((await names()).length).toBe(10);
  // bots fight each other: each line of the kill list leads with a picture of the gun or grenade
  const kill = host.locator('#kills div').first();
  await expect(kill.locator('img:first-child')).toHaveAttribute('alt', /Rifle|Pistol|grenade/, { timeout: 300_000 });
  await expect(kill).toHaveText(/BOT \w+\s+⌖\s+.+/);
  await host.screenshot({ path: 'test-results/kill-list.png' });

  const guest = await (await browser.newContext()).newPage();
  await openPlay(guest, `/r/${code}`);
  await guest.click('#join');
  await expect.poll(bots, { timeout: 150_000 }).toBe(8);
  expect((await names()).length).toBe(10);
  await guest.close();
  await expect.poll(bots, { timeout: 150_000 }).toBe(9);
  expect(errors).toEqual([]);
});

test('a wrong code gives a clear message, and the name is remembered', async ({ page }) => {
  await openPlay(page);
  await page.fill('[data-form="join"] [data-player-name]', 'Hana');
  await page.fill('#code', 'ZZZZZZ');
  await page.click('#join');
  await expect(page.locator('[data-form="join"] [role="status"]')).toHaveText('No room with that code.');
  await page.reload();
  for (const form of ['join', 'create']) await expect(page.locator(`[data-form="${form}"] [data-player-name]`)).toHaveValue('Hana');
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

test('Join and Create room are two tabs of one panel, with Join open first', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openPlay(page, '/r/abc234');
  const join = page.locator('[data-form="join"]');
  const create = page.locator('[data-form="create"]');
  const tab = (name: string) => page.getByRole('tab', { name });
  // an invite link lands on Join with its code filled in
  await expect(tab('Join room')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#code')).toHaveValue('ABC234');
  await expect(join).toBeVisible();
  await expect(create).toBeHidden();
  // each form has everything it needs, so neither sends the player elsewhere
  await expect(join.locator('[data-player-name], #code, #join')).toHaveCount(3);
  await expect(create.locator('[data-player-name], #map, #minutes, #bots, #create')).toHaveCount(5);
  await expect(page.locator('[data-weapon]')).toHaveCount(0);
  await expect(page.locator('#join')).toHaveClass('primary');
  await expect(page.locator('#create')).toHaveClass('primary');
  // one panel at the left edge, the same size on both tabs
  const box = async (target: string) => (await page.locator(target).boundingBox())!;
  const before = await box('.tabbed');
  expect(before.x).toBeLessThan(150);
  await tab('Create room').click();
  await expect(create).toBeVisible();
  await expect(join).toBeHidden();
  expect(await box('.tabbed')).toEqual(before);
  await expect(page.locator('#create')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('[data-panel="play"] [data-back]')).toBeInViewport({ ratio: 1 });
  // the match length is a slider over 5, 10, 15 and 20, worked by the arrow keys or the pointer
  const minutes = page.locator('#minutes');
  const chosen = page.locator('#minutesChosen');
  await expect(chosen).toHaveText('15 minutes');
  for (const [key, value] of [['ArrowRight', '20'], ['ArrowRight', '20'], ['ArrowLeft', '15'], ['Home', '5'], ['ArrowRight', '10']] as const) {
    await minutes.press(key);
    await expect(minutes).toHaveValue(value);
    await expect(chosen).toHaveText(`${value} minutes`);
  }
  const track = (await minutes.boundingBox())!;
  await page.mouse.click(track.x + track.width * 0.65, track.y + track.height / 2);
  await expect(chosen).toHaveText('15 minutes'); // snaps to the nearest step
  // the name is one choice, shown on both forms, and what was typed stays through a change of tab
  await create.locator('[data-player-name]').fill('Gus');
  await tab('Join room').click();
  await expect(join.locator('[data-player-name]')).toHaveValue('Gus');
  await expect(page.locator('#code')).toHaveValue('ABC234');
  // the keyboard: arrows move along the tabs, and Tab goes from the chosen one into its form
  await tab('Join room').focus();
  await page.keyboard.press('ArrowRight');
  await expect(tab('Create room')).toBeFocused();
  await expect(create).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(tab('Join room')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(join.locator('[data-player-name]')).toBeFocused();
  // Back returns to the menu
  await page.locator('[data-panel="play"] [data-back]').click();
  await expect(page.locator('section[data-panel="main"]')).toBeVisible();
});

test('every menu screen can enter and exit fullscreen, and a match goes back into it', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openPlay(page);
  const full = () => page.evaluate(() => document.fullscreenElement !== null);
  const button = (panel: string) => page.locator(`[data-panel="${panel}"] [data-fullscreen]`);
  await button('play').click();
  await expect(button('play')).toHaveText('Exit fullscreen');
  expect(await full()).toBe(true);
  await page.locator('[data-panel="play"] [data-back]').click();
  await button('main').click();
  await expect(button('main')).toHaveText('Enter fullscreen');
  expect(await full()).toBe(false);

  await page.click('[data-open="play"]');
  await page.click('#tabCreate');
  await page.selectOption('#bots', '');
  await page.click('#create');
  await roomCode(page);
  await button('pause').click();
  await expect(button('pause')).toHaveText('Exit fullscreen');
  await page.click('#resume');
  await expect(page.locator('#menu')).toBeHidden();
  // Esc takes the mouse and fullscreen together
  await page.evaluate(() => { document.exitPointerLock(); return document.exitFullscreen(); });
  await expect(button('pause')).toHaveText('Enter fullscreen');
  await page.waitForTimeout(1500); // the browser will not give the mouse straight back
  await page.click('#resume');
  await expect.poll(full).toBe(true);
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('view');
  expect(errors).toEqual([]);
});

test('the map behind the menu is the one picked, and switching leaves nothing behind', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openCreate(page);
  type Preview = { map?: string; geometries: number; textures: number };
  const preview = () => page.evaluate(() => (window as unknown as { __preview?: () => Preview }).__preview?.());
  const shows = async (id: string) => {
    await expect.poll(async () => (await preview())?.map, { timeout: 300_000 }).toBe(id);
    // wait for it to be drawn, so what it uploaded has been counted
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done())))));
    return (await preview())!;
  };
  await shows('cargo-deck');
  const round = async () => {
    const counts: Preview[] = [];
    for (const id of ['construction-site', 'overgrown-city', 'cargo-deck']) {
      await page.selectOption('#map', id);
      counts.push(await shows(id));
    }
    return counts;
  };
  const first = await round();
  await round();
  const third = await round();
  // what is uploaded depends a little on which way the camera faces; a map left behind would add dozens
  for (const [i, count] of third.entries()) {
    expect(count.geometries).toBeLessThan(first[i]!.geometries + 20);
    expect(count.textures).toBeLessThan(first[i]!.textures + 10);
  }
  // a quick run through the list ends on the last one picked
  for (const id of ['construction-site', 'overgrown-city', 'cargo-deck', 'construction-site']) await page.selectOption('#map', id);
  await shows('construction-site');
  await expect(page.locator('canvas#backdrop')).toHaveCount(1);
  expect(errors).toEqual([]);
});
