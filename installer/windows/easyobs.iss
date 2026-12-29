; easyOBS v1.0.0 — Inno Setup Windows 10/11 Installer Script (by Kawsar)
#ifndef MyAppVersion
  #define MyAppVersion "1.0.0"
#endif
#ifndef StageDir
  #define StageDir "..\..\dist-packages\easyOBS-win64-1.0.0"
#endif
#ifndef OutDir
  #define OutDir "..\..\dist-packages"
#endif

[Setup]
AppId={{BD-KAWSAR-EASYOBS-1000-4780}}
AppName=easyOBS Studio
AppVersion={#MyAppVersion}
AppPublisher=Kawsar
AppPublisherURL=https://github.com/kawsarapp/easyOBS
DefaultDirName={autopf}\easyOBS
DefaultGroupName=easyOBS Studio
OutputDir={#OutDir}
OutputBaseFilename=easyOBS-{#MyAppVersion}-win64-setup
Compression=lzma2
SolidCompression=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
WizardStyle=modern

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a &Desktop shortcut for easyOBS Studio"; GroupDescription: "Additional shortcuts:"

[Files]
Source: "{#StageDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\easyOBS Studio (Watchdog)"; Filename: "{app}\Start-easyOBS.bat"
Name: "{group}\Uninstall easyOBS Studio"; Filename: "{uninstallexe}"
Name: "{autodesktop}\easyOBS Studio"; Filename: "{app}\Start-easyOBS.bat"; Tasks: desktopicon

[Run]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\scripts\setup-windows.ps1"" -DepsOnly"; Description: "Auto-check & install missing FFmpeg / OBS Studio / cloudflared (winget)"; Flags: postinstall runascurrentuser skipifsilent
Filename: "{app}\Start-easyOBS.bat"; Description: "Launch easyOBS Studio now"; Flags: nowait postinstall skipifsilent shellexec
