Option Explicit

Dim fso, sh, engineDir, pm2, qpm2, rc

Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")

engineDir = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
pm2 = engineDir & "\node_modules\.bin\pm2.cmd"
qpm2 = """" & pm2 & """"

sh.CurrentDirectory = engineDir

rc = sh.Run(qpm2 & " resurrect", 0, True)

If rc <> 0 Then
  sh.Run qpm2 & " start ecosystem.config.cjs", 0, True
End If
