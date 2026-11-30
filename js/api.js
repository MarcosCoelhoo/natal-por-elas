// Comunicação com o Google Apps Script (planilha) ou modo demonstração.
(function () {
  const URL = (window.CORRIDA_CONFIG && window.CORRIDA_CONFIG.API_URL || '').trim();
  const DEMO = !URL;

  async function chamar(payload) {
    if (DEMO) return demo(payload);
    let resp;
    try {
      // text/plain evita a checagem de CORS do navegador com o Apps Script
      resp = await fetch(URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        redirect: 'follow'
      });
    } catch (e) {
      throw new Error('Sem conexão. Verifique sua internet e tente de novo.');
    }
    const dados = await resp.json().catch(() => ({ ok: false, erro: 'Resposta inválida do servidor.' }));
    if (!dados.ok) throw new Error(dados.erro || 'Algo deu errado. Tente novamente.');
    return dados;
  }

  // ---------- MODO DEMONSTRAÇÃO (sem planilha) ----------
  const KEY = 'corrida-natal-demo';
  const ler = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const salvar = l => { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) {} };
  const agora = () => {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
  };
  const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

  async function demo(p) {
    await new Promise(r => setTimeout(r, 500));
    const lista = ler();
    if (p.action === 'inscrever') {
      const [a, m, d] = String(p.nascimento).split('-');
      const nasc = `${d}/${m}/${a}`;
      const existe = lista.find(i => norm(i.nome) + nasc === norm(p.nome) + i.nascimento);
      if (existe) return { ok: true, jaInscrita: true, numero: existe.numero, nome: existe.nome };
      const numero = String(lista.length + 1).padStart(4, '0');
      const hoje = new Date(); const dn = new Date(+a, +m - 1, +d);
      let idade = hoje.getFullYear() - dn.getFullYear();
      if (hoje < new Date(hoje.getFullYear(), dn.getMonth(), dn.getDate())) idade--;
      lista.push({ numero, nome: p.nome.trim(), sexo: p.sexo, nascimento: nasc, idade, inscritaEm: agora(), kitRetirado: false, retiradoEm: '' });
      salvar(lista);
      return { ok: true, jaInscrita: false, numero, nome: p.nome.trim() };
    }
    if (p.senha !== 'demo') throw new Error('Senha incorreta. (No modo demonstração a senha é "demo".)');
    if (p.action === 'listar') {
      if (!lista.length) { salvar(exemplo()); return { ok: true, inscricoes: exemplo(), atualizadoEm: agora() }; }
      return { ok: true, inscricoes: lista, atualizadoEm: agora() };
    }
    if (p.action === 'confirmar') {
      const i = lista.find(x => x.numero === p.numero);
      if (!i) throw new Error('Inscrição não encontrada.');
      i.kitRetirado = p.retirado !== false; i.retiradoEm = i.kitRetirado ? agora() : '';
      salvar(lista);
      return { ok: true };
    }
    throw new Error('Ação desconhecida.');
  }

  function exemplo() {
    const nomes = [
      ['Maria da Silva Souza', 'Feminino', '12/03/1994', 32], ['Ana Paula Ferreira Lima', 'Feminino', '05/08/1988', 38],
      ['Juliana Costa Pinheiro', 'Feminino', '21/11/2001', 25], ['Rosilene Santos Barbosa', 'Feminino', '14/02/1979', 47],
      ['Carlos Eduardo Melo', 'Masculino', '30/06/1997', 29], ['Francisca Alves Moraes', 'Feminino', '09/09/1985', 41],
      ['Larissa Gomes Cardoso', 'Feminino', '18/04/2003', 23], ['Edileuza Matos Ribeiro', 'Feminino', '02/12/1972', 53]
    ];
    return nomes.map((n, i) => ({
      numero: String(i + 1).padStart(4, '0'), nome: n[0], sexo: n[1], nascimento: n[2], idade: n[3],
      inscritaEm: `2${8 + (i > 4 ? 1 : 0)}/11/2026 ${String(9 + i).padStart(2, '0')}:${String(10 + i * 7).padStart(2, '0')}`,
      kitRetirado: i % 3 === 1, retiradoEm: i % 3 === 1 ? '05/12/2026 08:4' + i : ''
    }));
  }

  window.CorridaAPI = { chamar, DEMO };
})();
