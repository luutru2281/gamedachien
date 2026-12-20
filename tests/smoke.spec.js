import { test, expect } from '@playwright/test';

const state = page => page.evaluate(() => JSON.parse(window.render_game_to_text()));

test.beforeEach(async ({ page }) =>
{
    page.errors = [];
    page.on('pageerror', err => page.errors.push(err.message));
    page.on('console', msg =>
    {
        if (msg.type() === 'error')
        {
            page.errors.push(msg.text());
        }
    });
});

test('menu hiện ra và vào được thế giới', async ({ page }) =>
{
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.scene?.isActive('Menu'));
    await expect(page.locator('canvas')).toBeVisible();

    // nhập tên có dấu tiếng Việt
    const input = page.getByLabel('Tên nhân vật');

    await input.fill('Tiểu Hiệp');
    await page.keyboard.press('Enter');

    await page.waitForFunction(() => typeof window.render_game_to_text === 'function');
    const s = await state(page);

    expect(s.scene).toBe('World');
    expect(s.name).toBe('Tiểu Hiệp');
    expect(s.level).toBe(1);
    expect(s.alive).toBe(true);
    expect(s.monstersAlive).toBeGreaterThan(30);
    expect(s.bots).toBeGreaterThan(10);
    expect(page.errors).toEqual([]);
});

test('tự động đánh quái kiếm được kinh nghiệm', async ({ page }) =>
{
    // Máy kiểm thử không có GPU nên game chạy chậm hơn nhiều so với máy người chơi.
    test.setTimeout(150000);

    await page.goto('/');
    await page.waitForFunction(() => window.__game?.scene?.isActive('Menu'));
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => typeof window.render_game_to_text === 'function');

    // Bật tự động ngay giữa thành: nhân vật phải tự tìm tới bãi quái.
    await page.locator('canvas').click({ position: { x: 512, y: 300 } });
    await page.keyboard.press('z');
    expect((await state(page)).auto).toBe(true);

    // Chờ nhân vật đi tới bãi quái và hạ được ít nhất một con.
    await page.waitForFunction(() =>
    {
        const s = JSON.parse(window.render_game_to_text());

        return s.exp > 0 || s.level > 1;
    }, null, { timeout: 120000 });

    const s = await state(page);

    expect(s.gold).toBeGreaterThanOrEqual(30);
    expect(page.errors).toEqual([]);
});

test('lưu game và tiếp tục được', async ({ page }) =>
{
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.scene?.isActive('Menu'));
    await page.getByLabel('Tên nhân vật').fill('Lưu Thử');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => typeof window.render_game_to_text === 'function');

    await page.evaluate(() =>
    {
        const w = window.__game.scene.getScene('World');

        w.gainExp(400);
        w.saveGame();
    });
    const before = await state(page);

    expect(before.level).toBeGreaterThan(1);

    await page.reload();
    await page.waitForFunction(() => window.__game?.scene?.isActive('Menu'));
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('gamedachien-save-v1')));

    expect(saved.name).toBe('Lưu Thử');
    expect(saved.level).toBe(before.level);
    expect(page.errors).toEqual([]);
});
