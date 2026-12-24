// A continuous form of columns (a subform or a list), in the style of the kit: cols = [[caption, controlSource, widthCm, props?]].
// The form is as wide as its last column (no gap after it): a subform frame sized to the columns then shows no horizontal scroll bar.
export function listForm(k, name, description, source, cols, props = {}) {
  const S = k.S;
  let x = 0.2;
  const heads = [], cells = [];
  cols.forEach(([caption, src, w, p = {}], i) => {
    heads.push(k.label(`hdr${i}`, x, 0.15, w, caption, { FontWeight: 'bold', ...(p.TextAlign ? { TextAlign: p.TextAlign } : {}) }));
    cells.push(k.text(`txt${i}_${src.replace(/[^A-Za-z0-9]/g, '').slice(0, 24)}`, src, x, 0.08, w, 0.62, p));
    x += w + 0.2;
  });
  const detail = k.detail(0.8, cells, S.panel);
  detail.props.AlternateBackColor = S.page;
  return { op: 'form.create', name, layout: 'doc', description, doc: k.formDoc(source, x - 0.2, [k.header(0.9, heads), detail], { DefaultView: 'continuous', NavigationButtons: false, ...props }) };
}
