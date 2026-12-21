# Saves a PNG of one Chrome window, drawn by the window itself (PrintWindow), so
# anything on top of it (notifications, other windows, Task View) is not captured.
# The window is the visible top-level window of the Chrome started with -ProfileDir.
param([Parameter(Mandatory)] [string]$ProfileDir, [Parameter(Mandatory)] [string]$Out)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices;
public static class Win {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint flags);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
}
'@
# The browser's main process is the chrome.exe with this profile and no --type= switch.
$norm = $ProfileDir.Replace('/', '\').TrimEnd('\')
$main = Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" |
  Where-Object { $_.CommandLine -and $_.CommandLine.Replace('/', '\') -like "*$norm*" -and $_.CommandLine -notmatch '--type=' } |
  Select-Object -First 1
if (-not $main) { throw "No Chrome found for profile $ProfileDir" }
$script:best = [IntPtr]::Zero; $script:area = 0
[Win]::EnumWindows({ param($h, $l)
  $procId = 0; [void][Win]::GetWindowThreadProcessId($h, [ref]$procId)
  if ($procId -eq $main.ProcessId -and [Win]::IsWindowVisible($h) -and [Win]::GetWindowTextLength($h) -gt 0) {
    $r = New-Object Win+RECT; [void][Win]::GetWindowRect($h, [ref]$r)
    $a = ($r.R - $r.L) * ($r.B - $r.T)
    if ($a -gt $script:area) { $script:area = $a; $script:best = $h }  # the largest: the browser, not a popup
  }
  return $true }, [IntPtr]::Zero) | Out-Null
if ($script:best -eq [IntPtr]::Zero) { throw "No visible window for Chrome PID $($main.ProcessId)" }
$r = New-Object Win+RECT; [void][Win]::GetWindowRect($script:best, [ref]$r)
$bmp = New-Object System.Drawing.Bitmap ($r.R - $r.L), ($r.B - $r.T)
$g = [System.Drawing.Graphics]::FromImage($bmp); $hdc = $g.GetHdc()
[void][Win]::PrintWindow($script:best, $hdc, 2)  # PW_RENDERFULLCONTENT: includes GPU-drawn content
$g.ReleaseHdc($hdc); $g.Dispose(); $bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
Write-Output $Out
