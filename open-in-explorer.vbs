Dim arg, p
If WScript.Arguments.Count = 0 Then WScript.Quit 1
arg = WScript.Arguments(0)

p = arg
' strip protocol prefix (case-insensitive)
If LCase(Left(p, 11)) = "openfolder:" Then p = Mid(p, 12)

' some browsers add slashes after protocol
Do While Left(p, 1) = "/"
  p = Mid(p, 2)
Loop

' decode percent-encoding
On Error Resume Next
p = Unescape(p)
On Error Goto 0

' normalize forward slashes to backslashes for drive paths / UNC
If Len(p) >= 2 And Mid(p, 2, 1) = ":" Then
  p = Replace(p, "/", "\")
End If
If Left(p, 2) = "\\" Then
  p = Replace(p, "/", "\")
End If

' trim surrounding quotes
If Len(p) >= 2 Then
  If Left(p, 1) = """" And Right(p, 1) = """" Then
    p = Mid(p, 2, Len(p) - 2)
  End If
End If

Dim sh, fso
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")

If fso.FolderExists(p) Then
  sh.Run "explorer.exe """ & p & """", 1, False
ElseIf fso.FileExists(p) Then
  sh.Run "explorer.exe /select,""" & p & """", 1, False
Else
  sh.Run "explorer.exe """ & p & """", 1, False
End If
