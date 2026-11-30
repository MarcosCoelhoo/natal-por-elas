// Painel admin — lista as inscrições da planilha e marca a retirada dos kits
(function () {
  const API = window.CorridaAPI;
  const $ = s => document.querySelector(s);
  const KG = 3;
  const CHAVE = 'corrida-admin-senha';

  let senha = '';
  let lista = [];
  let filtro = 'todos';
  let timer = null;

  // ---------- login ----------
  try { senha = sessionStorage.getItem(CHAVE) || ''; } catch (e) {}
  if (senha) entrar(senha, true);

  $('#form-login').addEventListener('submit', e => {
    e.preventDefault();
    const s = $('#senha').value.trim();
    if (!s) return erroLogin('Digite a senha.');
    entrar(s, false);
  });

  async function entrar(s, silencioso) {
    const btn = $('#entrar');
    btn.disabled = true; btn.classList.add('carregando');
    try {
      const r = await API.chamar({ action: 'listar', senha: s });
      senha = s;
      try { sessionStorage.setItem(CHAVE, s); } catch (e) {}
      $('#login').hidden = true;
      $('#painel').hidden = false;
      receber(r);
      timer = setInterval(() => carregar(true), 60000);
    } catch (err) {
      try { sessionStorage.removeItem(CHAVE); } catch (e) {}
      if (!silencioso) erroLogin(err.message);
    } finally {
      btn.disabled = false; btn.classList.remove('carregando');
    }
  }
  function erroLogin(msg) { const a = $('#login-erro'); a.textContent = msg; a.classList.add('ativo'); }
  $('#senha').addEventListener('input', () => $('#login-erro').classList.remove('ativo'));

  $('#sair').addEventListener('click', () => {
    try { sessionStorage.removeItem(CHAVE); } catch (e) {}
    clearInterval(timer);
    location.reload();
  });

  // ---------- dados ----------
  async function carregar(silencioso) {
    const b = $('#recarregar');
    b.classList.add('girando');
    try {
      receber(await API.chamar({ action: 'listar', senha }));
      if (!silencioso) toast('Lista atualizada');
    } catch (err) {
      toast(err.message, true);
    } finally {
      b.classList.remove('girando');
    }
  }
  $('#recarregar').addEventListener('click', () => carregar(false));

  function receber(r) {
    lista = r.inscricoes || [];
    $('#atualizado').textContent = 'Atualizado às ' + (r.atualizadoEm || '').split(' ').pop();
    render();
  }

  // ---------- métricas + tabela ----------
  const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function hojeBR() { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`; }

  function render() {
    const total = lista.length;
    const ret = lista.filter(i => i.kitRetirado).length;
    const pend = total - ret;
    const fem = lista.filter(i => i.sexo === 'Feminino').length;
    const hoje = lista.filter(i => String(i.inscritaEm).startsWith(hojeBR())).length;

    $('#m-total').textContent = total;
    $('#m-hoje').textContent = hoje ? `+${hoje} hoje` : 'Nenhuma nova hoje';
    $('#m-kits').textContent = ret;
    $('#m-kg').textContent = `${ret * KG} kg arrecadados`;
    $('#m-pend').textContent = pend;
    $('#m-pend-kg').textContent = `${pend * KG} kg a receber`;
    $('#m-fem').textContent = fem;
    $('#m-sexo').textContent = `feminino · ${total - fem} masculino`;
    $('#c-todos').textContent = total; $('#c-ret').textContent = ret; $('#c-pend').textContent = pend;

    const q = norm($('#busca').value.trim());
    let vis = lista.filter(i =>
      (filtro === 'todos' || (filtro === 'retirado' ? i.kitRetirado : !i.kitRetirado)) &&
      (!q || norm(i.nome).includes(q) || String(i.numero).includes(q))
    );
    const ordem = $('#ordem').value;
    vis.sort((a, b) =>
      ordem === 'nome' ? a.nome.localeCompare(b.nome, 'pt-BR')
      : ordem === 'num-asc' ? a.numero.localeCompare(b.numero)
      : b.numero.localeCompare(a.numero));

    $('#linhas').innerHTML = vis.map(linha).join('');
    $('#vazio').hidden = vis.length > 0;
    $('#contagem').textContent = vis.length === total
      ? `${total} ${total === 1 ? 'inscrição' : 'inscrições'}`
      : `Mostrando ${vis.length} de ${total} inscrições`;
  }

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function linha(i) {
    const st = i.kitRetirado
      ? `<span class="status sim">Retirado${i.retiradoEm ? ' <em>' + esc(i.retiradoEm.split(' ').pop()) + '</em>' : ''}</span>`
      : `<span class="status nao">Aguardando</span>`;
    const acao = i.kitRetirado
      ? `<button class="acao desfazer" data-num="${esc(i.numero)}" data-ret="0">Desfazer</button>`
      : `<button class="acao confirmar" data-num="${esc(i.numero)}" data-ret="1">Confirmar retirada</button>`;
    return `<tr class="${i.kitRetirado ? 'ok' : ''}">
      <td class="num">${esc(i.numero)}</td>
      <td class="nome">${esc(i.nome)}</td>
      <td class="sexo">${esc(i.sexo)}</td>
      <td class="nasc">${esc(i.nascimento)}</td>
      <td class="idade" data-sexo="${esc(i.sexo)}">${i.idade != null ? esc(i.idade) + ' anos' : '—'}</td>
      <td class="insc">${esc(i.inscritaEm)}</td>
      <td class="kit">${st}</td>
      <td class="acao-td">${acao}</td>
    </tr>`;
  }

  $('#busca').addEventListener('input', render);
  $('#ordem').addEventListener('change', render);
  document.querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => {
    document.querySelectorAll('.chip').forEach(x => x.classList.toggle('ativo', x === c));
    filtro = c.dataset.filtro;
    render();
  }));

  // ---------- confirmar / desfazer retirada ----------
  $('#linhas').addEventListener('click', async e => {
    const b = e.target.closest('.acao');
    if (!b) return;
    const numero = b.dataset.num;
    const retirado = b.dataset.ret === '1';
    const item = lista.find(i => i.numero === numero);
    if (!retirado && !confirm(`Desfazer a retirada do kit de ${item ? item.nome : 'nº ' + numero}?`)) return;
    b.disabled = true;
    try {
      await API.chamar({ action: 'confirmar', senha, numero, retirado });
      if (item) {
        item.kitRetirado = retirado;
        const d = new Date(), p = n => String(n).padStart(2, '0');
        item.retiradoEm = retirado ? `${hojeBR()} ${p(d.getHours())}:${p(d.getMinutes())}` : '';
      }
      render();
      toast(retirado ? `Kit de ${item ? item.nome.split(' ')[0] : 'nº ' + numero} confirmado ✓` : 'Retirada desfeita');
    } catch (err) {
      b.disabled = false;
      toast(err.message, true);
    }
  });

  // ---------- exportar CSV (abre no Excel / Google Sheets) ----------
  $('#exportar').addEventListener('click', () => {
    const cab = ['Nº', 'Nome', 'Sexo', 'Data de nascimento', 'Idade', 'Inscrito em', 'Kit retirado', 'Retirado em'];
    const cel = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const linhas = [...lista].sort((a, b) => a.numero.localeCompare(b.numero)).map(i =>
      [i.numero, i.nome, i.sexo, i.nascimento, i.idade, i.inscritaEm, i.kitRetirado ? 'Sim' : 'Não', i.retiradoEm].map(cel).join(';'));
    const csv = '﻿' + [cab.map(cel).join(';'), ...linhas].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `inscricoes-corrida-natal-por-elas-${hojeBR().replace(/\//g, '-')}.csv` });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  let tt;
  function toast(msg, erro) {
    const t = $('#toast');
    t.textContent = msg; t.classList.toggle('erro', !!erro); t.classList.add('ativo');
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove('ativo'), 2600);
  }
})();
