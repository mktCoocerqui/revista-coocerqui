@echo off
REM Converte o PDF exportado (RGB) para CMYK usando Ghostscript.
REM Instale o Ghostscript: https://ghostscript.com/releases/gsdnld.html
REM Uso: arraste o PDF em cima deste arquivo.
set ENTRADA=%~1
set SAIDA=%~dpn1 CMYK.pdf
gswin64c -o "%SAIDA%" -sDEVICE=pdfwrite -sColorConversionStrategy=CMYK -sProcessColorModel=DeviceCMYK -dPDFSETTINGS=/prepress "%ENTRADA%"
echo Pronto: %SAIDA%
pause
