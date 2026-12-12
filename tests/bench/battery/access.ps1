# Access side of the query battery (started by run.ts, never by hand). Uses DAO.DBEngine.120 only: no Access.Application, no msaccess.exe, no window.
#   powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File access.ps1 -Dir <work dir> -Queries <queries.json> -Limit <seconds> [-Split]
# <Dir> holds csv\*.csv + csv\schema.ini + schema.json (written by run.ts). The first start builds <Dir>\battery.accdb (text import, primary keys,
# the BaseCraft tables' indexes, the saved queries); a restart after a timeout reuses it. Then it prints {"ready":true,"ace":...} and answers
# one JSON line per query id read on stdin (see run.ts for the four measures).
# -Split: the tables go to <Dir>ack.accdb and battery.accdb is the front-end: a linked table per table (CreateTableDef, Connect ";DATABASE=<back>",
# SourceTableName) and the saved queries; the queries run on the front-end.
# Execution plans: with the registry value below set, ACE appends them to showplan.out in the process's current directory, which is set to <Dir>
# (run.ts copies it to test-results\query-battery-showplan.out). Key (string value JETSHOWPLAN = ON, set from an elevated console, never by this script):
#   HKLM\SOFTWARE\Microsoft\Office\ClickToRun\REGISTRY\MACHINE\Software\Microsoft\Office\16.0\Access Connectivity Engine\Engines\Debug
param([Parameter(Mandatory)][string]$Dir, [Parameter(Mandatory)][string]$Queries, [int]$Limit = 60, [switch]$Split)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $Dir
[Environment]::CurrentDirectory = $Dir
$engine = $null; $db = $null
function Reply($o) { [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress)); [Console]::Out.Flush() }
function Ms($sw) { $sw.Elapsed.TotalMilliseconds }
function Median($a) { $s = @($a | Sort-Object); $s[[math]::Floor($s.Count / 2)] }
try {
  $engine = New-Object -ComObject DAO.DBEngine.120
  $file = Join-Path $Dir 'battery.accdb'; $building = Join-Path $Dir 'building.accdb'; $back = $file; if ($Split) { $back = Join-Path $Dir 'back.accdb' }   # built under another name: a failed build leaves no half base
  $list = Get-Content -LiteralPath $Queries -Raw -Encoding UTF8 | ConvertFrom-Json
  if (-not (Test-Path -LiteralPath $file)) {
    if (Test-Path -LiteralPath $building) { Remove-Item -LiteralPath $building -Force }
    $schema = Get-Content -LiteralPath (Join-Path $Dir 'schema.json') -Raw | ConvertFrom-Json
    $db = $engine.CreateDatabase($building, ';LANGID=0x0409;CP=1252;COUNTRY=0')   # dbLangGeneral
    $csv = Join-Path $Dir 'csv'
    foreach ($t in @($schema)) {
      $n = $t.name
      # ACE refuses a Text source written inside the SQL here (error 3251): a linked text table (types from schema.ini) read by SELECT INTO does the same
      $td = $db.CreateTableDef("lnk_$n"); $td.Connect = "Text;DATABASE=$csv;HDR=YES"; $td.SourceTableName = "$n#csv"; $db.TableDefs.Append($td)
      $db.Execute("SELECT * INTO [$n] FROM [lnk_$n]")
      $db.TableDefs.Delete("lnk_$n")
      $db.Execute("ALTER TABLE [$n] ADD CONSTRAINT [pk_$n] PRIMARY KEY ([ID])")
      foreach ($ix in @($t.indexes)) {
        $u = ''; if ($ix.unique) { $u = 'UNIQUE ' }
        $db.Execute("CREATE ${u}INDEX [ix_${n}_$($ix.field)] ON [$n] ([$($ix.field)])")
      }
      $rs = $db.OpenRecordset("SELECT Count(*) FROM [$n]"); $got = [long]$rs.Fields(0).Value; $rs.Close()
      if ($got -ne $t.rows) { throw "table ${n}: $got rows imported, expected $($t.rows)" }
    }
    if (-not $Split) { foreach ($s in @($list.saved)) { [void]$db.CreateQueryDef($s.name, $s.sql) } }
    $db.Close(); $db = $null
    if (Test-Path -LiteralPath $back) { Remove-Item -LiteralPath $back -Force }
    Move-Item -LiteralPath $building -Destination $back
    if ($Split) {
      $db = $engine.CreateDatabase($building, ';LANGID=0x0409;CP=1252;COUNTRY=0')
      foreach ($t in @($schema)) { $td = $db.CreateTableDef($t.name); $td.Connect = ";DATABASE=$back"; $td.SourceTableName = $t.name; $db.TableDefs.Append($td) }
      foreach ($s in @($list.saved)) { [void]$db.CreateQueryDef($s.name, $s.sql) }
      $db.Close(); $db = $null
      Move-Item -LiteralPath $building -Destination $file
    }
  }
  $db = $engine.OpenDatabase($file, $false, $true)   # not exclusive, read-only
  Reply @{ ready = $true; ace = "$($engine.Version)" }
  while ($true) {
    $item = [Console]::In.ReadLine()
    if ($null -eq $item -or $item.Trim() -eq 'quit') { break }
    $item = $item.Trim()
    try {
      $id = $item -replace '\+sort$', ''
      $q = @($list.queries | Where-Object { $_.id -eq $id })[0]
      $sql = $q.sql
      if ($item.EndsWith('+sort')) {
        $ord = 'ASC'; if ($q.sort.dir -eq 'desc') { $ord = 'DESC' }
        $sql = "SELECT * FROM ($sql) AS [bcx] ORDER BY [$($q.sort.field)] $ord"
      }
      $t = @{ first = @(); count = @(); middle = @(); last = @() }
      $total = 0
      for ($rep = 0; $rep -lt 3; $rep++) {
        $all = [Diagnostics.Stopwatch]::StartNew()
        $sw = [Diagnostics.Stopwatch]::StartNew()
        $rs = $db.OpenRecordset($sql, 2)   # dbOpenDynaset
        try {
          $empty = $rs.EOF   # GetRows moves to EOF on a short result: remember whether it was empty
          if (-not $empty) { [void]$rs.GetRows(100) }
          $t.first += (Ms $sw)
          $sw.Restart()
          if (-not $empty) { $rs.MoveLast(); $total = [long]$rs.RecordCount } else { $total = 0 }
          $t.count += (Ms $sw)
          if ($total -gt 0) {
            $sw.Restart(); $rs.AbsolutePosition = [long][math]::Floor($total / 2); [void]$rs.GetRows(100); $t.middle += (Ms $sw)
            $sw.Restart(); $rs.AbsolutePosition = [long][math]::Max(0, $total - 100); [void]$rs.GetRows(100); $t.last += (Ms $sw)
          } else { $t.middle += 0; $t.last += 0 }
        } finally { $rs.Close() }
        if ($all.Elapsed.TotalSeconds -gt $Limit / 4) { break }   # slow query: fewer repetitions, to answer within the limit
      }
      Reply @{ item = $item; first = (Median $t.first); count = (Median $t.count); middle = (Median $t.middle); last = (Median $t.last); rows = $total; reps = $t.first.Count }
    } catch { Reply @{ item = $item; error = ("$($_.Exception.Message)" -replace '\s+', ' ') } }
  }
} catch {
  Reply @{ fatal = ("$($_.Exception.Message)" -replace '\s+', ' ') }
  exit 1
} finally {
  if ($db) { try { $db.Close() } catch {} ; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($db) }
  if ($engine) { [void][Runtime.InteropServices.Marshal]::ReleaseComObject($engine) }
}
