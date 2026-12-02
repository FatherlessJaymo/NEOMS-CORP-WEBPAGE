# ============================================================
#   Sheet(s) + frame-map CSV -> trimmed, packed atlas(es) + JS metadata
# ============================================================
# The CSV needs: animation, frame_index, x, y, width, height (+ optional anchor_x, anchor_y, sheet).
# -Sheets: one or more same-layout sheets (e.g. costumes) -> one atlas each, all sharing one layout.
# If the CSV has a "sheet" column, frames are read from -SheetDir\<sheet> instead (only one variant).
param(
  [Parameter(Mandatory)] [string] $Map,
  [Parameter(Mandatory)] [string] $Anims,
  [Parameter(Mandatory)] [string[]] $Out,
  [Parameter(Mandatory)] [string] $Js,
  [Parameter(Mandatory)] [string] $Var,
  [Parameter(Mandatory)] [string[]] $Src,
  [string[]] $Sheets = @(),
  [string] $SheetDir = "",
  [string[]] $Names = @("main")
)

Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
public class MapSheet {
  public static int[] Bbox(Bitmap b, int x0, int y0, int w, int h) {
    w = Math.Min(w, b.Width - x0); h = Math.Min(h, b.Height - y0);
    if (w <= 0 || h <= 0) return new int[]{0,0,0,0};
    var d = b.LockBits(new Rectangle(x0,y0,w,h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    var p = new byte[w*4*h];
    for (int y=0;y<h;y++) Marshal.Copy(IntPtr.Add(d.Scan0, y*d.Stride), p, y*w*4, w*4);
    b.UnlockBits(d);
    int a=w,t=h,r=-1,bo=-1;
    for (int y=0;y<h;y++) for (int x=0;x<w;x++) if (p[(y*w+x)*4+3]>4){ if(x<a)a=x; if(x>r)r=x; if(y<t)t=y; if(y>bo)bo=y; }
    if (r<0) return new int[]{0,0,0,0};
    return new int[]{a,t,r,bo};
  }
}
"@

$rows = Import-Csv $Map
$def = Get-Content $Anims -Raw | ConvertFrom-Json
$hasSheetCol = $rows[0].PSObject.Properties.Name -contains "sheet"

# frames each animation uses: key -> csv row
$frames = [ordered]@{}; $animFrames = [ordered]@{}
foreach ($a in $def.PSObject.Properties) {
  $v = $a.Value
  $animRows = @($rows | Where-Object { $_.animation -eq $v.src } | Sort-Object { [int]$_.frame_index })
  if (-not $animRows.Count) { Write-Warning "no frames for $($v.src)"; continue }
  $idx = if ($v.frames) { @($v.frames) } else { 0..($animRows.Count - 1) }
  $keys = @()
  foreach ($i in $idx) {
    $r = $animRows[[int]$i]; $k = "{0}_{1:D2}" -f ($v.src -replace '[^A-Za-z0-9]', ''), [int]$i
    if (-not $frames.Contains($k)) { $frames[$k] = @{ row = $r; anchor = if ($v.anchor) { $v.anchor } else { "map" } } }
    $keys += $k
  }
  $animFrames[$a.Name] = $keys
}

function Open-Sheet($path) { New-Object System.Drawing.Bitmap $path }
function SheetFor($r, $variant) { if ($hasSheetCol) { Join-Path $SheetDir $r.sheet } else { $Sheets[$variant] } }

# pass 1: union trim box over every variant
$variants = if ($hasSheetCol) { 1 } else { $Sheets.Count }
$open = @{}
foreach ($k in $frames.Keys) { $frames[$k].box = @(99999, 99999, -1, -1) }
for ($vi = 0; $vi -lt $variants; $vi++) {
  foreach ($k in $frames.Keys) {
    $r = $frames[$k].row; $p = SheetFor $r $vi
    if (-not $open[$p]) { $open[$p] = Open-Sheet $p }
    $b = [MapSheet]::Bbox($open[$p], [int]$r.x, [int]$r.y, [int]$r.width, [int]$r.height)
    if ($b[2] -lt 0 -or ($b[2] -eq 0 -and $b[3] -eq 0 -and $b[0] -eq 0)) { continue }
    $u = $frames[$k].box
    $frames[$k].box = @([math]::Min($u[0], $b[0]), [math]::Min($u[1], $b[1]), [math]::Max($u[2], $b[2]), [math]::Max($u[3], $b[3]))
  }
}

# layout: one shelf per animation, wrap at 2048
$maxW = 2048; $pad = 2; $x = 0; $y = 0; $shelf = 0; $placed = [ordered]@{}
foreach ($an in $animFrames.Keys) {
  if ($x -gt 0) { $x = 0; $y += $shelf + $pad; $shelf = 0 }
  foreach ($k in $animFrames[$an]) {
    if ($placed.Contains($k)) { continue }
    $f = $frames[$k]; $r = $f.row; $bx = $f.box
    if ($bx[2] -lt 0) { $bx = @(0, 0, 0, 0) }
    $w = $bx[2] - $bx[0] + 1; $h = $bx[3] - $bx[1] + 1
    if ($x + $w -gt $maxW) { $x = 0; $y += $shelf + $pad; $shelf = 0 }
    $ax = switch ($f.anchor) {
      "map"    { [int]$r.anchor_x }
      "bottom" { [int]([int]$r.width / 2) }
      default  { [int]([int]$r.width / 2) }
    }
    $ay = switch ($f.anchor) {
      "map"    { [int]$r.anchor_y }
      "bottom" { [int]$r.height }
      default  { [int]([int]$r.height / 2) }
    }
    $placed[$k] = @($x, $y, $w, $h, ($ax - $bx[0]), ($ay - $bx[1]))
    $x += $w + $pad; if ($h -gt $shelf) { $shelf = $h }
  }
}
$aw = ($placed.Values | ForEach-Object { $_[0] + $_[2] } | Measure-Object -Maximum).Maximum
$ah = $y + $shelf

# pass 2: draw each variant's atlas
for ($vi = 0; $vi -lt $variants; $vi++) {
  $atlas = New-Object System.Drawing.Bitmap ([int]$aw), ([int]$ah), ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($atlas); $g.CompositingMode = 'SourceCopy'; $g.InterpolationMode = 'NearestNeighbor'; $g.PixelOffsetMode = 'Half'
  foreach ($k in $placed.Keys) {
    $f = $frames[$k]; $r = $f.row; $bx = $f.box; $pl = $placed[$k]
    $p = SheetFor $r $vi
    $srcRect = New-Object System.Drawing.Rectangle ([int]$r.x + $bx[0]), ([int]$r.y + $bx[1]), $pl[2], $pl[3]
    $dstRect = New-Object System.Drawing.Rectangle $pl[0], $pl[1], $pl[2], $pl[3]
    $g.DrawImage($open[$p], $dstRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
  }
  $g.Dispose()
  $atlas.Save($Out[$vi], [System.Drawing.Imaging.ImageFormat]::Png); $atlas.Dispose()
}
$open.Values | ForEach-Object { $_.Dispose() }

# metadata
$srcJs = (0..($Src.Count - 1) | ForEach-Object { '"{0}":"{1}"' -f $Names[$_], $Src[$_] }) -join ', '
$fr = ($placed.Keys | ForEach-Object { '"{0}":[{1}]' -f $_, ($placed[$_] -join ',') }) -join ",`n    "
$an = ($def.PSObject.Properties | Where-Object { $animFrames.Contains($_.Name) } | ForEach-Object {
  $v = $_.Value
  '"{0}":{{"frames":[{1}],"fps":{2},"loop":{3},"face":{4}}}' -f $_.Name, (($animFrames[$_.Name] | ForEach-Object { '"' + $_ + '"' }) -join ','),
    $(if ($v.fps) { $v.fps } else { 12 }), $(if ($v.loop) { 'true' } else { 'false' }), $(if ($v.face) { $v.face } else { 1 })
}) -join ",`n    "
@"
/* Generated by tools/sprites/map-atlas.ps1 - frame: [x, y, w, h, anchorX, anchorY] */
window.$Var = {
  src: { $srcJs },
  frames: {
    $fr
  },
  anims: {
    $an
  }
};
"@ | Set-Content -Path $Js -Encoding utf8
"atlas ${aw}x${ah}, $($placed.Count) frames, $variants variant(s)"
