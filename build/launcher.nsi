; Tiny windowless launcher: starts the Inn server hidden (no console window ever shows).
Unicode true
!include "FileFunc.nsh"
Name "Open Gate Guild"
OutFile "..\dist\OpenGateGuild.exe"
Icon "emblem.ico"
SilentInstall silent
RequestExecutionLevel user
VIProductVersion "1.2.0.0"
VIAddVersionKey "ProductName" "Open Gate Guild"
VIAddVersionKey "FileDescription" "Open Gate Guild"
VIAddVersionKey "FileVersion" "1.2.0"
Section
  ${GetParameters} $0
  ExecShell "open" "$EXEDIR\OpenGateGuild-Server.exe" '"$EXEDIR\app\boot.cjs" $0' SW_HIDE
SectionEnd
