import { test, expect } from '@playwright/test';
import { createTable } from '../../src/main/db/schema';
import { f, t } from '../../src/shared/test-fixtures';
import { launchApp, seedBase } from './helpers';

// A form control's z-index is its rank in the section: past the 50th it painted over the modal (backdrop z-index 50) and took
// its clicks (a 100-field AutoForm: closing it, No and Cancel did nothing). The section keeps its controls' stacking to itself.
test('a form of more than 50 controls stays under the modal: No answers the closing question', async () => {
  const fields = Array.from({ length: 100 }, (_, i) => f(`Champ${String(i + 1).padStart(3, '0')}`, 'shortText'));
  const base = seedBase('form-modal-stacking', (db) => createTable(db, t('Large', fields)));
  const { app, page } = await launchApp({ args: [base], env: { BASECRAFT_REGION: 'fr-FR' } });
  try {
    await page.getByTestId('nav-item-Large').click();
    await page.getByTestId('ribbon-tab-create').click();
    await page.getByTestId('cmd-createForm').click();
    // one column: the 60th field scrolled to the middle of the window, where the dialog opens
    await page.getByTestId('form-ctl-Champ060').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.getByTestId('doc-tab-close-form-Large').click();
    for (const b of ['yes', 'no', 'cancel']) {   // each button is what a click at its centre reaches
      const hit = await page.getByTestId(`modal-btn-${b}`).evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      });
      expect(hit, b).toBe(true);
    }
    await page.getByTestId('modal-btn-no').click();
    await expect(page.getByTestId('doc-tab-form-Large')).toHaveCount(0);
  } finally {
    await app.close();
  }
});
