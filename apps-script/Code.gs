/**
 * 1ª Corrida Natal por Elas — Inscrições
 * Procuradoria da Mulher · Câmara Municipal de Oeiras do Pará
 *
 * Este script fica DENTRO da planilha do Google Sheets
 * (Extensões > Apps Script) e funciona como o "servidor" do site:
 *   - recebe as inscrições do site e grava na aba "Inscrições";
 *   - entrega a lista para o painel admin (com senha);
 *   - marca quando a atleta retirou o kit / entregou os alimentos.
 *
 * Passo a passo completo no arquivo LEIA-ME.md.
 */

// ---------------- CONFIGURAÇÃO ----------------
const NOME_ABA = 'Inscrições';
const FUSO = 'America/Belem';

// Senha do painel admin. Troque antes de publicar!
// (Opcional, mais seguro: em Configurações do projeto > Propriedades do script,
//  crie a propriedade SENHA_ADMIN; ela tem prioridade sobre o valor abaixo.)
const SENHA_PADRAO = 'TROQUE-ESTA-SENHA';

const SEXOS = ['Feminino', 'Masculino'];
const CABECALHO = ['Nº', 'Nome', 'Sexo', 'Data de nascimento', 'Idade', 'Inscrito em', 'Kit retirado', 'Retirado em'];
// Índices das colunas (base 1)
const COL = { numero: 1, nome: 2, sexo: 3, nascimento: 4, idade: 5, inscritaEm: 6, kit: 7, retiradoEm: 8 };

// ---------------- ENTRADAS DO WEB APP ----------------
function doGet() {
  return json({ ok: true, servico: 'Corrida Natal por Elas', status: 'online' });
}

function doPost(e) {
  let dados;
  try {
    dados = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json({ ok: false, erro: 'Requisição inválida.' });
  }

  try {
    switch (dados.action) {
      case 'inscrever': return json(inscrever(dados));
      case 'listar':    return json(listar(dados));
      case 'confirmar': return json(confirmar(dados));
      default:          return json({ ok: false, erro: 'Ação desconhecida.' });
    }
  } catch (err) {
    console.error(err);
    return json({ ok: false, erro: err.message || 'Erro inesperado. Tente novamente.' });
  }
}

// ---------------- AÇÕES ----------------
function inscrever(d) {
  // Campo "isca" contra robôs: pessoas não veem esse campo, então ele vem vazio.
  if (d.site) return { ok: true, numero: '0000', nome: '' };

  const nome = limparNome(d.nome);
  const sexo = String(d.sexo || '').trim();
  const nasc = lerData(d.nascimento);

  if (nome.length < 5 || nome.indexOf(' ') === -1) throw new Error('Informe o nome completo.');
  if (SEXOS.indexOf(sexo) === -1) throw new Error('Selecione o sexo.');
  if (!nasc) throw new Error('Data de nascimento inválida.');
  const idade = calcularIdade(nasc);
  if (idade < 1 || idade > 110) throw new Error('Confira a data de nascimento.');

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const aba = obterAba();
    const nascTexto = Utilities.formatDate(nasc, FUSO, 'dd/MM/yyyy');

    // Evita inscrição duplicada (mesmo nome + mesma data de nascimento)
    const chave = normalizar(nome) + '|' + nascTexto;
    const ultima = aba.getLastRow();
    if (ultima > 1) {
      const linhas = aba.getRange(2, 1, ultima - 1, 4).getDisplayValues();
      for (const l of linhas) {
        if (normalizar(l[1]) + '|' + l[3] === chave) {
          return { ok: true, jaInscrita: true, numero: l[0], nome: l[1] };
        }
      }
    }

    const numero = proximoNumero(aba);
    const agora = Utilities.formatDate(new Date(), FUSO, 'dd/MM/yyyy HH:mm');
    aba.appendRow([numero, nome, sexo, nascTexto, idade, agora, 'Não', '']);
    return { ok: true, jaInscrita: false, numero: numero, nome: nome };
  } finally {
    lock.releaseLock();
  }
}

