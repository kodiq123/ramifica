<p align="center"><img src="app-icon.png" width="96" alt=""></p>

<h1 align="center">Ramifica</h1>

<p align="center"><b>Mapas mentais para apresentar e gravar vídeos.</b><br>
Ramos que abrem com animação, câmera que acompanha a sua explicação e um modo apresentação limpo, pronto para gravar a tela.</p>

<p align="center"><a href="../../releases/latest"><b>⬇️ Baixar para Windows</b></a></p>

![Mapa do Ramifica](docs/mapa.png)

## Instalação

1. Abra a página de [**downloads (Releases)**](../../releases/latest) e baixe o arquivo que termina em **`x64-setup.exe`**.
2. Abra o arquivo baixado.
   Se aparecer **“O Windows protegeu o computador”**, clique em **Mais informações** → **Executar assim mesmo**. O aviso aparece porque o programa ainda não tem assinatura digital paga; o código está todo aqui, aberto.
3. Pronto: o **Ramifica** aparece no Menu Iniciar e na Área de Trabalho. Não precisa de internet para usar.

Não precisa de permissão de administrador. O instalador é pequeno (alguns MB) porque usa o motor do Microsoft Edge que já vem no Windows 10 e 11.

## Como usar

| O que fazer | Como |
|---|---|
| Abrir / fechar um ramo | Clique no botão redondo ao lado do tópico |
| Mover o mapa / zoom | Arraste o fundo · roda do mouse |
| Criar tópico filho / irmão | **Tab** / **Enter** |
| Editar texto | Duplo clique ou **F2** (Shift+Enter quebra a linha) |
| Negrito / marca-texto | Selecione o trecho durante a edição: **Ctrl+B** / **Ctrl+M** |
| Apagar · desfazer · refazer | **Delete** · **Ctrl+Z** · **Ctrl+Y** |
| Mudar a ordem ou o pai | Arraste o tópico |
| Imagens | **Ctrl+V**, arrastar o arquivo ou “Escolher arquivo…” no painel |
| Cor, etiqueta (VERDADE, FALSO…) e links | Painel à direita do tópico selecionado |
| Transformar uma lista em mapa | **Colar roteiro** (cada recuo vira um nível) |
| Apresentar | **P** · **→** ou **Espaço** avança · **←** volta · **Esc** sai · **F11** tela cheia |

![Modo apresentação](docs/apresentacao.png)

![Edição com painel lateral](docs/edicao.png)

## Seus mapas

- Tudo é salvo **automaticamente neste computador**, com uma lista de vários mapas (criar, renomear, duplicar e apagar).
- **Salvar cópia** grava um arquivo `.ramifica.json` com o mapa inteiro, imagens incluídas. Use para backup ou para levar a outro PC; **Abrir cópia** restaura.
- Ao desinstalar, o Windows pergunta se você quer apagar os dados do programa. Se não marcar a opção, seus mapas continuam lá para uma reinstalação.

## Versão para navegador

O arquivo [`src/index.html`](src/index.html) também funciona sozinho: abra com dois cliques no Chrome ou no Edge. Nesse caso os mapas ficam salvos no navegador, e limpar os dados de navegação apaga os mapas sem cópia.

---

## Para desenvolvedores

O app inteiro é um único arquivo (`src/index.html`: HTML, CSS e JavaScript, sem bibliotecas). Ele é empacotado com [Tauri 2](https://tauri.app), que gera um executável nativo pequeno usando o WebView2 do Windows.

```
src/index.html            o aplicativo
src-tauri/                empacotamento nativo (Rust): janela, salvar/abrir arquivos, abrir links
tests/                    testes de ponta a ponta que controlam um Chrome/Edge real
.github/workflows/        compila e publica o instalador automaticamente
```

- **Testes:** `npm test` (só precisa do Node e do Chrome ou do Edge instalados).
- **Rodar como app:** `npm install` e depois `npm run dev`. Requer [Rust e os pré-requisitos do Tauri](https://tauri.app/start/prerequisites/).
- **Nova versão:** atualize a versão em `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` e `package.json`, depois crie e envie uma tag `vX.Y.Z`. O GitHub Actions roda os testes, compila e publica o instalador em *Releases*.

### Otimizações

- Executável compilado com LTO, `opt-level = "s"` e símbolos removidos; o instalador usa o WebView2 do sistema em vez de embutir um navegador.
- Imagens grandes são reduzidas ao importar (máx. 1600 px). O mapa exibe miniaturas leves (720 px), e a imagem completa só é carregada na visualização em tela cheia.
- As imagens ficam num depósito separado do IndexedDB: cada salvamento grava só o texto do mapa e as imagens novas.
- Animações via `requestAnimationFrame` e `transform` (cerca de 60 quadros por segundo com mais de 100 tópicos abertos); o layout mede cada tópico uma vez por atualização.

Licença [MIT](LICENSE).
