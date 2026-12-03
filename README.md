# Mirante QR

Aplicativo web instalável (PWA) para gerar QR codes em lote a partir de planilhas de contatos ou listas de URLs, e para criar QR codes de Wi-Fi. Todo o processamento acontece no navegador; nenhum arquivo é enviado para a internet.

## Como usar

1. Abra a URL publicada pela Vercel no Microsoft Edge ou Google Chrome.
2. Clique em **Instalar aplicativo**. Se o navegador ainda não exibir a opção, use o menu e escolha **Instalar Mirante QR**.
3. Adicione arquivos `.xlsx` ou `.txt`.
4. Ou abra a aba **URL** e digite as URLs, uma por linha.
5. Ou abra a aba **Manual** e preencha o nome e o telefone de cada contato.
6. Clique em **GERAR** para baixar `QR-Codes_data_hora.zip`.
7. Para conectar celulares a uma rede, abra a aba **Wi-Fi**.

A PWA continua disponível offline depois do primeiro carregamento completo. Arquivos importados e QR codes permanecem no dispositivo; não existe upload para a Vercel.

## Formatos aceitos

### Planilha

A planilha precisa ter as colunas `Nome` e `Celular`. `Sobrenome` é opcional. O cabeçalho pode estar entre as dez primeiras linhas, e também são reconhecidas as colunas `Telefone` e `WhatsApp`.

| Nome | Sobrenome | Celular         |
| ---- | --------- | --------------- |
| Ana  | Lima      | (11) 99999-0000 |

O código do país `55` é incluído automaticamente quando necessário.

Todo QR code que abre o WhatsApp (`wa.me` ou `whatsapp.com`) tem um ícone de pessoa no centro. Vale para contatos de planilha, contatos digitados e links do WhatsApp em TXT ou na aba **URL**. Esses códigos usam o nível de correção de erro mais alto (H), então o celular lê o código mesmo com o ícone. Os outros QR codes não têm ícone.

### TXT

Use uma URL por linha. Linhas vazias e linhas iniciadas por `#` são ignoradas.

```text
https://example.com/evento
backstagemirante.com/visita
# comentário
```

### URLs digitadas

Digite uma URL por linha na aba **URL** e clique em **GERAR**. O botão **Colar URLs** acrescenta o conteúdo da área de transferência como novas linhas.

As regras são as mesmas do arquivo TXT: linhas vazias e linhas iniciadas por `#` são ignoradas, e o limite é de 500 URLs por lote.

O nome de cada arquivo PNG vem da URL normalizada; por exemplo, `https://www.example.com/evento` gera `example.com-evento.png`.

Os avisos indicam a linha de cada URL inválida ou maior que 2048 caracteres, contada a partir da primeira linha digitada.

### Contatos digitados

Abra a aba **Manual** e preencha um bloco por contato, com **Nome** e **Telefone**. Cada campo tem um botão **Colar**, e o botão **Adicionar contato** cria um novo bloco.

O telefone é formatado enquanto você digita, como `(11) 97355-8890`. Quando o número já traz o código do país, o campo mostra `+55 (11) 97355-8890`. O código `55` é incluído automaticamente no link `https://wa.me/5511973558890`.

O nome do arquivo PNG vem do nome normalizado: acentos e caracteres proibidos pelo Windows são removidos e os espaços viram `-`. Por exemplo, `Ana Lima` gera `Ana-Lima.png`.

O limite é de 500 contatos por lote. Blocos totalmente vazios são ignorados sem aviso; blocos sem nome ou com celular incompleto geram um aviso com a posição do contato na lista.

### QR code de Wi-Fi

Abra a aba **Wi-Fi** para criar um QR code que conecta o celular à rede sem digitar a senha. A câmera do Android e do iPhone reconhece o código.

1. Digite o **Nome da rede**, por exemplo `MIRANTE-VISITANTE`.
2. Escolha a **Segurança**: WPA/WPA2/WPA3, WEP ou Sem senha.
3. Digite a **Senha**. O botão com o ícone de olho mostra ou oculta a senha.
4. Marque **Rede oculta** se a rede não aparecer na lista de redes do celular.
5. Escolha o **Ícone no centro**: Wi-Fi, Cadeado, Café, Casa, Estrela, uma imagem do seu computador (PNG, JPG, SVG ou WebP) ou nenhum ícone.
6. Escolha a **Resolução do PNG**: 512, 1024, 2048 ou 4096 pixels de lado.
7. Confira a prévia e clique em **Baixar PNG**.

