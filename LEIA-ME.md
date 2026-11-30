# 1ª Corrida Natal por Elas — site de inscrição

Site estático (HTML, CSS e JS, sem build) + Google Sheets como banco de dados, ligado por um Google Apps Script.

```
natal-por-elas/
├── index.html          → página de inscrição (com tela de confirmação)
├── admin.html          → painel admin (abre em /admin)
├── css/                → estilos (identidade da V5)
├── js/config.js        → ⚠️ COLAR AQUI A URL DO APPS SCRIPT
├── js/api.js, app.js, admin.js
├── assets/             → título, foto, logos, imagem de compartilhamento
├── apps-script/Code.gs → código que vai dentro da planilha (não sobe pro Vercel)
└── vercel.json
```

Enquanto `js/config.js` estiver com `API_URL: ''`, o site roda em **modo demonstração**: as inscrições ficam só no navegador e a senha do admin é `demo`. Serve para testar antes de conectar a planilha.

---

## 1. Criar a planilha e o "servidor" (Apps Script) — ~5 min

1. Crie uma planilha nova no Google Sheets (ex.: **Inscrições – Corrida Natal por Elas**), com a conta que vai ser dona dos dados.
2. Na planilha: **Extensões → Apps Script**.
3. Apague o conteúdo do arquivo `Código.gs` e cole todo o conteúdo de `apps-script/Code.gs`. Salve (ícone de disquete).
4. **Defina a senha do admin** (escolha um dos jeitos):
   - mais simples: troque `TROQUE-ESTA-SENHA` no topo do código pela senha desejada; **ou**
   - mais seguro: ⚙️ **Configurações do projeto → Propriedades do script → Adicionar propriedade**: nome `SENHA_ADMIN`, valor = sua senha.
5. No seletor de funções (ao lado de "Depurar"), escolha **configurar** e clique em **Executar**. O Google vai pedir autorização: escolha sua conta → *Avançado* → *Acessar (não seguro)* → *Permitir*. (É seu próprio script, por isso o aviso.) A aba **Inscrições** aparece na planilha com o cabeçalho.
6. **Implantar → Nova implantação** → engrenagem → **App da Web**:
   - Descrição: `Inscrições`
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
   - Clique em **Implantar** e **copie a URL** (termina em `/exec`).

> Se depois você mudar o código do script: **Implantar → Gerenciar implantações → ✏️ → Versão: Nova versão → Implantar**. Assim a URL continua a mesma.

## 2. Conectar o site à planilha

Abra `js/config.js` e cole a URL:

```js
window.CORRIDA_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/XXXXXXXX/exec'
};
```

## 3. Subir no Vercel com o nome `natal-por-elas`

**Opção A — pela linha de comando** (precisa do Node instalado):

```bash
cd natal-por-elas
npx vercel login
npx vercel --prod
```
Nas perguntas: *Set up and deploy?* **Y** → escolha sua conta → *Link to existing project?* **N** → *Project name*: **natal-por-elas** → *directory*: `./` → *Override settings?* **N**.
O site fica em **https://natal-por-elas.vercel.app** e o painel em **https://natal-por-elas.vercel.app/admin**.

**Opção B — pelo GitHub:** suba esta pasta para um repositório, depois em vercel.com → *Add New → Project* → importe o repositório → *Project Name*: `natal-por-elas` → *Framework Preset*: **Other** → *Deploy*.

> Não há build: o Vercel só serve os arquivos. A pasta `apps-script/` e este LEIA-ME não são publicados (`.vercelignore`).

## 4. Testar antes de divulgar

1. Faça uma inscrição de teste no site → confira se a linha apareceu na planilha.
2. Abra `/admin`, entre com a senha, clique em **Confirmar retirada** no teste → a coluna *Kit retirado* vira **Sim**.
3. Apague a linha de teste na planilha (pode apagar a linha inteira; a numeração continua do maior número existente).

## Como funciona

| Onde | O que acontece |
|---|---|
| Site | Pede **nome completo, sexo e data de nascimento** + aceite de que precisa confirmar no sábado. Mostra o **número de inscrição**. |
| Duplicadas | Mesmo nome + mesma data de nascimento → o site mostra o número que já existe, sem criar outra linha. |
| Planilha | Colunas: Nº · Nome · Sexo · Data de nascimento · Idade · Inscrito em · Kit retirado · Retirado em. Dá para editar à mão (ex.: corrigir um nome). |
| Admin | Totais, kg arrecadados (3 kg × kits retirados), busca por nome ou número, filtros, **Confirmar retirada** (sábado 05/12, 8h–11h, Câmara) e **Exportar planilha** (CSV). Funciona no celular — dá para usar na mesa de retirada dos kits. Atualiza sozinho a cada 1 minuto. |

**Segurança:** a senha do admin é conferida no Apps Script, não no site. Os dados só saem da planilha com a senha certa. Mesmo assim, não compartilhe o link do admin publicamente e use uma senha forte.
