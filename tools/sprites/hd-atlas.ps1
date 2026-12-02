# ============================================================
#   HD frames -> packed atlas + JS metadata (head-aligned)
# ============================================================
param(
  [Parameter(Mandatory)] [string] $Frames,
  [Parameter(Mandatory)] [string] $Anims,
  [Parameter(Mandatory)] [string] $Out,
  [Parameter(Mandatory)] [string] $Js,
  [Parameter(Mandatory)] [string] $Var,
  [Parameter(Mandatory)] [string] $Base,
  [string] $Src = "",
  [double] $Scale = 0.7,
  [double] $HeadPart = 0.3,
  [string] $Check = ""
)

Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Drawing; using System.Drawing.Imaging; using System.Drawing.Drawing2D;
using System.Runtime.InteropServices; using System.Collections.Generic;
public class HdFrame {
  public int W, H; public byte[] P; // BGRA
  public static HdFrame Load(string path) {
    var b = new Bitmap(path); var f = new HdFrame(); f.W=b.Width; f.H=b.Height;
    var c = new Bitmap(f.W, f.H, PixelFormat.Format32bppArgb);
    using (var g = Graphics.FromImage(c)) g.DrawImage(b, 0, 0, f.W, f.H);
    b.Dispose();
    var d = c.LockBits(new Rectangle(0,0,f.W,f.H), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    f.P = new byte[f.W*f.H*4]; Marshal.Copy(d.Scan0, f.P, 0, f.P.Length); c.UnlockBits(d); c.Dispose();
    return f;
  }
  public Bitmap ToBitmap() {
    var b = new Bitmap(W, H, PixelFormat.Format32bppArgb);
    var d = b.LockBits(new Rectangle(0,0,W,H), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
    Marshal.Copy(P, 0, d.Scan0, P.Length); b.UnlockBits(d); return b;
  }
  public byte A(int x,int y){ return P[(y*W+x)*4+3]; }
  // drop sheet border teal and specks smaller than minPx
  public void Clean(int minPx) {
    for (int i=0;i<W*H;i++){ byte B=P[i*4],G=P[i*4+1],R=P[i*4+2];
      if (R<45 && G>80 && G<150 && B>95 && B<175 && Math.Abs(G-B)<50) P[i*4+3]=0; }
    var lab = new int[W*H]; var st = new Stack<int>(); var comp = new List<int>();
    int id=0;
    for (int s=0;s<W*H;s++){ if (P[s*4+3]<20 || lab[s]!=0) continue; id++; comp.Clear(); lab[s]=id; st.Push(s);
      int x0=W,y0=H,x1=0,y1=0;
      while (st.Count>0){ int p=st.Pop(); comp.Add(p); int x=p%W, y=p/W;
        if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y;
        for (int dy=-1;dy<=1;dy++) for (int dx=-1;dx<=1;dx++){ int nx=x+dx, ny=y+dy;
          if (nx<0||ny<0||nx>=W||ny>=H) continue; int q=ny*W+nx;
          if (lab[q]==0 && P[q*4+3]>=20){ lab[q]=id; st.Push(q);} } }
      bool thinLine = comp.Count < 600 && (x1-x0 < 4 || y1-y0 < 4);
      if (comp.Count < minPx || thinLine) foreach (var p in comp) P[p*4+3]=0;
    }
  }
  public int[] Bbox(int minA) {
    int x0=W,y0=H,x1=-1,y1=-1;
    for (int y=0;y<H;y++) for (int x=0;x<W;x++) if (A(x,y)>minA){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
    if (x1<0) return new int[]{0,0,W,H};
    return new int[]{x0,y0,x1-x0+1,y1-y0+1};
  }
  public HdFrame Crop(int[] r) {
    var f = new HdFrame(); f.W=r[2]; f.H=r[3]; f.P=new byte[f.W*f.H*4];
    for (int y=0;y<f.H;y++) Array.Copy(P, ((r[1]+y)*W+r[0])*4, f.P, y*f.W*4, f.W*4);
    return f;
  }
  // best top-left placement of template t inside this frame; returns x,y,score,max
  public int[] Match(HdFrame t) {
    var pts = new List<int>();
    for (int y=0;y<t.H;y++) for (int x=0;x<t.W;x++) if (t.A(x,y)>200) pts.Add(y*t.W+x);
    int best=-1,bx=0,by=0;
    Func<int,int,int> score = (ox,oy) => { int s=0;
      foreach (var p in pts){ int x=p%t.W+ox, y=p/t.W+oy; if (x<0||y<0||x>=W||y>=H) continue;
        int i=(y*W+x)*4, j=p*4; if (P[i+3]<200) continue;
        if (Math.Abs(P[i]-t.P[j])+Math.Abs(P[i+1]-t.P[j+1])+Math.Abs(P[i+2]-t.P[j+2])<90) s++; }
      return s; };
    for (int oy=-t.H/2; oy<=H-t.H/2; oy+=3) for (int ox=-t.W/2; ox<=W-t.W/2; ox+=3){ int s=score(ox,oy); if (s>best){best=s;bx=ox;by=oy;} }
    int cx=bx, cy=by;
    for (int oy=cy-3; oy<=cy+3; oy++) for (int ox=cx-3; ox<=cx+3; ox++){ int s=score(ox,oy); if (s>best){best=s;bx=ox;by=oy;} }
    return new int[]{bx,by,best,pts.Count};
  }
  public HdFrame Scaled(double k) {
    int w=Math.Max(1,(int)Math.Round(W*k)), h=Math.Max(1,(int)Math.Round(H*k));
    var src = ToBitmap(); var dst = new Bitmap(w,h,PixelFormat.Format32bppArgb);
    using (var g = Graphics.FromImage(dst)) { g.InterpolationMode=InterpolationMode.HighQualityBicubic; g.PixelOffsetMode=PixelOffsetMode.HighQuality;
      g.CompositingMode=CompositingMode.SourceCopy; using (var ia=new ImageAttributes()){ ia.SetWrapMode(WrapMode.TileFlipXY);
      g.DrawImage(src, new Rectangle(0,0,w,h), 0,0,W,H, GraphicsUnit.Pixel, ia);} }
    src.Dispose();
    var d = dst.LockBits(new Rectangle(0,0,w,h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    var f = new HdFrame(); f.W=w; f.H=h; f.P=new byte[w*h*4]; Marshal.Copy(d.Scan0, f.P, 0, f.P.Length); dst.UnlockBits(d); dst.Dispose();
    return f;
  }
}
"@

$animDefs = Get-Content $Anims -Raw | ConvertFrom-Json
$names = @()
foreach ($a in $animDefs.PSObject.Properties) { foreach ($n in $a.Value.frames) { if ($names -notcontains $n) { $names += $n } } }
if ($names -notcontains $Base) { $names += $Base }

# load, clean, trim
$frameMap = @{}
foreach ($n in $names) {
  $f = [HdFrame]::Load((Join-Path $Frames "$n.png"))
  $f.Clean(40)
  $frameMap[$n] = $f.Crop($f.Bbox(10))
}

# head template + body anchor from the base frame (anchor = bottom centre)
$bf = $frameMap[$Base]
$th = [int]($bf.H * $HeadPart)
$tmpl = $bf.Crop(@(0, 0, $bf.W, $th))
$baseAnchor = @([int]($bf.W / 2), $bf.H)

# alignment per frame (head match, or centre / bottom for effects)
$align = @{}
foreach ($a in $animDefs.PSObject.Properties) {
  $mode = if ($a.Value.align) { $a.Value.align } else { "head" }
  foreach ($n in $a.Value.frames) {
    if ($align.ContainsKey($n)) { continue }
    $f = $frameMap[$n]
    if ($mode -eq "head") {
      if ($n -eq $Base) { $align[$n] = $baseAnchor; continue }
      $m = $f.Match($tmpl)
      $ratio = [math]::Round($m[2] / [math]::Max(1, $m[3]), 2)
      if ($ratio -lt 0.2) { Write-Warning "$n ($($a.Name)): weak head match $ratio, using bottom centre"; $align[$n] = @([int]($f.W / 2), $f.H) }
      else { $align[$n] = @(($m[0] + $baseAnchor[0]), ($m[1] + $baseAnchor[1])) }
    } elseif ($mode -eq "bottom") { $align[$n] = @([int]($f.W / 2), $f.H) }
    else { $align[$n] = @([int]($f.W / 2), [int]($f.H / 2)) }
  }
}

# scale and shelf-pack (one shelf per animation, wrapping at 2048px)
$maxW = 2048; $pad = 2; $x = 0; $y = 0; $shelf = 0
$placed = @{}; $scaled = @{}
foreach ($a in $animDefs.PSObject.Properties) {
  if ($x -gt 0) { $x = 0; $y += $shelf + $pad; $shelf = 0 }
  foreach ($n in $a.Value.frames) {
    if ($placed.ContainsKey($n)) { continue }
    $s = $frameMap[$n].Scaled($Scale); $scaled[$n] = $s
    if ($x + $s.W -gt $maxW) { $x = 0; $y += $shelf + $pad; $shelf = 0 }
    $placed[$n] = @($x, $y, $s.W, $s.H, [int][math]::Round($align[$n][0] * $Scale), [int][math]::Round($align[$n][1] * $Scale))
    $x += $s.W + $pad; if ($s.H -gt $shelf) { $shelf = $s.H }
  }
}
$atlasW = ($placed.Values | ForEach-Object { $_[0] + $_[2] } | Measure-Object -Maximum).Maximum
$atlasH = $y + $shelf
$atlas = New-Object System.Drawing.Bitmap ([int]$atlasW), ([int]$atlasH), ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($atlas)
$g.CompositingMode = 'SourceCopy'
foreach ($n in $placed.Keys) { $bmp = $scaled[$n].ToBitmap(); $g.DrawImageUnscaled($bmp, $placed[$n][0], $placed[$n][1]); $bmp.Dispose() }
$g.Dispose()
$atlas.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png); $atlas.Dispose()

# metadata
$fr = ($placed.Keys | Sort-Object | ForEach-Object { '"{0}":[{1}]' -f $_, ($placed[$_] -join ',') }) -join ",`n    "
$an = ($animDefs.PSObject.Properties | ForEach-Object {
  $v = $_.Value
  '"{0}":{{"frames":[{1}],"fps":{2},"loop":{3},"face":{4}}}' -f $_.Name, (($v.frames | ForEach-Object { '"' + $_ + '"' }) -join ','),
    $(if ($v.fps) { $v.fps } else { 12 }), $(if ($v.loop) { 'true' } else { 'false' }), $(if ($v.face) { $v.face } else { -1 })
}) -join ",`n    "
$src = if ($Src) { $Src } else { Split-Path $Out -Leaf }
@"
/* Generated by tools/sprites/hd-atlas.ps1 - frame: [x, y, w, h, anchorX, anchorY] */
window.$Var = {
  src: "$src",
  frames: {
    $fr
  },
  anims: {
    $an
  }
};
"@ | Set-Content -Path $Js -Encoding utf8

# optional onion-skin check: every animation's frames drawn on its anchor over the base
if ($Check) {
  $rows = @($animDefs.PSObject.Properties)
  $cell = 360
  $dbg = New-Object System.Drawing.Bitmap ($cell * 4), ($cell * [math]::Ceiling($rows.Count / 4))
  $dg = [System.Drawing.Graphics]::FromImage($dbg); $dg.Clear([System.Drawing.Color]::FromArgb(60, 70, 100))
  $font = New-Object System.Drawing.Font "Arial", 10, ([System.Drawing.FontStyle]::Bold)
  $baseBmp = $bf.ToBitmap()
  $cm = New-Object System.Drawing.Imaging.ColorMatrix; $cm.Matrix33 = 0.25
  $ia = New-Object System.Drawing.Imaging.ImageAttributes; $ia.SetColorMatrix($cm)
  $cm2 = New-Object System.Drawing.Imaging.ColorMatrix; $cm2.Matrix33 = 0.55
  $ia2 = New-Object System.Drawing.Imaging.ImageAttributes; $ia2.SetColorMatrix($cm2)
  function DrawAt($bmp, $w, $h, $anchor, $ox, $oy, $attrs) {
    $rect = New-Object System.Drawing.Rectangle ([int]($ox - $anchor[0] / 2)), ([int]($oy - $anchor[1] / 2)), ([int]($w / 2)), ([int]($h / 2))
    $dg.DrawImage($bmp, $rect, 0, 0, $w, $h, [System.Drawing.GraphicsUnit]::Pixel, $attrs)
  }
  for ($r = 0; $r -lt $rows.Count; $r++) {
    $ox = ($r % 4) * $cell + $cell / 2; $oy = [math]::Floor($r / 4) * $cell + $cell * 0.72
    DrawAt $baseBmp $bf.W $bf.H $baseAnchor $ox $oy $ia
    foreach ($n in $rows[$r].Value.frames) {
      $f = $frameMap[$n]; $b2 = $f.ToBitmap()
      DrawAt $b2 $f.W $f.H $align[$n] $ox $oy $ia2
      $b2.Dispose()
    }
    $dg.FillEllipse([System.Drawing.Brushes]::Lime, $ox - 3, $oy - 3, 6, 6)
    $dg.DrawString($rows[$r].Name, $font, [System.Drawing.Brushes]::Yellow, ($r % 4) * $cell + 4, [math]::Floor($r / 4) * $cell + 4)
  }
  $dbg.Save($Check); $dbg.Dispose()
}
"atlas ${atlasW}x${atlasH}, $($placed.Count) frames -> $Out"
