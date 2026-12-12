import { describe, expect, it } from 'vitest';
import { startupFromAccess } from './access-startup';

describe('startupFromAccess', () => {
  const forms = [{ name: 'Liste des projets', remote: 'Liste des projets' }, { name: 'Autre_1', remote: 'Autre' }];
  it('carries the startup form (under the name this import gave it), the title and the « no » choices', () => {
    const r = startupFromAccess({ StartUpForm: 'autre', AppTitle: 'Projets', StartUpShowDBWindow: false, AllowFullMenus: true }, forms);
    expect(r.patch).toEqual({ startupForm: 'Autre_1', appTitle: 'Projets', showNavPane: false });
    expect(r.lines).toEqual([{ code: 'startupCarried', part: 'AppTitle, StartUpForm, StartUpShowDBWindow' }]);
  });
  it('says so when the startup form was not imported', () => {
    expect(startupFromAccess({ StartUpForm: 'Absent' }, forms)).toEqual({ patch: {}, lines: [{ code: 'startupFormMissing', object: 'Absent' }] });
  });
  it('does nothing without properties', () => {
    expect(startupFromAccess(undefined, forms)).toEqual({ patch: {}, lines: [] });
  });
});
