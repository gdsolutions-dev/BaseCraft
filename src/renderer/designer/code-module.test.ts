import { beforeEach, describe, expect, it, vi } from 'vitest'

const save = vi.fn(async () => ({ ok: true }))
const get = vi.fn()
const list = vi.fn()
vi.mock('../bridge', () => ({ api: { objects: { save: (...a: unknown[]) => (save as (...x: unknown[]) => unknown)(...a), get: (...a: unknown[]) => get(...a), list: (...a: unknown[]) => list(...a) } } }))
vi.mock('../python/python-host', () => ({ pythonHost: () => ({ exports: async () => ({ exports: [] }), state: () => 'off', reset: async () => {} }) }))
vi.mock('../shell/modal-tab', () => ({ shellDispatch: vi.fn() }))

import { ensureCodeBehind, moduleText, registerOpenModule, saveModuleSource } from './code-module'

describe('saveModuleSource', () => {
  beforeEach(() => { save.mockClear(); get.mockReset(); list.mockReset(); list.mockResolvedValue([{ name: 'm' }]) })
  it('rewrites an existing module under its stored name, creates a new one (issue #9: bc:nameExists)', async () => {
    get.mockResolvedValue({ definition: { formatVersion: '1.0', source: 'old', exports: [] } })
    await saveModuleSource('M', 'new')
    expect(save.mock.calls[0]!.slice(0, 2)).toEqual(['module', 'm'])
    expect(save.mock.calls[0]![3]).toBe('m')
    list.mockResolvedValue([])
    await saveModuleSource('M', 'new')
    expect([save.mock.calls[1]![1], save.mock.calls[1]![3]]).toEqual(['M', null])
  })
  it('keeps the stored vba of an existing module', async () => {
    const vba = { text: 'Sub A()\nEnd Sub', source: 'Module1' }
    get.mockResolvedValue({ definition: { formatVersion: '1.0', source: 'old', exports: [], vba } })
    await saveModuleSource('M', 'new')
    expect(save.mock.calls[0]![2]).toEqual({ formatVersion: '1.0', source: 'new', exports: [], vba })
  })
  it('adds no vba to a new module', async () => {
    list.mockResolvedValue([{ name: 'Autre' }])
    get.mockRejectedValue(new Error('bc:notFound'))   // as the real objects.get on a missing object
    await saveModuleSource('M', 'new')
    expect(save.mock.calls[0]![2]).toEqual({ formatVersion: '1.0', source: 'new', exports: [] })
  })
  it('does not save when the read fails (the original VBA must not be lost)', async () => {
    get.mockRejectedValue(new Error('bc:corruptObject'))
    await expect(saveModuleSource('M', 'new')).rejects.toThrow('bc:corruptObject')
    expect(save).not.toHaveBeenCalled()
  })
})

describe('ensureCodeBehind', () => {
  const first = '# Code\n\n\ndef cboProductID_AfterUpdate():\n    pass\n'
  beforeEach(() => { save.mockClear(); get.mockReset(); list.mockReset(); list.mockResolvedValue([{ name: 'Form_F' }]); get.mockResolvedValue({ definition: { formatVersion: '1.0', source: first, exports: [] } }) })
  it('adds a second procedure to the module that exists', async () => {
    const r = await ensureCodeBehind('form', 'F', 'Form_AfterUpdate')
    expect(r).toEqual({ module: 'Form_F', line: 8 })
    expect((save.mock.calls[0]![2] as { source: string }).source).toBe(`${first}\n\ndef Form_AfterUpdate():\n    pass\n`)
    expect(save.mock.calls[0]![3]).toBe('Form_F')
  })
  it('writes in the open editor, over its unsaved text, and stores nothing', async () => {
    let text = `${first}# typed, not saved\n`
    const off = registerOpenModule({ name: () => 'form_f', text: () => text, replace: (s) => { text = s }, save: async () => true })
    try {
      const r = await ensureCodeBehind('form', 'F', 'Form_AfterUpdate')
      expect(text).toContain('# typed, not saved\n\n\ndef Form_AfterUpdate():')
      expect(text.split('\n')[r.line - 1]).toBe('def Form_AfterUpdate():')
      expect(save).not.toHaveBeenCalled()
      expect(await moduleText('Form_F')).toBe(text)
    } finally { off() }
    expect(await moduleText('Form_F')).toBe(first)
  })
})
