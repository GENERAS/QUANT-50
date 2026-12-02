' Kigali Quant Engine - silent background launcher (no CMD window, no user prompt)
Option Explicit

Dim fso, sh, engineDir, pm2, qpm2, rc

Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")

' This file lives at <repo>\bot-engine\scripts\start-hidden.vbs
engineDir = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
pm2 = engineDir & "\node_modules\.bin\pm2.cmd"
qpm2 = """" & pm2 & """"

sh.CurrentDirectory = engineDir

' Restore the PM2 process list saved by "pm2 save".
rc = sh.Run(qpm2 & " resurrect", 0, True)

' Fallback: cold-start the ecosystem config if no saved process list exists.
If rc <> 0 Then
  sh.Run qpm2 & " start ecosystem.config.cjs", 0, True
End If
