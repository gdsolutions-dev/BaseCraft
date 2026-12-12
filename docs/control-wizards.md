# Control wizards

In the form designer, drawing some controls starts a wizard, as in Access. The wizard opens after the control is placed.
The ribbon button **Use Control Wizards** (Form Design, Controls group) turns them on or off; the choice is remembered per user and
is on by default. With it off, a drawn control stays plain. Reports have no control wizards.

Cancel leaves the plain control. Everything a wizard does is part of the drawing: one undo removes the control and the wizard's
settings together, and the form is marked as changed.

## Combo Box and List Box Wizard

Pages: where the values come from, then:

- **Values from a table or query**: Tables / Queries / Both, the fields (the primary key of a table is added first; a table with a composite key has no single key, so no hidden key column is offered), up to four sort
  fields (each ascending or descending), the column widths with « Hide key column ». The result is a `SELECT ... ORDER BY` Row Source
  (names in `[brackets]`), Column Count, Column Widths (`0;...` for a hidden key) and Bound Column 1.
- **Typed values**: the number of columns and a grid; the result is a value-list Row Source.
- **Find a record on my form based on the value I selected** (only when the form is bound): the After Update becomes an embedded
  macro with a `SearchForRecord` action; the control itself is unbound.
- **Remember the value for later use**, or **Store that value in this field** (Control Source).
- The label caption (default `<field>:`).

A combo box gets Limit To List = Yes.

## Command Button Wizard

Pages: a category and an action, the object the action needs (a form, report, macro or query), the text of the button, its name.
The result is the button's Caption, its name, and an embedded On Click macro. The macros are the ones the Access import writes for
buttons made by Access's wizard (same rows, same conversion), including the `OnError` and message guards.

| Category | Actions |
| --- | --- |
| Record Navigation | Go To First, Last, Next, Previous Record; Find Next Record |
| Record Operations | Add New, Delete, Duplicate, Save, Undo, Print Record |
| Form Operations | Close Form, Open Form, Print Current Form, Refresh Form Data, Remove Filter |
| Report Operations | Preview Report, Print Report |
| Application | Quit Application |
| Miscellaneous | Run Macro, Run Query |

Open Form has Access's second page, « Open the form and find specific data to display »: choose a field of this form and a field of the
opened form; the button opens the form on the records whose field equals the value of this form's field (the condition is
`[Field] = [Forms]![ThisForm]![field]`, and the macro engine writes the value as its type needs).

Not offered, because no macro action does what Access's wizard button does: Find Record (it opens the Find dialog), Apply Form
Filter (no action runs the form's own filter), Print a Form (another form), Send Report to File and Auto Dialer (no macro action),
Print Table, Open Page and Edit Form Filter. The button shows text only (no built-in pictures).

## Option Group Wizard

Pages: up to five option labels, the default choice (or none), the value of each option (1, 2, 3 over the labels kept; each value must be
different), remember the value or store it in a field (Control Source), the control type (option buttons, check boxes or toggle
buttons), and the group's caption. The result is the group with its options inside it (each with its label to the right, or the
caption of the toggle button), their Option Value, the group's Default Value and Control Source; the group grows to hold them.
Access's option styles (etched, raised...) are not offered.

The wizard opens once the form's field list is known (it waits at most five seconds). If the fields could not be read (the wait ran
out, or the record source failed to load), the wizard opens without the pages and choices that need them (find a record, remember in a field, link
of Open Form) and says so in one line. If the control is deleted, the drawing undone or any other edit made while the wizard waits, it is
dropped without a word.
