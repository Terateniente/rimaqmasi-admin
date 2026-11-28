import { test, expect } from '@playwright/test';
import { setupMockApi, loginAs } from './helpers/mockApi';

// Las respuestas imitan la forma real de la API (enum en femenino, ejemplos colgando de la palabra).
const matricula = {
  matricula_id: 3,
  usuario_id: 3,
  usuarios_id: 3,
  curso_id: 1,
  cursos_id: 1,
  estado: 'activa',
  fecha_inicio: '2026-11-21T15:00:00.000Z',
  fecha_finalizacion: null,
  progresoCurso: { porcentaje: '0' },
};

test.describe('Matrículas y ejemplos con el contrato real de la API', () => {
  test('muestra el estado, y crea y edita con los nombres que espera la API', async ({ page }) => {
    await setupMockApi(page);
    const sent = [];
    await page.route(/\/api\/v1\/matriculas/, async (route) => {
      const request = route.request();
      if (request.method() !== 'GET') sent.push(request.postDataJSON());
      await route.fulfill({ json: { success: true, data: request.method() === 'GET' ? [matricula] : matricula } });
    });
    await loginAs(page, 'super_admin');
    await page.goto('/academica/matriculas');

    const row = page.getByRole('row', { name: /Kusi Quispe/ });
    await expect(row.getByText('Activa', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: /Nueva Matrícula/ }).click();
    await page.getByRole('button', { name: /Seleccionar estudiante/ }).click();
    await page.getByRole('option', { name: /Kusi Quispe/ }).click();
    await page.getByRole('combobox', { name: 'Curso' }).click();
    await page.getByRole('option', { name: /Quechua Sureño/ }).click();
    await page.getByRole('button', { name: 'Crear Matrícula' }).click();
    await expect.poll(() => sent[0]).toEqual({ usuario_id: 3, curso_id: 1 });

    await page.getByRole('button', { name: 'Editar matrícula de Kusi Quispe' }).click();
    await page.getByLabel(/Fecha de Finalización/).fill('2026-11-28');
    await page.getByRole('button', { name: 'Guardar Cambios' }).click();
    await expect.poll(() => sent[1]).toEqual({ estado: 'activa', fecha_fin: '2026-11-28T12:00:00.000Z' });
  });

  test('lista los ejemplos de cada palabra y permite editarlos', async ({ page }) => {
    await setupMockApi(page);
    await loginAs(page, 'super_admin');
    await page.goto('/diccionario/ejemplos');

    await expect(page.getByText('Aylluywan tiyani.')).toBeVisible();
    await page.getByRole('button', { name: 'Editar ejemplo de Ayllu' }).click();
    await expect(page.getByLabel('Ejemplo de texto')).toHaveValue('Aylluywan tiyani.');
    const request = page.waitForRequest((r) => r.method() === 'PUT' && r.url().includes('/dictionary/examples/1'));
    await page.getByRole('button', { name: 'Guardar' }).click();
    await request;
  });
});