function listar(d) {
  checarSenha(d.senha);
  const aba = obterAba();
  const ultima = aba.getLastRow();
  if (ultima < 2) return { ok: true, inscricoes: [] };
  const linhas = aba.getRange(2, 1, ultima - 1, CABECALHO.length).getDisplayValues();
  const inscricoes = linhas
    .filter(l => l[0])
    .map(l => ({
      numero: l[0], nome: l[1], sexo: l[2], nascimento: l[3], idade: Number(l[4]) || null,
      inscritaEm: l[5], kitRetirado: String(l[6]).toLowerCase() === 'sim', retiradoEm: l[7]
    }));
  return { ok: true, inscricoes: inscricoes, atualizadoEm: Utilities.formatDate(new Date(), FUSO, 'dd/MM/yyyy HH:mm') };
}

function confirmar(d) {
  checarSenha(d.senha);
  const numero = String(d.numero || '').trim();
  if (!numero) throw new Error('Número da inscrição não informado.');
  const aba = obterAba();
  const ultima = aba.getLastRow();
  if (ultima < 2) throw new Error('Inscrição não encontrada.');
  const numeros = aba.getRange(2, COL.numero, ultima - 1, 1).getDisplayValues();
  for (let i = 0; i < numeros.length; i++) {
    if (numeros[i][0] === numero) {
      const linha = i + 2;
      const retirado = d.retirado !== false;
      aba.getRange(linha, COL.kit).setValue(retirado ? 'Sim' : 'Não');
      aba.getRange(linha, COL.retiradoEm).setValue(retirado ? Utilities.formatDate(new Date(), FUSO, 'dd/MM/yyyy HH:mm') : '');
      return { ok: true, numero: numero, kitRetirado: retirado };
    }
  }
  throw new Error('Inscrição não encontrada.');
}

// ---------------- AJUDANTES ----------------
function obterAba() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  let aba = planilha.getSheetByName(NOME_ABA);
  if (!aba) {
    aba = planilha.insertSheet(NOME_ABA);
  }
  if (aba.getLastRow() === 0) {
    aba.appendRow(CABECALHO);
    aba.getRange(1, 1, 1, CABECALHO.length)
      .setFontWeight('bold').setBackground('#8531A4').setFontColor('#F4EDE0');
    aba.setFrozenRows(1);
    aba.getRange('A:A').setNumberFormat('@');
    aba.getRange('D:D').setNumberFormat('@');
    aba.getRange('F:F').setNumberFormat('@');
    aba.getRange('H:H').setNumberFormat('@');
    aba.setColumnWidth(2, 280);
  }
  return aba;
}

function proximoNumero(aba) {
  const ultima = aba.getLastRow();
  let maior = 0;
  if (ultima > 1) {
    aba.getRange(2, 1, ultima - 1, 1).getDisplayValues().forEach(l => {
      const n = parseInt(l[0], 10);
      if (n > maior) maior = n;
    });
  }
  return String(maior + 1).padStart(4, '0');
}

function checarSenha(senha) {
  const correta = PropertiesService.getScriptProperties().getProperty('SENHA_ADMIN') || SENHA_PADRAO;
  if (!senha || String(senha) !== correta) throw new Error('Senha incorreta.');
}

function limparNome(n) {
  return String(n || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
    .toLowerCase()
    .replace(/(^|\s)(\S)/g, (m, s, c) => s + c.toUpperCase())
    .replace(/\s(Da|De|Do|Das|Dos|E)\s/g, m => m.toLowerCase());
}

function normalizar(t) {
  return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

// Aceita "AAAA-MM-DD" (campo de data do navegador) ou "DD/MM/AAAA"
function lerData(v) {
  const s = String(v || '').trim();
  let a, m, d;
  let r = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (r) { a = +r[1]; m = +r[2]; d = +r[3]; }
  else if ((r = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/))) { d = +r[1]; m = +r[2]; a = +r[3]; }
  else return null;
  const dt = new Date(a, m - 1, d, 12);
  if (dt.getFullYear() !== a || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  if (dt > new Date()) return null;
  return dt;
}

function calcularIdade(nasc) {
  const hoje = new Date();
  let idade = hoje.getFullYear() - nasc.getFullYear();
  const m = hoje.getMonth() - nasc.getMonth();
  if (m < 0 || (m === 0 && hoje.getDate() < nasc.getDate())) idade--;
  return idade;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Rode esta função UMA vez pelo editor para criar a aba e autorizar o script.
function configurar() {
  obterAba();
  SpreadsheetApp.getActiveSpreadsheet().toast('Aba "Inscrições" pronta!', 'Corrida Natal por Elas');
}
