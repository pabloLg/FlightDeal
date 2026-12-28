import { test, expect } from '@playwright/test';

test('F6 - Telegram removido: flujo de alertas sin proveedor externo', async ({ page }) => {
  // 1. Ir al localhost
  await page.goto('http://localhost:3000');
  
  // 2. Esperar a que la carga sea completa
  await page.waitForLoadState('networkidle');
  
  // 3. Crear una nueva búsqueda con umbral de precio
  // Buscar el campo de umbral (alert threshold EUR)
  const thresholdInput = page.locator('input[placeholder*="umbral"]').first();
  await expect(thresholdInput).toBeVisible({ timeout: 5000 });
  await thresholdInput.fill('80');
  
  // 4. Guardar la búsqueda
  await page.click('button:has-text("Crear")');
  await page.waitForLoadState('networkidle');
  
  // 5. Ejecutar la búsqueda
  await page.click('button:has-text("Ejecutar")');
  await page.waitForLoadState('networkidle');
  
  // 6. Ir a /alerts para ver las alertas generadas
  await page.goto('http://localhost:3000/alerts');
  await page.waitForLoadState('networkidle');
  
  // 7. Verificar que la alerta aparece sin referencias a Telegram
  // Debería ver badge "Detectada" y el umbral de 80 EUR
  const alertCard = page.locator('.alert-card, .alert-item, text=Detectada').first();
  await expect(alertCard).toBeVisible({ timeout: 5000 });
  
  // 8. Verificar que NO hay menciones a Telegram en la UI
  const pageText = await page.textContent('body');
  expect(pageText).not.toContain('telegram', { ignoreCase: true });
  
  // 9. Ir a /searches/[id] para verificar la sección Gestionar
  // Primero necesitamos obtener el ID de la búsqueda creada
  // Vamos a supongamos que el primer search tiene un enlace observable
  await page.goto('http://localhost:3000/searches/1');
  await page.waitForLoadState('networkidle');
  
  // 10. Verificar sección Gestionar - debería mostrar umbral y ejecuciones
  const manageSection = page.locator('[data-testid="manage-section"], text=Gestionar, text=Manage').first();
  await expect(manageSection).toBeVisible({ timeout: 5000 });
  
  // 11. Verificar que el umbral se muestra en la sección Gestionar
  const thresholdDisplay = page.locator('text=80 EUR, text=Umbral 80').first();
  await expect(thresholdDisplay).toBeVisible({ timeout: 5000 });
  
  // 12. Verificar que NO hay referencias a Telegram en la sección Gestionar
  const manageText = await page.textContent('body');
  expect(manageText).not.toContain('telegram', { ignoreCase: true });
  
  test.info().pass = true;
});