# Editor da Revista Coocerqui

Site para montar a revista mensal de ofertas (A4) direto no navegador.

## Como usar
1. **Importar planilha** (modelo em `modelo-planilha.csv`) ou criar páginas e produtos à mão.
2. **Pasta BDIC**: escolha a pasta de fotos; o site liga cada foto ao produto pelo código no começo do nome do arquivo (ex.: `12345.png`). Também dá para subir a foto de um produto direto.
3. Clique numa faixa para enviar **logo**, **fundo**, cor dos balões e lado do logo.
4. Clique num produto para editar descrição, preços, tipo (Preço Cooperado, De/Por, Leve N por R$, Preço único), observação e selo.
5. **Salvar projeto** baixa um `.json` com tudo (fotos incluídas); **Abrir projeto** continua de onde parou.
6. **PDF** (A4 RGB) e **PNGs** (uma por página, alta resolução).
7. **CMYK para gráfica**: arraste o PDF em cima de `converter-cmyk.bat` (precisa do Ghostscript instalado).

Tipos aceitos na coluna `tipo`: `cooperado`, `de/por`, `leve`, `unico`.

## Publicar no GitHub Pages
Settings → Pages → Branch `main` / pasta raiz → Save. O site fica em `https://<usuario>.github.io/<repo>/`.
A pasta BDIC funciona no Chrome ou Edge.

## Modelos (faixas e páginas prontas)
- Ficam em `modelos/modelos.json`, com as imagens em `modelos/img/`.
- **+ Pronta** (em Páginas) cria uma página a partir de um modelo.
- **Faixa pronta** (no painel da faixa) aplica fundo, logo e cores de um fornecedor.
- Ao importar planilha, fornecedores que têm faixa pronta já vêm com fundo e logo.
- **Baixar modelo (.zip)** exporta a página atual como modelo para incluir na biblioteca.
