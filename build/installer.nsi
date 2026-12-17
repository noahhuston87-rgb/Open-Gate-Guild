Unicode true
!include "MUI2.nsh"
!define APPNAME "Open Gate Guild"
!define EXE "OpenGateGuild.exe"
Name "${APPNAME}"
OutFile "..\dist\OpenGateGuild-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\OpenGateGuild"
RequestExecutionLevel user
InstallDirRegKey HKCU "Software\OpenGateGuild" "InstallDir"
VIProductVersion "1.8.0.0"
VIAddVersionKey "ProductName" "Open Gate Guild"
VIAddVersionKey "FileDescription" "Open Gate Guild installer"
VIAddVersionKey "FileVersion" "1.8.0"
SetCompressor /SOLID lzma
!define MUI_ICON "emblem.ico"
!define MUI_UNICON "emblem.ico"
!define MUI_WELCOMEPAGE_TITLE "Welcome to the Open Gate Guild"
!define MUI_WELCOMEPAGE_TEXT "This installs the Hearthbound Inn app. It runs on this PC and opens in its own Brave window. Friends join with an invite link.$\r$\n$\r$\nClick Next to continue."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Open the Inn now"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Section "Install"
  ; close a running copy so files can be replaced
  nsExec::Exec 'taskkill /IM OpenGateGuild-Server.exe /F'
  Sleep 800
  SetOutPath "$INSTDIR"
  File "..\dist\${EXE}"
  File "..\dist\OpenGateGuild-Server.exe"
  File "emblem.ico"
  RMDir /r "$INSTDIR\app"
  RMDir /r "$INSTDIR\public"
  File /r "..\dist\app"
  File /r "..\dist\public"
  File "..\CREDITS.md"
  CreateDirectory "$SMPROGRAMS\${APPNAME}"
  CreateShortcut "$SMPROGRAMS\${APPNAME}\${APPNAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\emblem.ico"
  CreateShortcut "$SMPROGRAMS\${APPNAME}\Uninstall.lnk" "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\${APPNAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\emblem.ico"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\OpenGateGuild" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenGateGuild" "DisplayName" "${APPNAME}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenGateGuild" "UninstallString" "$\"$INSTDIR\Uninstall.exe$\""
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenGateGuild" "DisplayIcon" "$INSTDIR\emblem.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenGateGuild" "Publisher" "noahhuston87-rgb"
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /IM OpenGateGuild-Server.exe /F'
  Delete "$INSTDIR\${EXE}"
  Delete "$INSTDIR\OpenGateGuild-Server.exe"
  Delete "$INSTDIR\emblem.ico"
  RMDir /r "$INSTDIR\app"
  RMDir /r "$INSTDIR\public"
  Delete "$INSTDIR\CREDITS.md"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\${APPNAME}\${APPNAME}.lnk"
  Delete "$SMPROGRAMS\${APPNAME}\Uninstall.lnk"
  RMDir "$SMPROGRAMS\${APPNAME}"
  Delete "$DESKTOP\${APPNAME}.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenGateGuild"
  DeleteRegKey HKCU "Software\OpenGateGuild"
SectionEnd

; After a silent update, start the Inn again without opening a second window.
Function .onInstSuccess
  IfSilent 0 +2
  ExecShell "open" "$INSTDIR\OpenGateGuild-Server.exe" '"$INSTDIR\app\boot.cjs" --no-open' SW_HIDE
FunctionEnd
