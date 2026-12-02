' MENGOOMS AI server, hidden launcher. Needs the GEMINI_API_KEY user environment variable (set once with setx).
' Contains no key. Stop it with server\dung-ai.ps1.
Dim fso, sh, dir
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
sh.Run "cmd /c node """ & dir & "\ai-proxy.mjs""", 0, False
