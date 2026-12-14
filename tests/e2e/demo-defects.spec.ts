// Defects found building the Summit Cycles demo: a Python function as a Default Value, a continuous subform's new row under an
// unsaved master (its combo's After Update), Python's inputbox title, a label wrapping its caption.
import { test, expect, type Page } from '@playwright/test'
import { createTable } from '../../src/main/db/schema'
import { saveObject } from '../../src/main/db/objects'
import type { BasecraftApi } from '../../src/shared/api'
import type { ControlDef, DesignDoc } from '../../src/shared/design/model'
import { f, t } from '../../src/shared/test-fixtures'
import { launchApp, seedBase, seedForm } from './helpers'

const box = (kind: ControlDef['kind'], name: string, left: number, top: number, props: Record<string, unknown> = {}, width = 1500, height = 340): ControlDef =>
  ({ kind, name, left, top, width, height, props })
const form = (source: string | null, controls: ControlDef[], props: Record<string, unknown> = {}, height = 3600): DesignDoc => ({
  formatVersion: '1.0', recordSource: source ? { kind: 'table', name: source } : null, props: { Width: 6000, ...props },
  sections: [{ kind: 'formHeader', height: 0, props: { Visible: false }, controls: [] },
    { kind: 'detail', height, props: {}, controls },
    { kind: 'formFooter', height: 0, props: { Visible: false }, controls: [] }],
})
const SOURCE = `
def next_ref():
    n = 0
    for row in db.open_recordset("SELECT Count(*) AS N FROM Clients"):
        n = row["N"]
    return f"REF{n + 1}"

def picked():
    me.Montant.value = me.Produit.value * 10

def ask():
    me.Reponse.value = inputbox("Your name?", "Who are you")
`
const EXPORTS = ['next_ref', 'picked', 'ask'].map((name) => ({ name, params: [] }))
const base = () => seedBase('demo-defects', (db) => {
  const m = saveObject(db, 'module', 'Dd', { formatVersion: '1.0', source: SOURCE, exports: EXPORTS }, null)
  if (!m.ok) throw new Error(m.reason)
  createTable(db, t('Clients', [f('N', 'autoNumber'), f('Nom', 'shortText'), f('Ref', 'shortText')]))
  createTable(db, t('Commandes', [f('Id', 'autoNumber'), f('Client', 'number', { numberSize: 'longInteger' }), f('Produit', 'number', { numberSize: 'longInteger' }), f('Montant', 'number')]))
  db.exec(`INSERT INTO "Clients"("Nom","Ref") VALUES ('Dupont','REF0')`)
  seedForm(db, 'SubLignes', form('Commandes', [
    box('comboBox', 'Produit', 100, 50, { ControlSource: 'Produit', RowSourceType: 'valueList', RowSource: '1;Roue;2;Selle', ColumnCount: 2, ColumnWidths: '0;1500', BoundColumn: 1, AfterUpdate: '=picked()' }),
    box('textBox', 'Montant', 1800, 50, { ControlSource: 'Montant' })], { DefaultView: 'continuous' }, 500))
  seedForm(db, 'Fiche', form('Clients', [
    box('textBox', 'Nom', 100, 100, { ControlSource: 'Nom' }), box('textBox', 'Ref', 1800, 100, { ControlSource: 'Ref', DefaultValue: 'next_ref()', Locked: true }),
    box('subform', 'Lignes', 100, 700, { SourceObject: 'SubLignes', LinkMasterFields: 'N', LinkChildFields: 'Client' }, 4000, 2000)]))
  seedForm(db, 'Demande', form(null, [box('textBox', 'Reponse', 100, 100), box('commandButton', 'cmdAsk', 100, 600, { Caption: 'Ask', OnClick: '=ask()' })]))
  seedForm(db, 'Etiquettes', form(null, [
    box('label', 'lblLong', 100, 100, { Caption: 'one two three four five six seven eight' }, 1200, 900),
    box('label', 'lblShort', 100, 1200, { Caption: 'one two' }, 1200, 300),
    box('label', 'lblTight', 100, 1700, { Caption: 'one two three four' }, 700, 300)]))
})
const newRecord = (page: Page) => page.getByTestId('form-run').first().locator(':scope > .recnav').getByTestId('nav-new').click()
const open = (page: Page, name: string) => page.getByTestId(`nav-item-form-${name}`).dblclick()
const ctl = (page: Page, n: string) => page.getByTestId(`form-ctl-${n}`)
const rows = (page: Page, table: string) => page.evaluate((tb) => (window as unknown as { basecraft: BasecraftApi }).basecraft.rows.page(tb, { offset: 0, limit: 100 })
  .then((p) => p.rows.map((r) => r.values)), table)

test('a Python function as a control Default Value fills the field of a new record', async () => {
  test.setTimeout(240_000)
  const { app, page } = await launchApp({ args: [base()] })
  try {
    await open(page, 'Fiche')
    await newRecord(page)
    await expect(ctl(page, 'Ref')).toHaveValue('REF2', { timeout: 90_000 })
  } finally { await app.close() }
})

test("a continuous subform offers its new row under an unsaved master; its combo's After Update fires there", async () => {
  test.setTimeout(240_000)
  const { app, page } = await launchApp({ args: [base()] })
  try {
    await open(page, 'Fiche')
    await newRecord(page)
    const sub = page.getByTestId('form-ctl-Lignes')
    await expect(sub.getByTestId('form-row-0')).toBeAttached({ timeout: 90_000 })
    await sub.getByTestId('form-row-0').getByTestId('form-ctl-Produit-toggle').click()
    await page.getByTestId('form-list-Produit').getByRole('option').nth(1).click()
    await expect(sub.getByTestId('form-row-0').getByTestId('form-ctl-Montant')).toHaveValue('20', { timeout: 90_000 })
    await expect.poll(async () => (await rows(page, 'Commandes')).length, { timeout: 30_000 }).toBe(0)
  } finally { await app.close() }
})

test("Python's inputbox shows the title it was given", async () => {
  test.setTimeout(240_000)
  const { app, page } = await launchApp({ args: [base()] })
  try {
    await open(page, 'Demande')
    await ctl(page, 'cmdAsk').click()
    await expect(page.locator('.modal-title')).toHaveText('Who are you', { timeout: 90_000 })
  } finally { await app.close() }
})

test("a label wraps its caption inside its width when tall enough; a one-line label stays one line", async () => {
  const { app, page } = await launchApp({ args: [base()] })
  try {
    await open(page, 'Etiquettes')
    const lines = (n: string) => ctl(page, n).evaluate((el) => {
      const r = document.createRange(); r.selectNodeContents(el)
      return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size
    })
    expect(await lines('lblLong')).toBeGreaterThan(1)
    expect(await lines('lblShort')).toBe(1)
    // a one-line-high label whose caption is too wide stays on one line (clipped), never moving its last word out of sight
    expect(await lines('lblTight')).toBe(1)
    expect(await ctl(page, 'lblTight').evaluate((el) => getComputedStyle(el).whiteSpace)).toBe('pre') // no wrapping; a CR LF still breaks the line
  } finally { await app.close() }
})
