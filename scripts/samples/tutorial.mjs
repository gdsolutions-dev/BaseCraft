// What every tutorial base (series T) has in common: a Lessons table, the list query, the progress function, the two macros
// that open a lesson's example and solution, and the home form (lesson list at the left, selected lesson at the right).
import { text, long, memo, yes, act, iff } from './lib.mjs';

const OPEN = { form: ['OpenForm', 'FormName'], table: ['OpenTable', 'TableName'], query: ['OpenQuery', 'QueryName'], report: ['OpenReport', 'ReportName'], macro: ['SelectObject', 'ObjectName'] };   // a macro is selected in the Navigation Pane, not run: its lesson is about reading it
// view (optional): how a query or report opens ('design' for an action query, which would otherwise run)
const open = ({ kind, name, view }) => { const [action, arg] = OPEN[kind]; return act(action, { [arg]: name, ...(kind === 'macro' ? { ObjectType: 'macro', InDatabaseWindow: 'yes' } : kind === 'report' ? { View: view ?? 'preview' } : view ? { View: view } : {}) }); };

/** n (names): { table, no, title, explanation, example, exercise, solution, done, form, list, query, module, macroExample, macroSolution }
 *  x (texts): { lessons, lesson, explanation, exercise, object, done, openExample, showSolution, hint, close, progressFmt, desc, homeTitle, homeSub }
 *  lessons: [{ title, explanation, exercise, example: {kind, name}, solution: {kind, name} }], numbered from 1.
 *  Returns { ops: Lessons table, rows, list query, Python module, macros; home: the form.create op (add it after every object it opens) }. */
const J = JSON.stringify;
export function tutorial(k, n, x, lessons) {
  const ops = [
    { op: 'table.create', name: n.table, description: x.desc, fields: [long(n.no, { primaryKey: true }), text(n.title, 100, { required: true }), memo(n.explanation),
      text(n.example, 64), memo(n.exercise), text(n.solution, 64), yes(n.done, { defaultValue: 'False' })] },
    { op: 'rows.insert', table: n.table, rows: lessons.map((l, i) => ({ [n.no]: i + 1, [n.title]: l.title, [n.explanation]: l.explanation, [n.example]: l.example.name, [n.exercise]: l.exercise, [n.solution]: l.solution.name, [n.done]: false })) },
    { op: 'query.create', name: n.query, description: x.lessons, sql: `SELECT [${n.no}], [${n.title}], IIf([${n.done}], "✓", "") AS Mark FROM [${n.table}] ORDER BY [${n.no}]` },
    { op: 'module.create', name: n.module, description: x.progressDesc, code: `${J(x.progressDesc)}


def progress_text():
    """Number of lessons done, as text: used by the home form."""
    rows = list(db.open_recordset(${J(`SELECT ${n.done} FROM ${n.table}`)}))
    done = sum(1 for row in rows if row[${J(n.done)}])
    return ${J(x.progressFmt)}.format(done=done, total=len(rows))
` },
  ];
  const branches = (key) => lessons.map((l, i) => ({ cond: `[${n.no}] = ${i + 1}`, items: [open(l[key])] }));
  ops.push({ op: 'macro.create', name: n.macroExample, description: x.openExample, items: [iff(branches('example'))] },
    { op: 'macro.create', name: n.macroSolution, description: x.showSolution, items: [iff(branches('solution'))] });
  const home = k.tutorialHome({ form: n.form, list: n.list, title: x.homeTitle, sub: x.homeSub, description: x.homeSub, progress: '=progress_text()', listQuery: `SELECT [${n.no}], [${n.title}], Mark FROM [${n.query}]`,
    table: n, texts: x, openExample: n.macroExample, showSolution: n.macroSolution });
  return { ops, home };
}
