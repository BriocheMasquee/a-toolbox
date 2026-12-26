# Creates the shortcuts "Alchemy (traduit)" on the desktop and in the Start menu.
#   Right-click > Run with PowerShell   (or:  powershell -ExecutionPolicy Bypass -File installer-windows.ps1)
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$vbs = Join-Path $here "Lancer Alchemy.vbs"
$icon = Join-Path $here "a-translator.ico"
$shell = New-Object -ComObject WScript.Shell
$targets = @([Environment]::GetFolderPath("Desktop"), (Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"))
foreach ($dir in $targets) {
  $lnk = $shell.CreateShortcut((Join-Path $dir "Alchemy (traduit).lnk"))
  $lnk.TargetPath = Join-Path $env:WINDIR "System32\wscript.exe"
  $lnk.Arguments = '"' + $vbs + '"'
  $lnk.WorkingDirectory = $here
  $lnk.IconLocation = $icon
  $lnk.Description = "Alchemy VTT avec A-Translator"
  $lnk.Save()
  Write-Host "Raccourci créé : $dir"
}
Write-Host "Terminé. Lancez Alchemy avec le raccourci « Alchemy (traduit) »."
Read-Host "Appuyez sur Entrée pour fermer cette fenêtre"
