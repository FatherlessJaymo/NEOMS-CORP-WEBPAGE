# ============================================================
#   Grimm: cut the sheet + fix the frames the auto-split gets wrong
# ============================================================
param([Parameter(Mandatory)] [string] $Out)

$here = Split-Path $MyInvocation.MyCommand.Path
$sheet = Join-Path $here "sheets\grimm-sheet.png"
& (Join-Path $here "boxed-slice.ps1") -Sheet $sheet -Out $Out

function Fix($x, $y, $w, $h, $name) {
  $bmp = [BoxedSheet]::Crop($x, $y, $w, $h)
  $bmp.Save((Join-Path $Out "$name.png"), [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
}
# one wide air-slash frame that got split in two (041 + 042)
Fix 917 1123 263 188 "slash1"
# last slash frame + 2 recover frames packed in one box
$w = [int][math]::Floor(711 / 3); 0..2 | ForEach-Object { Fix (333 + $_ * $w) 1323 $w 193 ("row6_" + $_) }
# strip of 5 fire-bat frames
$w = [int][math]::Floor(642 / 5); 0..4 | ForEach-Object { Fix ($_ * $w) 2071 $w 115 ("bat" + $_) }
# cape-spike row: 10 even boxes across the whole row (auto-split groups them 1+2+3+4)
$fw = (1715 - 2) / 10; 0..9 | ForEach-Object { Fix ([int](2 + $_ * $fw)) 3622 171 216 ("cs" + $_) }
# strip of 3 small Grimmkin bats
$w = [int][math]::Floor(215 / 3); 0..2 | ForEach-Object { Fix ($_ * $w) 4537 $w 86 ("swarm" + $_) }
"fixed frames -> $Out"
