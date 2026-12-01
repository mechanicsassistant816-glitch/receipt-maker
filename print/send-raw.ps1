param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("status", "print")]
  [string]$Action,

  [string]$FilePath = ""
)

$ErrorActionPreference = "Stop"
$PrinterName = "Ipirit iPRT"

function Resolve-DriverName {
  $thermal = Get-PrinterDriver -Name "80mm Thermal Printer" -ErrorAction SilentlyContinue
  if ($thermal) { return "80mm Thermal Printer" }
  return "Generic / Text Only"
}

function Write-Json([hashtable]$Object) {
  $json = $Object | ConvertTo-Json -Compress
  [Console]::Out.WriteLine($json)
}

function Get-IpritEntity {
  $all = @(Get-CimInstance -ClassName Win32_PnPEntity -ErrorAction SilentlyContinue)
  $byId = $all | Where-Object { $_.PNPDeviceID -like "USB\VID_0483&PID_5720*" } | Select-Object -First 1
  if ($byId) { return $byId }
  $all | Where-Object {
    $_.PNPDeviceID -like "USB\*" -and $_.Name -match "iPRT|iPrint|Ipirit"
  } | Select-Object -First 1
}

function Find-UsbPortForEntity($Entity) {
  if (-not $Entity) { return $null }
  $needle = $null
  if ($Entity.PNPDeviceID -match "VID_[0-9A-F]{4}&PID_[0-9A-F]{4}") {
    $needle = $Matches[0]
  }
  $root = "HKLM:\SYSTEM\CurrentControlSet\Control\Print\Monitors\USB Monitor\Ports"
  if ($needle -and (Test-Path -LiteralPath $root)) {
    foreach ($key in Get-ChildItem -LiteralPath $root -ErrorAction SilentlyContinue) {
      $id = [string](Get-ItemProperty -LiteralPath $key.PSPath -ErrorAction SilentlyContinue).'Device Id'
      if ($id -and $id.ToUpper().Contains($needle)) { return $key.PSChildName }
    }
  }
  $list = "HKLM:\SYSTEM\CurrentControlSet\Control\Print\Monitors\USB Monitor\UsbPortList"
  if ($needle -and (Test-Path -LiteralPath $list)) {
    $props = Get-ItemProperty -LiteralPath $list
    foreach ($name in $props.PSObject.Properties.Name) {
      if ($name -notmatch "^USB\d{3}$") { continue }
      $value = [string]$props.$name
      if ($value -and $value.ToUpper().Contains($needle)) { return $name }
    }
  }
  return $null
}

function Find-IpritPort {
  $entity = Get-IpritEntity
  $queue = Get-Printer -Name $PrinterName -ErrorAction SilentlyContinue
  $port = Find-UsbPortForEntity $entity
  if (-not $port -and $queue -and $queue.PortName -match "^USB\d{3}$") {
    $port = $queue.PortName
  }
  return @{
    Port = $port
    Device = $(if ($entity) { $entity.Name } else { $null })
    PluggedIn = [bool]$entity
    Queue = [bool]$queue
  }
}

function Ensure-Printer([string]$Port) {
  $existing = Get-Printer -Name $PrinterName -ErrorAction SilentlyContinue
  if (-not $existing) {
    try {
      Add-Printer -Name $PrinterName -DriverName (Resolve-DriverName) -PortName $Port | Out-Null
    } catch {
      throw "Could not create the Ipirit iPRT printer. Run Ipirit-iPRT-Driver-Setup.exe and approve the administrator prompt so it appears in every app. $($_.Exception.Message)"
    }
    return
  }
  if ($Port -and $existing.PortName -ne $Port) {
    try { Set-Printer -Name $PrinterName -PortName $Port } catch { }
  }
}

