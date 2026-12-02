# ============================================================
#   Numbered frames -> aligned 8-direction sprite atlas
# ============================================================
param(
  [Parameter(Mandatory)] [string] $Frames,
  [Parameter(Mandatory)] [string] $Rows,
  [Parameter(Mandatory)] [string] $Out,
  [switch] $ShinyRedToBlue,
  [int] $Search = 24
)

Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Drawing;
public class PmdAligner {
  public static int[] Best(Bitmap a, Bitmap b, int r) {
    int aw=a.Width, ah=a.Height, bw=b.Width, bh=b.Height;
    var A=new Color[aw,ah]; var B=new Color[bw,bh];
    for(int y=0;y<ah;y++)for(int x=0;x<aw;x++)A[x,y]=a.GetPixel(x,y);
    for(int y=0;y<bh;y++)for(int x=0;x<bw;x++)B[x,y]=b.GetPixel(x,y);
    int cx=(aw-bw)/2, cy=(ah-bh)/2; int best=-1, bdx=cx, bdy=cy;
    for(int dy=cy-r;dy<=cy+r;dy++)for(int dx=cx-r;dx<=cx+r;dx++){
      int s=0;
      for(int y=0;y<bh;y++){int ay=y+dy; if(ay<0||ay>=ah)continue;
        for(int x=0;x<bw;x++){int ax=x+dx; if(ax<0||ax>=aw)continue;
          var p=B[x,y]; var q=A[ax,ay]; if(p.A==0||q.A==0)continue;
          if(Math.Abs(p.R-q.R)+Math.Abs(p.G-q.G)+Math.Abs(p.B-q.B)<40)s++;}}
      if(s>best){best=s;bdx=dx;bdy=dy;}}
    return new int[]{bdx,bdy,best};
  }
}
"@

$rowList = (Get-Content $Rows -Raw | ConvertFrom-Json)
function F($n) { [System.Drawing.Bitmap]::FromFile((Join-Path $Frames ("{0:D2}.png" -f $n))) }

$place = @{}; $minX = 0; $minY = 0; $maxX = 0; $maxY = 0
for ($c = 0; $c -lt 8; $c++) {
  $ref = F $rowList[0][$c]
  for ($r = 0; $r -lt $rowList.Count; $r++) {
    $f = F $rowList[$r][$c]
    if ($r -eq 0) { $o = @(0, 0, 0) } else { $o = [PmdAligner]::Best($ref, $f, $Search) }
    $rx = $o[0] - $ref.Width / 2; $ry = $o[1] - $ref.Height / 2
    $place["$r,$c"] = @($rx, $ry)
    $minX = [math]::Min($minX, $rx); $minY = [math]::Min($minY, $ry)
    $maxX = [math]::Max($maxX, $rx + $f.Width); $maxY = [math]::Max($maxY, $ry + $f.Height)
    $f.Dispose()
  }
  $ref.Dispose()
}
$hw = [int]([math]::Ceiling([math]::Max(-$minX, $maxX)) + 2)
$hh = [int]([math]::Ceiling([math]::Max(-$minY, $maxY)) + 2)
$CW = 2 * $hw; $CH = 2 * $hh

function Build($shiny, $path) {
  $atlas = New-Object System.Drawing.Bitmap ([int]($CW * 8)), ([int]($CH * $rowList.Count))
  for ($r = 0; $r -lt $rowList.Count; $r++) { for ($c = 0; $c -lt 8; $c++) {
    $f = F $rowList[$r][$c]; $pl = $place["$r,$c"]
    $ox = $c * $CW + $hw + [int][math]::Floor($pl[0]); $oy = $r * $CH + $hh + [int][math]::Floor($pl[1])
    for ($y = 0; $y -lt $f.Height; $y++) { for ($x = 0; $x -lt $f.Width; $x++) {
      $p = $f.GetPixel($x, $y); if ($p.A -eq 0) { continue }
      if ($shiny -and $p.R -gt $p.G + 60 -and $p.R -gt $p.B + 60) {
        $p = [System.Drawing.Color]::FromArgb(255, [int]($p.B * 0.6), [int][math]::Min(255, $p.G + $p.R * 0.35), $p.R)
      }
      $atlas.SetPixel($ox + $x, $oy + $y, $p)
    } }
    $f.Dispose()
  } }
  $atlas.Save($path, [System.Drawing.Imaging.ImageFormat]::Png); $atlas.Dispose()
}

Build $false $Out
if ($ShinyRedToBlue) { Build $true ($Out -replace '\.png$', '-shiny.png') }
"atlas $($rowList.Count) rows, cell ${CW}x${CH} -> $Out"
