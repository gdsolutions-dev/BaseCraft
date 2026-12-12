# Measures decision D3 (and two related cases) of the Append Only design in Microsoft Access, hidden, through DAO.
# Usage: powershell -File scripts/measure-append-only.ps1 [-Dir <folder for the temporary .accdb>]
param([string]$Dir = $env:TEMP)
$ErrorActionPreference = 'Stop'
$path = Join-Path $Dir ('append-only-measure-' + [guid]::NewGuid().ToString('N') + '.accdb')
$app = $null; $db = $null
function Show($label, $expr) {
  try { $r = $app.Eval($expr) } catch { Write-Output ('{0}: ERROR {1}' -f $label, $_.Exception.Message); return }
  Write-Output ('{0}: [{1}]' -f $label, ($(if ($null -eq $r) { '<null>' } else { ($r -replace "`r", '\r' -replace "`n", '\n' -replace [char]0xA0, '<NBSP>') })))
}
try {
  $app = New-Object -ComObject Access.Application
  $app.Visible = $false
  $app.NewCurrentDatabase($path)   # .accdb created hidden
  $db = $app.CurrentDb()
  $db.Execute('CREATE TABLE T (ID COUNTER PRIMARY KEY, Remarks MEMO)', 128)
  $db.Execute("INSERT INTO T (Remarks) VALUES ('first')", 128)
  $db.Execute('INSERT INTO T (ID) VALUES (2)', 128)
  $f = $db.TableDefs('T').Fields('Remarks')
  $f.AppendOnly = $true
  Write-Output '--- Q1 (D3): AppendOnly turned on over existing rows, before any edit'
  Show 'row 1 (had a value)' "ColumnHistory('T','Remarks','[ID]=1')"
  Show 'row 2 (no value)   ' "ColumnHistory('T','Remarks','[ID]=2')"
  Write-Output '--- Q2: edit while on, off, edit while off, on again'
  $db.Execute("UPDATE T SET Remarks = 'second' WHERE ID = 1", 128)
  Show 'after edit while on' "ColumnHistory('T','Remarks','[ID]=1')"
  $f = $db.TableDefs('T').Fields('Remarks'); $f.AppendOnly = $false
  Show 'after turning off (the answer or the error Access gives)' "ColumnHistory('T','Remarks','[ID]=1')"
  $db.Execute("UPDATE T SET Remarks = 'while-off' WHERE ID = 1", 128)
  $f = $db.TableDefs('T').Fields('Remarks'); $f.AppendOnly = $true
  Show 'row 2 after on again (never had a version)' "ColumnHistory('T','Remarks','[ID]=2')"
  Show 'row 1 after on again (edited while off: which versions are listed)' "ColumnHistory('T','Remarks','[ID]=1')"
  Write-Output '--- Q3: row inserted while off, field turned on again'
  $f = $db.TableDefs('T').Fields('Remarks'); $f.AppendOnly = $false
  $db.Execute("INSERT INTO T (Remarks) VALUES ('born-off')", 128)
  $f = $db.TableDefs('T').Fields('Remarks'); $f.AppendOnly = $true
  Show 'row 3 (inserted while off)' "ColumnHistory('T','Remarks','[ID]=3')"
} finally {
  if ($db) { try { $db.Close() } catch {} ; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($db) }
  if ($app) { try { $app.Quit() } catch {} ; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($app) }
  [GC]::Collect(); [GC]::WaitForPendingFinalizers()
  Start-Sleep -Milliseconds 500
  Remove-Item -LiteralPath $path, ([IO.Path]::ChangeExtension($path, '.laccdb')) -ErrorAction SilentlyContinue
}
