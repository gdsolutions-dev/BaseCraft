// File › Open › Recent: the files grouped as Access does (pinned, then by modification date), and the folders tab.
export type RecentGroupId = 'pinned' | 'today' | 'yesterday' | 'thisWeek' | 'lastWeek' | 'older';
export interface RecentFile { path: string; mtime: number | null }

const day = (ms: number) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d; };
const at = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x.getTime(); };

/** Pinned files first (in the pinned order), the others by day: today, yesterday, earlier this week, last week, older (a file with no time, gone, is older).
 *  Inside a group, the newest first. `weekStart`: 0 Sunday, 1 Monday. Empty groups are left out. */
export function groupRecent(files: readonly RecentFile[], pinned: readonly string[], now: Date, weekStart = 1): { id: RecentGroupId; files: RecentFile[] }[] {
  const today = day(now.getTime()), yesterday = at(today, -1);
  const thisWeek = at(today, -((today.getDay() - weekStart + 7) % 7)), lastWeek = at(new Date(thisWeek), -7);
  const out = new Map<RecentGroupId, RecentFile[]>();
  const put = (id: RecentGroupId, f: RecentFile) => out.set(id, [...(out.get(id) ?? []), f]);
  for (const f of files) {
    if (pinned.includes(f.path)) { put('pinned', f); continue; }
    const t = f.mtime;
    put(t === null ? 'older' : t >= today.getTime() ? 'today' : t >= yesterday ? 'yesterday' : t >= thisWeek ? 'thisWeek' : t >= lastWeek ? 'lastWeek' : 'older', f);
  }
  const newest = (a: RecentFile, b: RecentFile) => (b.mtime ?? -1) - (a.mtime ?? -1);
  const order: RecentGroupId[] = ['pinned', 'today', 'yesterday', 'thisWeek', 'lastWeek', 'older'];
  return order.filter((id) => out.has(id)).map((id) => ({ id, files: id === 'pinned' ? out.get(id)!.sort((a, b) => pinned.indexOf(a.path) - pinned.indexOf(b.path)) : out.get(id)!.sort(newest) }));
}

/** The distinct parent folders of the files, in the order they first appear. */
export function folderList(paths: readonly string[]): string[] {
  const dirs = paths.map((p) => {
    const i = Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\'));
    const d = i < 0 ? '' : p.slice(0, i);
    return i === 0 || d.endsWith(':') ? p.slice(0, i + 1) : d;   // a file at a root keeps its root (« / », « C:\ »)
  });
  return [...new Set(dirs.filter((d) => d !== ''))];
}