O arquivo recebe o nome `Wi-Fi-<rede>-<resolução>px.png`. Com um ícone no centro, o código usa o nível de correção de erro mais alto (H), e o ícone cobre cerca de 5% da área. A senha e a imagem ficam no navegador; nada é enviado para a internet.

A senha WPA precisa ter de 8 a 63 caracteres sem acento, ou 64 dígitos hexadecimais. A chave WEP precisa ter 5 ou 13 caracteres, ou 10 ou 26 dígitos hexadecimais. O nome da rede aceita até 32 bytes.

## Desenvolvimento

Use Bun 1.4.5 (`packageManager` do `package.json`) como gerenciador de pacotes. O Vite e o Vitest rodam sobre o Node.js 26 LTS. O CI lê a versão do `.nvmrc`, e a Vercel lê o `engines.node` do `package.json`, que tem prioridade sobre a configuração do projeto na Vercel. Ao trocar a versão do Node.js, atualize os dois juntos.

```bash
bun install
bun run dev
```

Verificação completa (lint, tipos, testes e build):

```bash
bun run check
```

### Lockfile

O `bun.lock` fica na versão 2 do formato (`"lockfileVersion": 2`), o padrão do Bun 1.4. Essa versão acrescenta duas verificações na leitura: um pacote npm resolvido para um tarball fora do registro configurado precisa trazer hash de integridade, e entradas de dependência git são validadas contra travessia de caminho.

Para atualizar dependências, use `bun install`, `bun add` ou `bun update`. A imagem de build da Vercel traz o Bun 1.4.4 e não lê o `packageManager`, então o `vercel.json` roda o Bun 1.4.5 com `npx -y bun@1.4.5`. O `bunx bun@1.4.5` não serve: na Vercel, o Bun bloqueia o script de instalação do pacote `bun`, e o comando sai com código 1 sem mensagem. Ao trocar a versão do Bun, atualize o `packageManager` e o `vercel.json` juntos. Uma ferramenta externa ainda lê somente até a versão 1 do formato:

- O Dependabot instala o Bun 1.3.14 e recusa o formato acima da versão 1, portanto qualquer job do ecossistema `bun` falharia sem abrir pull request. Por isso a entrada está pausada no `.github/dependabot.yml`, com a condição de reativação escrita no próprio arquivo. Enquanto isso, atualize as dependências com `bun update`; o passo `bun audit --audit-level=high` do CI continua apontando vulnerabilidades conhecidas, e as atualizações do ecossistema `github-actions` seguem ativas. O suporte depende do `dependabot-core` atualizar `ARG BUN_VERSION` e `MAX_SUPPORTED_LOCKFILE_VERSION` (contexto no PR dependabot/dependabot-core#15896).

## Publicar na Vercel

1. Importe `backstage-mirante/mirante-qrcode` como um projeto na Vercel.
2. Mantenha o diretório raiz do repositório.
3. A Vercel lerá `vercel.json`, instalará com `npx -y bun@1.4.5 install --frozen-lockfile`, executará `npx -y bun@1.4.5 run build` e publicará `dist-web`.
4. Vincule o domínio desejado quando o primeiro deploy estiver validado.

Cada push na branch de produção gera uma versão nova. O Service Worker atualiza os arquivos do aplicativo automaticamente; os dados de entrada não passam pelos servidores da Vercel.

## Arquitetura

- React + TypeScript + Vite: interface.
- `vite-plugin-pwa`: manifest e Service Worker para instalação e uso offline.
- shadcn/ui + Base UI: componentes acessíveis com o preset `b3a1Kd26S0`.
- `read-excel-file`: leitura segura de planilhas XLSX.
- `qrcode`: cálculo dos módulos do QR code. O PNG do lote é desenhado em `src/shared/qr-image.ts`; o QR code de Wi-Fi usa o canvas do navegador.
- `jszip`: criação do pacote ZIP.

## Versões desktop antigas

As versões 1.0 e 1.1 tinham um aplicativo desktop para Windows, publicado nas Releases do GitHub. O aplicativo desktop foi removido; as instalações existentes não recebem mais atualizações. Use a PWA.
