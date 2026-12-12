// The startup properties of an Access database (AppTitle, StartUpForm...) carried into BaseCraft's startup options (bc_meta options.startup).
import type { StartupOptions } from '../../shared/startup';
import type { ReportLine } from '../../shared/access-import';
import { sameName } from '../../shared/field-types';

/** `props`: the database properties of the export; `forms`: the forms this import saved (`remote` = name in Access).
 *  The patch holds only what the file sets; a line says what was carried, or that the startup form was not imported. */
export function startupFromAccess(props: Record<string, string | boolean> | undefined, forms: { name: string; remote: string }[]): { patch: Partial<StartupOptions>; lines: ReportLine[] } {
  const patch: Partial<StartupOptions> = {}, lines: ReportLine[] = [], carried: string[] = [];
  if (!props) return { patch, lines };
  const text = (k: string) => typeof props[k] === 'string' && props[k] !== '' ? props[k] as string : undefined;
  const flag = (k: string) => typeof props[k] === 'boolean' ? props[k] as boolean : undefined;
  const title = text('AppTitle');
  if (title) { patch.appTitle = title; carried.push('AppTitle'); }
  const form = text('StartUpForm');
  if (form) {
    const f = forms.find((x) => sameName(x.remote, form));
    if (f) { patch.startupForm = f.name; carried.push('StartUpForm'); } else lines.push({ code: 'startupFormMissing', object: form });
  }
  for (const [key, option] of [['StartUpShowDBWindow', 'showNavPane'], ['StartUpShowStatusBar', 'statusBar'], ['AllowFullMenus', 'fullMenus'], ['AllowShortcutMenus', 'shortcutMenus'], ['AllowSpecialKeys', 'specialKeys']] as const) {
    const v = flag(key);
    if (v === false) { patch[option] = false; carried.push(key); } // Access's own defaults are all « yes »: only a « no » is a choice
  }
  if (carried.length) lines.unshift({ code: 'startupCarried', part: carried.join(', ') });
  return { patch, lines };
}
