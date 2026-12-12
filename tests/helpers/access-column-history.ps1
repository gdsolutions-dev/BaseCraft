# The Append Only oracle, in a hidden Microsoft Access this script starts (and ends by its process id).
#   -Mode write : makes <Path> (table T, Append Only memo Remarks), writes the versions of the test (rows 1 and 2), and puts into <Out> (UTF-8, no BOM) a JSON
#                 object {"h1": ColumnHistory of row 1, "h2": of row 2,}.
#   -Mode format: <Times> is a JSON array of 'yyyy-MM-dd HH:mm:ss'; <Out> gets the array of Format(<time>, "General Date") as Access prints them.
param([string]$Mode, [string]$Path = '', [string]$Out, [string]$Times = '')
$ErrorActionPreference = 'Stop'
Add-Type -Namespace Win -Name U -MemberDefinition @'
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr h, out uint pid);
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool ShowWindow(System.IntPtr h, int cmd);
'@
$clsid = [string](Get-ItemProperty 'Registry::HKEY_CLASSES_ROOT\Access.Application\CLSID').'(default)'
$exe = [string](Get-ItemProperty "Registry::HKEY_CLASSES_ROOT\CLSID\$clsid\LocalServer32").'(default)' -replace '(?i)^\s*"?(.*?\.exe).*$', '$1'
$si = New-Object Diagnostics.ProcessStartInfo($exe, '-Embedding'); $si.UseShellExecute = $false; $si.WindowStyle = 'Hidden'
$started = [Diagnostics.Process]::Start($si)
Write-Output "started $($started.Id)"
Start-Sleep -Seconds 3
$app = $null
function Hide { $app.Visible = $false; try { $app.UserControl = $false } catch {}; [void][Win.U]::ShowWindow([IntPtr]$app.hWndAccessApp(), 0) }
try {
  $mine = $false
  for ($i = 0; $i -lt 30 -and -not $mine; $i++) {
    $app = New-Object -ComObject Access.Application
    [uint32]$p = 0; [void][Win.U]::GetWindowThreadProcessId([IntPtr]$app.hWndAccessApp(), [ref]$p)
    if ($p -eq $started.Id) { $mine = $true } else { [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($app); $app = $null; Start-Sleep -Milliseconds 700 }
  }
  if (-not $mine) { throw 'not our Access' }
  Hide
  $utf8 = New-Object Text.UTF8Encoding($false)
  if ($Mode -eq 'format') {
    $in = ConvertFrom-Json -InputObject ([IO.File]::ReadAllText($Times, $utf8))
    $res = @($in | ForEach-Object { [string]$app.Eval("Format(CDate('$_'), 'General Date')") })
    [IO.File]::WriteAllText($Out, (ConvertTo-Json -InputObject $res -Compress), $utf8)
  } else {
    if (Test-Path $Path) { Remove-Item $Path -Force }
    $app.NewCurrentDatabase($Path)
    Hide
    $db = $app.CurrentDb()
    $db.Execute('CREATE TABLE T (ID COUNTER PRIMARY KEY, Remarks MEMO)')
    $db.TableDefs.Refresh()
    $db.TableDefs.Item('T').Fields.Item('Remarks').AppendOnly = $true
    $e = [string][char]0xE9 + [char]0x20AC
    $values = @('first', 'second', "line one $e`r`nline two", '', 'second')
    $rs = $db.OpenRecordset('SELECT * FROM T ORDER BY ID', 2)
    $rs.AddNew(); $rs.Fields.Item('Remarks').Value = $values[0]; $rs.Update()
    $rs.AddNew(); $rs.Update()   # row 2: no value, no version
    foreach ($v in $values[1..4]) {
      Start-Sleep -Milliseconds 1100   # the versions get different seconds
      $rs.MoveFirst(); $rs.Edit(); $rs.Fields.Item('Remarks').Value = $v; $rs.Update()
    }
    $rs.Close()
    $res = [ordered]@{
      h1 = [string]$app.Eval("ColumnHistory('T','Remarks','[ID]=1')")
      h2 = [string]$app.Eval("ColumnHistory('T','Remarks','[ID]=2')")
    }
    [IO.File]::WriteAllText($Out, (ConvertTo-Json -InputObject $res -Compress), $utf8)
  }
} finally {
  try { $app.CloseCurrentDatabase() } catch {}
  try { $app.Quit(2) } catch {}
  $app = $null
  try { if (-not $started.WaitForExit(15000)) { $started.Kill() } } catch {}
}