if ($Action -eq "print" -and -not ("ReceiptMakerRawPrinter" -as [type])) {
  Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class ReceiptMakerRawPrinter {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
  public class DOCINFOA {
    [MarshalAs(UnmanagedType.LPStr)] public string pDocName;
    [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;
    [MarshalAs(UnmanagedType.LPStr)] public string pDataType;
  }
  [DllImport("winspool.Drv", EntryPoint = "OpenPrinterA", SetLastError = true, CharSet = CharSet.Ansi, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
  public static extern bool OpenPrinter([MarshalAs(UnmanagedType.LPStr)] string szPrinter, out IntPtr hPrinter, IntPtr pd);
  [DllImport("winspool.Drv", EntryPoint = "ClosePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
  public static extern bool ClosePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "StartDocPrinterA", SetLastError = true, CharSet = CharSet.Ansi, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
  public static extern bool StartDocPrinter(IntPtr hPrinter, Int32 level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOA di);
  [DllImport("winspool.Drv", EntryPoint = "EndDocPrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
  public static extern bool EndDocPrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "StartPagePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
  public static extern bool StartPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "EndPagePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
  public static extern bool EndPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "WritePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
  public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, Int32 dwCount, out Int32 dwWritten);

  public static string SendBytes(string printerName, byte[] bytes, string docName) {
    IntPtr hPrinter;
    if (!OpenPrinter(printerName, out hPrinter, IntPtr.Zero)) {
      return "OpenPrinter failed " + Marshal.GetLastWin32Error();
    }
    DOCINFOA di = new DOCINFOA();
    di.pDocName = docName;
    di.pDataType = "RAW";
    if (!StartDocPrinter(hPrinter, 1, di)) {
      int err = Marshal.GetLastWin32Error();
      ClosePrinter(hPrinter);
      return "StartDocPrinter failed " + err;
    }
    if (!StartPagePrinter(hPrinter)) {
      int err = Marshal.GetLastWin32Error();
      EndDocPrinter(hPrinter);
      ClosePrinter(hPrinter);
      return "StartPagePrinter failed " + err;
    }
    IntPtr unmanaged = Marshal.AllocCoTaskMem(bytes.Length);
    Marshal.Copy(bytes, 0, unmanaged, bytes.Length);
    int written;
    bool ok = WritePrinter(hPrinter, unmanaged, bytes.Length, out written);
    int writeErr = ok ? 0 : Marshal.GetLastWin32Error();
    Marshal.FreeCoTaskMem(unmanaged);
    EndPagePrinter(hPrinter);
    EndDocPrinter(hPrinter);
    ClosePrinter(hPrinter);
    if (!ok) return "WritePrinter failed " + writeErr;
    return "OK " + written;
  }
}
"@
}

try {
  $found = Find-IpritPort
  if (-not $found.PluggedIn) {
    Write-Json @{
      ok = $false
      connected = $false
      message = "Ipirit iPRT is not connected. Plug it in, then run Ipirit-iPRT-Driver-Setup.exe if this PC has not been set up."
    }
    exit 0
  }

  if (-not $found.Queue) {
    if ($Action -eq "print" -and $found.Port) {
      Ensure-Printer -Port $found.Port
      $found.Queue = [bool](Get-Printer -Name $PrinterName -ErrorAction SilentlyContinue)
    }
    if (-not $found.Queue) {
      $why = "Ipirit iPRT is plugged in, but Windows has no printer named Ipirit iPRT. Run Ipirit-iPRT-Driver-Setup.exe and approve the administrator prompt."
      if (-not $found.Port) {
        $why = "Ipirit iPRT is in Device Manager, but Windows has not assigned a USB printer port. Unplug it, plug it directly into the PC, then run Ipirit-iPRT-Driver-Setup.exe as administrator."
      }
      Write-Json @{
        ok = $false
        connected = $false
        device = $found.Device
        message = $why
      }
      exit 0
    }
  } elseif ($Action -eq "print" -and $found.Port) {
    Ensure-Printer -Port $found.Port
  }

  if (-not $found.Port) {
    Write-Json @{
      ok = $false
      connected = $false
      device = $found.Device
      message = "Ipirit iPRT is plugged in, but its USB port is missing. Unplug it, plug it back in, and run Ipirit-iPRT-Driver-Setup.exe again."
    }
    exit 0
  }

  if ($Action -eq "status") {
    Write-Json @{
      ok = $true
      connected = $true
      name = $PrinterName
      port = $found.Port
      device = $found.Device
      message = "Ipirit iPRT ready on $($found.Port)"
    }
    exit 0
  }

  if (-not $FilePath -or -not (Test-Path -LiteralPath $FilePath)) {
    Write-Json @{
      ok = $false
      connected = $true
      name = $PrinterName
      port = $found.Port
      message = "Print job file is missing"
    }
    exit 0
  }

  $bytes = [System.IO.File]::ReadAllBytes($FilePath)
  $result = [ReceiptMakerRawPrinter]::SendBytes($PrinterName, $bytes, "receipt-maker")
  if ($result -notlike "OK *") {
    $hint = $result
    if ($result -match "failed (\d+)$") {
      switch ([int]$Matches[1]) {
        5 { $hint = "Windows blocked the print job (access denied). Run Ipirit-iPRT-Driver-Setup.exe as administrator, then print again." }
        1801 { $hint = "Windows has no printer named Ipirit iPRT. Run Ipirit-iPRT-Driver-Setup.exe as administrator." }
        default { $hint = "$result. Run Ipirit-iPRT-Driver-Setup.exe as administrator if this PC was just set up." }
      }
    }
    Write-Json @{
      ok = $false
      connected = $true
      name = $PrinterName
      port = $found.Port
      message = $hint
    }
    exit 0
  }

  Write-Json @{
    ok = $true
    connected = $true
    name = $PrinterName
    port = $found.Port
    bytes = $bytes.Length
    message = "Sent to Ipirit iPRT"
  }
} catch {
  Write-Json @{
    ok = $false
    connected = $false
    message = $_.Exception.Message
  }
}
