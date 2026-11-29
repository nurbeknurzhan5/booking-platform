import { expect, test } from '@playwright/test';
import { OWNER_STATE } from './global-setup';
import { csrfHeader, ownerOrgId } from './owner';

/**
 * Календарь записей на «сегодня» (критика дизайна, круг 1, BLOCKER-1): линия «сейчас» в той же строке сетки
 * не должна выталкивать колонки специалистов в столбцы нулевой ширины. Запись создаёт сам тест на день вперёд,
 * а часы браузера переводятся на этот день — «сегодня» с линией «сейчас» проверяется в любое время суток.
 */
const SLUG = 'demo-salon';
const API = '/api/v1';

test.use({ storageState: OWNER_STATE });

function isoDate(daysAhead: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Almaty' }).format(new Date(Date.now() + daysAhead * 86400_000));
}

test('календарь на сегодня: запись видна блоком шире 100 px, линия «сейчас» на месте', async ({ page }) => {
  const orgId = await ownerOrgId(page);
  const branches = (await (await page.request.get(`${API}/organizations/${orgId}/branches`)).json()) as Array<{ id: string; slug: string }>;
  const branchId = branches.find((b) => b.slug === SLUG)!.id;
  const pub = (await (await page.request.get(`${API}/public/pages/${SLUG}`)).json()) as {
    services: Array<{ id: string; name: string }>;
    specialists: Array<{ id: string; name: string }>;
  };
  const serviceId = pub.services.find((s) => s.name === 'Мужская стрижка')!.id;
  const specialistId = pub.specialists.find((s) => s.name.includes('Болат'))!.id;
  const items = [{ serviceId, specialistId }];
  const headers = await csrfHeader(page);

  const day = isoDate(4);
  const av = await page.request.post(`${API}/organizations/${orgId}/availability`, { headers, data: { branchId, date: day, items } });
  expect(av.status(), await av.text()).toBe(200);
  const { slots } = (await av.json()) as { slots: Array<{ startAt: string }> };
  expect(slots.length, 'у Болата есть свободное время на выбранный день').toBeGreaterThan(0);
  const startAt = slots[Math.floor(slots.length / 2)]!.startAt;

  const name = `Календарь ${String(Date.now() % 100_000).padStart(5, '0')}`;
  const phone = `+7709${String(Date.now() % 10_000_000).padStart(7, '0')}`;
  const created = await page.request.post(`${API}/organizations/${orgId}/appointments`, {
    headers,
    data: { branchId, startAt, items, client: { name, phone }, notifyClient: false },
  });
  expect(created.status(), await created.text()).toBe(201);
  const body = (await created.json()) as { appointment?: { id: string }; id?: string };
  const apptId = body.appointment?.id ?? body.id!;

  try {
    // «Сейчас» — за 30 минут до записи: в браузере этот день становится сегодняшним, линия попадает в сетку.
    await page.clock.setFixedTime(new Date(new Date(startAt).getTime() - 30 * 60_000));
    await page.goto(`/dashboard/${orgId}/appointments`);
    await expect(page.getByRole('heading', { level: 1, name: 'Записи', exact: true })).toBeVisible();

    const block = page.getByRole('button', { name: new RegExp(name) });
    await expect(block).toBeVisible();
    const box = (await block.boundingBox())!;
    expect(box.width, 'блок записи в календаре на сегодня').toBeGreaterThan(100);
    expect(box.height).toBeGreaterThan(20);

    const nowLine = page.getByTestId('cal-now');
    await expect(nowLine).toHaveCount(1);
    const line = (await nowLine.boundingBox())!;
    expect(line.width, 'линия «сейчас» идёт через все колонки').toBeGreaterThan(box.width);
    expect(line.y, 'линия «сейчас» выше блока записи').toBeLessThan(box.y);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, 'страница не прокручивается по горизонтали').toBeLessThanOrEqual(1);
  } finally {
    await page.request.post(`${API}/organizations/${orgId}/appointments/${apptId}/status`, {
      headers,
      data: { status: 'cancelled_by_admin', reason: 'e2e cleanup' },
    });
  }
});
