# ============================================================
#   Numbered contact sheet of sliced frames
# ============================================================
param(
  [Parameter(Mandatory)] [string] $Frames,
  [string] $Out = (Join-Path $Frames "_contact.png"),
  [int] $Columns = 10,
  [int] $Scale = 2
)

Add-Type -AssemblyName System.Drawing
$files = Get-ChildItem $Frames -Filter "??.png" | Sort-Object Name
$cw = 95; $ch = 80; $rows = [math]::Ceiling($files.Count / $Columns)
$sheet = New-Object System.Drawing.Bitmap ([int]($cw * $Columns * $Scale)), ([int]($ch * $rows * $Scale))
$g = [System.Drawing.Graphics]::FromImage($sheet)
$g.InterpolationMode = 'NearestNeighbor'; $g.PixelOffsetMode = 'Half'
$g.Clear([System.Drawing.Color]::FromArgb(40, 40, 48))
$font = New-Object System.Drawing.Font "Arial", (7 * $Scale), ([System.Drawing.FontStyle]::Bold)
$i = 0
foreach ($f in $files) {
  $im = [System.Drawing.Image]::FromFile($f.FullName)
  $cx = ($i % $Columns) * $cw * $Scale; $cy = [math]::Floor($i / $Columns) * $ch * $Scale
  $g.DrawRectangle([System.Drawing.Pens]::Gray, $cx, $cy, $cw * $Scale - 1, $ch * $Scale - 1)
  $g.DrawImage($im, $cx + 4, $cy + 10 * $Scale, $im.Width * $Scale, $im.Height * $Scale)
  $g.DrawString($f.BaseName, $font, [System.Drawing.Brushes]::Yellow, $cx + 2, $cy + 1)
  $im.Dispose(); $i++
}
$sheet.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png); $sheet.Dispose()
"contact sheet -> $Out"
