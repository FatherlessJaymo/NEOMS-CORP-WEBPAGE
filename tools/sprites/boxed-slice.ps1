# ============================================================
#   Boxed sheet (frames in boxes on a teal background) -> numbered frames
# ============================================================
param(
  [Parameter(Mandatory)] [string] $Sheet,
  [Parameter(Mandatory)] [string] $Out,
  [int] $MinArea = 1500
)

Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices; using System.Collections.Generic;
public class BoxedSheet {
  public static byte[] px; public static int W, H;
  public static void Load(string path) {
    var b = new Bitmap(path); W=b.Width; H=b.Height;
    var d = b.LockBits(new Rectangle(0,0,W,H), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    px = new byte[W*H*4]; Marshal.Copy(d.Scan0, px, 0, px.Length); b.UnlockBits(d); b.Dispose();
  }
  public static bool Teal(int i){ byte B=px[i*4],G=px[i*4+1],R=px[i*4+2],A=px[i*4+3];
    return A>=100 && R<40 && G>85 && G<145 && B>100 && B<170 && Math.Abs(G-B)<45; }
  public static List<int[]> Groups(int minArea) {
    var lab = new int[W*H]; var res = new List<int[]>(); var st = new Stack<int>();
    for(int s=0;s<W*H;s++){ if(lab[s]!=0||Teal(s)) continue;
      int id=res.Count+1; var bx=new int[]{s%W,s/W,s%W,s/W,0}; lab[s]=id; st.Push(s);
      while(st.Count>0){ int p=st.Pop(); int x=p%W,y=p/W; bx[4]++;
        if(x<bx[0])bx[0]=x; if(y<bx[1])bx[1]=y; if(x>bx[2])bx[2]=x; if(y>bx[3])bx[3]=y;
        if(x>0){int q=p-1; if(lab[q]==0&&!Teal(q)){lab[q]=id;st.Push(q);}}
        if(x<W-1){int q=p+1; if(lab[q]==0&&!Teal(q)){lab[q]=id;st.Push(q);}}
        if(y>0){int q=p-W; if(lab[q]==0&&!Teal(q)){lab[q]=id;st.Push(q);}}
        if(y<H-1){int q=p+W; if(lab[q]==0&&!Teal(q)){lab[q]=id;st.Push(q);}}
      }
      res.Add(bx);
    }
    return res.FindAll(b => b[4] >= minArea);
  }
  // copy a rectangle, dropping transparent and teal-background pixels
  public static Bitmap Crop(int x0, int y0, int w, int h) {
    var b = new Bitmap(w, h, PixelFormat.Format32bppArgb);
    var d = b.LockBits(new Rectangle(0,0,w,h), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
    var o = new byte[w*h*4];
    for (int y=0;y<h;y++) for (int x=0;x<w;x++){ int i=(y0+y)*W+(x0+x), j=(y*w+x)*4;
      if (px[i*4+3]==0 || Teal(i)) continue;
      o[j]=px[i*4]; o[j+1]=px[i*4+1]; o[j+2]=px[i*4+2]; o[j+3]=px[i*4+3]; }
    Marshal.Copy(o, 0, d.Scan0, o.Length); b.UnlockBits(d); return b;
  }
}
"@

$sheetPath = (Resolve-Path $Sheet).Path
[BoxedSheet]::Load($sheetPath)
New-Item -ItemType Directory -Force $Out | Out-Null
$gs = @([BoxedSheet]::Groups($MinArea) | Sort-Object @{ e = { [math]::Round($_[1] / 40) } }, @{ e = { $_[0] } })

# Neighbouring boxes with no gap merge into one group: split by the narrowest box of the same height in that row
$frames = @()
foreach ($g in $gs) {
  $w = $g[2] - $g[0] + 1; $h = $g[3] - $g[1] + 1
  $peers = $gs | Where-Object { [math]::Abs(($_[3] - $_[1] + 1) - $h) -le 3 -and [math]::Abs($_[1] - $g[1]) -le 12 }
  $unit = ($peers | ForEach-Object { $_[2] - $_[0] + 1 } | Measure-Object -Minimum).Minimum
  $n = [math]::Max(1, [math]::Round($w / $unit))
  $fw = $w / $n
  for ($k = 0; $k -lt $n; $k++) { $frames += , @([int]($g[0] + $k * $fw), $g[1], [int][math]::Floor($fw), $h) }
}

$i = 0
$index = foreach ($f in $frames) {
  $bmp = [BoxedSheet]::Crop($f[0], $f[1], $f[2], $f[3])
  $bmp.Save((Join-Path $Out ("{0:D3}.png" -f $i)), [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
  "{0:D3} x={1} y={2} w={3} h={4}" -f $i, $f[0], $f[1], $f[2], $f[3]
  $i++
}
$index | Set-Content (Join-Path $Out "_index.txt")
"$i frames -> $Out"
