import { test, expect, type Page } from '@playwright/test';

async function openDemo(page: Page, path = '/') {
  await page.goto(path);
  await page.getByRole('button', { name: 'Try demo' }).click();
}
const roomName = (page: Page) => page.locator('.room-title .name');

test('shows one room at a time and remembers the choice', async ({ page }) => {
  await openDemo(page);
  await expect(roomName(page)).toHaveText('Living Room');
  await page.getByRole('navigation').getByRole('button', { name: 'Kitchen' }).click();
  await expect(roomName(page)).toHaveText('Kitchen');
  await openDemo(page);
  await expect(roomName(page)).toHaveText('Kitchen');
});

test('a locked device has no room navigation', async ({ page }) => {
  await openDemo(page, '/?lock=office');
  await expect(roomName(page)).toHaveText('Office');
  await expect(page.getByRole('navigation')).toHaveCount(0);
});

test('toggling a light changes its state', async ({ page }) => {
  await openDemo(page);
  await page.getByRole('button', { name: /^Lights/ }).click();
  const light = page.getByRole('switch', { name: 'Toggle Ceiling' });
  const before = await light.getAttribute('aria-checked');
  await light.click();
  await expect(light).toHaveAttribute('aria-checked', before === 'true' ? 'false' : 'true');
});

test('settings lists what each room picked', async ({ page }) => {
  await openDemo(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('What each room picked').click();
  await expect(page.locator('[data-room="kitchen"]')).toContainText('media_player.kitchen_echo');
  await expect(page.locator('[data-room="living"]')).toContainText('Living Room TV (TV)');
  await page.locator('.settings-card').getByRole('button', { name: 'Close' }).click();
  await expect(roomName(page)).toBeVisible();
});

test('the TV guide lists programmes and plays to the room TV', async ({ page }) => {
  const posted: { ChannelIds?: unknown }[] = [];
  const played: string[] = [];
  await page.route('**/config.json', (r) => r.fulfill({ json: { proxy: false, emby: true, plex: false } }));
  await page.route('**/emby/**', (r) => {
    const { pathname, search } = new URL(r.request().url());
    if (pathname === '/emby/Users') return r.fulfill({ json: [{ Id: 'u1' }] });
    if (pathname === '/emby/LiveTv/Channels')
      return r.fulfill({ json: { Items: [{ Id: 'c1', Name: 'One', Number: '101' }] } });
    if (pathname === '/emby/LiveTv/Programs') {
      posted.push(r.request().postDataJSON());
      const at = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
      return r.fulfill({
        json: { Items: [{ Id: 'p1', ChannelId: 'c1', Name: 'News at Now', StartDate: at(-0.5), EndDate: at(1) }] }
      });
    }
    if (pathname === '/emby/Sessions')
      return r.fulfill({
        json: [{ Id: 's1', DeviceId: 'd1', Client: 'Emby for Apple TV', DeviceName: 'Living Room TV', SupportsRemoteControl: true }]
      });
    if (pathname === '/emby/Sessions/s1/Playing') played.push(search);
    return r.fulfill({ status: 204 });
  });

  await openDemo(page);
  await page.getByRole('button', { name: /TV Guide/ }).click();
  await page.getByRole('button', { name: /News at Now/ }).click();
  await expect.poll(() => played.length).toBeGreaterThan(0);
  expect(posted[0].ChannelIds).toBe('c1');
});
