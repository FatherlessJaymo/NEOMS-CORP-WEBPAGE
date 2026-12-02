# ============================================================
#   PMD SHEET -> numbered frames
# ============================================================
param(
  [Parameter(Mandatory)] [string] $Sheet,
  [Parameter(Mandatory)] [string] $Out,
  [int] $MinPixels = 300,
  [int] $MergeGap = 14
)

Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Drawing; using System.Collections.Generic;
public class PmdSlicer {
  public static List<int[]> Run(Bitmap b, int minPx, int gap) {
    int W=b.Width,H=b.Height; var bg=b.GetPixel(0,0);
    bool[,] fg=new bool[W,H];
    for(int y=0;y<H;y++)for(int x=0;x<W;x++){var c=b.GetPixel(x,y);fg[x,y]=Math.Abs(c.R-bg.R)+Math.Abs(c.G-bg.G)+Math.Abs(c.B-bg.B)>30;}
    int[,] lab=new int[W,H]; var boxes=new List<int[]>();
    for(int y=0;y<H;y++)for(int x=0;x<W;x++){ if(!fg[x,y]||lab[x,y]!=0)continue;
      int id=boxes.Count+1; var bx=new int[]{x,y,x,y,0}; var st=new Stack<int>(); st.Push(y*W+x); lab[x,y]=id;
      while(st.Count>0){int p=st.Pop();int px=p%W,py=p/W;bx[4]++;
        if(px<bx[0])bx[0]=px;if(py<bx[1])bx[1]=py;if(px>bx[2])bx[2]=px;if(py>bx[3])bx[3]=py;
        for(int dy=-1;dy<=1;dy++)for(int dx=-1;dx<=1;dx++){int nx=px+dx,ny=py+dy;if(nx<0||ny<0||nx>=W||ny>=H)continue;if(fg[nx,ny]&&lab[nx,ny]==0){lab[nx,ny]=id;st.Push(ny*W+nx);}}}
      boxes.Add(bx);}
    var big=new List<int[]>(); var small=new List<int[]>();
    foreach(var bx in boxes){ if(bx[4]>=minPx) big.Add(bx); else small.Add(bx); }
    foreach(var s in small){ int[] best=null; double bd=1e9; double sx=(s[0]+s[2])/2.0, sy=(s[1]+s[3])/2.0;
      foreach(var g in big){ double dx=Math.Max(0,Math.Max(g[0]-sx,sx-g[2])), dy=Math.Max(0,Math.Max(g[1]-sy,sy-g[3])); double d=dx*dx+dy*dy; if(d<bd){bd=d;best=g;} }
      if(best!=null && bd<=gap*gap){ best[0]=Math.Min(best[0],s[0]);best[1]=Math.Min(best[1],s[1]);best[2]=Math.Max(best[2],s[2]);best[3]=Math.Max(best[3],s[3]); } }
    return big;
  }
}
"@

New-Item -ItemType Directory -Force $Out | Out-Null
$b = New-Object System.Drawing.Bitmap (Resolve-Path $Sheet).Path
$bg = $b.GetPixel(0, 0)
$boxes = [PmdSlicer]::Run($b, $MinPixels, $MergeGap)
$sorted = $boxes | Sort-Object @{ e = { [math]::Floor((($_[1] + $_[3]) / 2) / 64) } }, @{ e = { $_[0] } }
$i = 0
foreach ($bx in $sorted) {
  $w = $bx[2] - $bx[0] + 1; $h = $bx[3] - $bx[1] + 1
  $f = New-Object System.Drawing.Bitmap $w, $h
  for ($y = 0; $y -lt $h; $y++) { for ($x = 0; $x -lt $w; $x++) {
    $c = $b.GetPixel($bx[0] + $x, $bx[1] + $y)
    if (-not ($c.R -eq $bg.R -and $c.G -eq $bg.G -and $c.B -eq $bg.B)) { $f.SetPixel($x, $y, $c) }
  } }
  $f.Save((Join-Path $Out ("{0:D2}.png" -f $i)), [System.Drawing.Imaging.ImageFormat]::Png); $f.Dispose()
  $i++
}
$b.Dispose()
"$i frames -> $Out"
