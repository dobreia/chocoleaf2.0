import { expect, test } from '@playwright/test';

test('inquiry forms require verification and preserve the draft after rejection', async ({ page }) => {
  let configRequests = 0;
  await page.route('**/api/inquiries/captcha', route => {
    configRequests++;
    return route.fulfill({ json: { siteKey: 'browser-test-key' } });
  });
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', route => route.fulfill({
    contentType: 'text/javascript',
    body: `window.turnstile = {
      render(container, options) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Teszt robotellenőrzés';
        button.onclick = () => options.callback('proof-' + options.action);
        container.append(button);
        return 'test-widget';
      },
      remove() {},
      reset() {},
    };`,
  }));
  let submissions = 0;
  await page.route('**/api/inquiries', route => {
    expect(route.request().postDataJSON().captchaToken).toBe('proof-inquiry');
    submissions++;
    if (submissions === 1) return route.fulfill({ status: 400, json: { message: 'A robotellenőrzés lejárt.' } });
    return route.fulfill({ status: 201, json: { message: 'Megkeresésed megérkezett.' } });
  });

  for (const [path, label] of [['/', 'Küldés'], ['/contact', 'Üzenet elküldése']]) {
    await page.goto(path);
    const submit = page.getByRole('button', { name: label, exact: true });
    await expect(submit).toBeDisabled();
    await page.getByRole('button', { name: 'Teszt robotellenőrzés' }).click();
    await expect(submit).toBeEnabled();
  }

  await page.goto('/quote-request');
  await page.getByLabel('Név', { exact: true }).fill('Teszt Vendég');
  await page.getByLabel('Email', { exact: true }).fill('captcha@example.test');
  const message = page.getByRole('textbox', { name: 'Üzenet', exact: true });
  await message.fill('Teszt ajánlatkérés');
  const submit = page.getByRole('button', { name: 'Üzenet elküldése', exact: true });
  const verify = page.getByRole('button', { name: 'Teszt robotellenőrzés' });
  await expect(submit).toBeDisabled();
  await verify.click();
  await submit.click();
  await expect(page.getByRole('alert')).toContainText('A robotellenőrzés lejárt.');
  await expect(submit).toBeDisabled();
  await expect(message).toHaveValue('Teszt ajánlatkérés');
  await verify.click();
  await submit.click();
  await expect(page.getByText('Megkeresésed megérkezett.', { exact: true })).toBeVisible();
  await expect(message).toBeEmpty();
  expect(submissions).toBe(2);
  expect(configRequests).toBe(3);
});
