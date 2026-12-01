param()

$ErrorActionPreference = "Stop"
$PrinterName = "Ipirit iPRT"
$VendorDriver = "80mm Thermal Printer"
$GenericDriver = "Generic / Text Only"
$LogDir = Join-Path $env:ProgramData "ReceiptMaker"
$LogPath = Join-Path $LogDir "driver-setup.log"

function Write-Log([string]$Message) {
  if (-not (Test-Path -LiteralPath $LogDir)) {
    New-Item -ItemType Directory -Path $LogDir -Force | Out-Null
  }
  $line = "{0}  {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $Message
  Add-Content -LiteralPath $LogPath -Value $line -Encoding UTF8
}

function Finish([int]$Code, [string]$Message) {
  Write-Log $Message
  Write-Output $Message.Trim()
  exit $Code
}

function Test-Administrator {
  $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
  $principal = New-Object Security.Principal.WindowsPrincipal($identity)
  return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Get-IpritDevice {
  $all = @(Get-CimInstance -ClassName Win32_PnPEntity -ErrorAction SilentlyContinue)
  $byId = $all | Where-Object { $_.PNPDeviceID -like "USB\VID_0483&PID_5720*" } | Select-Object -First 1
  if ($byId) { return $byId }
  $all | Where-Object {
    $_.PNPDeviceID -like "USB\*" -and $_.Name -match "iPRT|iPrint|Ipirit"
  } | Select-Object -First 1
}

function Find-UsbPort($Device) {
  if (-not $Device) { return $null }
  $needle = $null
  if ($Device.PNPDeviceID -match "VID_[0-9A-F]{4}&PID_[0-9A-F]{4}") {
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

# Windows marks a USB printer queue offline the moment the device is unplugged
# and keeps it that way, which hides the printer from every app. The queue should
# stay listed and accept jobs whether or not the printer is plugged in.
function Set-QueueAvailable([string]$Name) {
  $key = "HKLM:\SYSTEM\CurrentControlSet\Control\Print\Printers\$Name"
  if (Test-Path -LiteralPath $key) {
    try { Set-ItemProperty -LiteralPath $key -Name "WorkOffline" -Value 0 -Type DWord } catch { }
  }
  try {
    Set-Printer -Name $Name -ErrorAction Stop
    $wmi = Get-CimInstance -ClassName Win32_Printer -Filter "Name='$Name'" -ErrorAction SilentlyContinue
    if ($wmi -and $wmi.WorkOffline) {
      Invoke-CimMethod -InputObject $wmi -MethodName SetPowerState -Arguments @{ PowerState = 1; Time = [datetime]::Now } | Out-Null
    }
  } catch { }
}

function Install-GenericDriver {
  $existing = Get-PrinterDriver -Name $GenericDriver -ErrorAction SilentlyContinue
  if ($existing) { return $true }
  $inf = Join-Path $env:windir "inf\ntprint.inf"
  Write-Log "Installing built-in $GenericDriver"
  $printui = & rundll32.exe "printui.dll,PrintUIEntry" "/ia" "/q" "/m" $GenericDriver "/f" $inf 2>&1 | Out-String
  Write-Log $printui.Trim()
  if (-not (Get-PrinterDriver -Name $GenericDriver -ErrorAction SilentlyContinue)) {
    try {
      Add-PrinterDriver -Name $GenericDriver
      Write-Log "Add-PrinterDriver Generic / Text Only completed"
    } catch {
      Write-Log $_.Exception.Message
    }
  }
  return [bool](Get-PrinterDriver -Name $GenericDriver -ErrorAction SilentlyContinue)
}

if (-not (Test-Administrator)) {
  Finish 1 "This setup needs administrator approval. Right-click Ipirit-iPRT-Driver-Setup.exe and choose Run as administrator."
}

if (-not [Environment]::Is64BitOperatingSystem) {
  Finish 1 "This driver package is for 64-bit Windows."
}

$inf = Join-Path $PSScriptRoot "poseng.inf"
Write-Log "Starting driver setup from $PSScriptRoot"

$vendorNote = ""
$vendor = Get-PrinterDriver -Name $VendorDriver -ErrorAction SilentlyContinue
if (-not $vendor -and (Test-Path -LiteralPath $inf)) {
  $pnup = & pnputil.exe /add-driver $inf /install 2>&1 | Out-String
  Write-Log $pnup.Trim()
  try {
    Add-PrinterDriver -Name $VendorDriver -InfPath $inf
    Write-Log "Add-PrinterDriver $VendorDriver completed"
  } catch {
    Write-Log $_.Exception.Message
  }
  $vendor = Get-PrinterDriver -Name $VendorDriver -ErrorAction SilentlyContinue
}

if (-not $vendor) {
  $vendorNote = "Windows rejected the 80mm vendor driver, so this uses the built-in text driver. That is the right driver for Receipt Maker."
  Write-Log $vendorNote
}

if (-not (Install-GenericDriver) -and -not $vendor) {
  Finish 1 @"
Neither printer driver could be installed.
Windows rejected the 80mm driver and the built-in Generic / Text Only driver.

Log: $LogPath
"@
}

$driver = $GenericDriver
if ($vendor) { $driver = $VendorDriver }

$device = Get-IpritDevice
if (-not $device) {
  Finish 0 @"
The printer driver is installed ($driver).

Plug in the Ipirit iPRT, wait until it shows up in Device Manager, then run this setup again. That creates the printer.
"@
}

Write-Log "Device $($device.Name) $($device.PNPDeviceID) status=$($device.Status)"

$port = $null
for ($try = 0; $try -lt 4; $try++) {
  $port = Find-UsbPort $device
  if ($port) { break }
  if ($try -eq 1 -and $device.PNPDeviceID) {
    $usbInf = Join-Path $env:windir "inf\usbprint.inf"
    if (Test-Path -LiteralPath $usbInf) {
      $usb = & pnputil.exe /add-driver $usbInf /install 2>&1 | Out-String
      Write-Log $usb.Trim()
    }
    $restart = & pnputil.exe /restart-device "$($device.PNPDeviceID)" 2>&1 | Out-String
    Write-Log $restart.Trim()
  }
  & pnputil.exe /scan-devices 2>&1 | Out-Null
  Start-Sleep -Seconds 2
  $device = Get-IpritDevice
  if (-not $device) { break }
}

if (-not $port) {
  $seen = if ($device) { $device.Name } else { "The Ipirit printer" }
  Finish 1 @"
$seen is in Device Manager, but Windows has not given it a USB printer port.

Unplug the printer, plug it directly into the PC, wait 10 seconds, and run this setup again.

Log: $LogPath
"@
}

$existing = Get-Printer -Name $PrinterName -ErrorAction SilentlyContinue
if (-not $existing) {
  Add-Printer -Name $PrinterName -DriverName $driver -PortName $port | Out-Null
  Write-Log "Created printer on $port with $driver"
} else {
  $current = Get-PrinterDriver -Name $existing.DriverName -ErrorAction SilentlyContinue
  if (-not $current) {
    Set-Printer -Name $PrinterName -DriverName $driver
    Write-Log "Replaced missing driver $($existing.DriverName) with $driver"
  } elseif ($vendor -and $existing.DriverName -ne $VendorDriver -and $existing.DriverName -eq $GenericDriver) {
    # A previous fallback used the text driver. Prefer the vendor driver once Windows accepts it.
    try {
      Set-Printer -Name $PrinterName -DriverName $VendorDriver
      Write-Log "Switched printer to $VendorDriver"
    } catch {
      Write-Log $_.Exception.Message
    }
  }
  if ($existing.PortName -ne $port) {
    Set-Printer -Name $PrinterName -PortName $port
    Write-Log "Moved printer from $($existing.PortName) to $port"
  }
}

Set-QueueAvailable $PrinterName

# The vendor driver kicks the cash drawer on every job by default. Keep the
# drawer closed so ordinary printing from any app does not pop it.
if ($vendor) {
  try {
    Set-PrinterProperty -PrinterName $PrinterName -PropertyName "Config:MoneyBox" -Value "NoBox"
    Write-Log "Cash drawer set to stay closed"
  } catch {
    Write-Log $_.Exception.Message
  }
}

$ready = Get-Printer -Name $PrinterName
$extra = ""
if ($vendorNote -and $ready.DriverName -eq $GenericDriver) { $extra = "`r`n`r`n$vendorNote" }
Finish 0 @"
Ipirit iPRT is ready.

Printer: $($ready.Name)
Driver: $($ready.DriverName)
Port: $($ready.PortName)$extra

It shows up in every program's print dialog, not only Receipt Maker. Pick it and print like any other printer. It stays listed even when the printer is unplugged.
"@
