// Página de inscrição
(function () {
  const $ = s => document.querySelector(s);
  const form = $('#form');
  const nome = $('#nome');
  const nasc = $('#nascimento');
  const ciente = $('#ciente');
  const btn = $('#enviar');
  const alerta = $('#alerta');

  // Inscrições encerradas: troca o formulário pelo aviso
  if (window.CORRIDA_CONFIG && window.CORRIDA_CONFIG.INSCRICOES_ABERTAS === false) {
    $('#etapa-form').hidden = true;
    $('#etapa-fechada').hidden = false;
    return;
  } else {
    $('#cta').firstChild.textContent = 'Quero me inscrever';
  }

  if (window.CorridaAPI.DEMO) {
    const a = document.createElement('div');
    a.className = 'demo-aviso';
    a.textContent = 'Modo demonstração · planilha não conectada';
    document.body.appendChild(a);
  }

  // Máscara dd/mm/aaaa
  nasc.addEventListener('input', () => {
    const d = nasc.value.replace(/\D/g, '').slice(0, 8);
    let v = d;
    if (d.length > 4) v = `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
    else if (d.length > 2) v = `${d.slice(0, 2)}/${d.slice(2)}`;
    nasc.value = v;
  });

  function dataISO(txt) {
    const m = String(txt).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) return null;
    const [_, d, mes, a] = m.map(Number);
    const dt = new Date(a, mes - 1, d);
    if (dt.getFullYear() !== a || dt.getMonth() !== mes - 1 || dt.getDate() !== d) return null;
    const hoje = new Date();
    if (dt > hoje || a < hoje.getFullYear() - 110) return null;
    return `${a}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  function marcar(campo, erro) {
    const el = form.querySelector(`[data-campo="${campo}"]`);
    el.classList.toggle('erro', erro);
  }

  // limpa o erro enquanto a pessoa corrige
  form.addEventListener('input', e => {
    const c = e.target.closest('[data-campo]');
    if (c) c.classList.remove('erro');
    alerta.classList.remove('ativo');
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const n = nome.value.replace(/\s+/g, ' ').trim();
    const sexo = (form.querySelector('input[name="sexo"]:checked') || {}).value;
    const iso = dataISO(nasc.value);

    const erros = {
      nome: n.length < 5 || !n.includes(' '),
      sexo: !sexo,
      nascimento: !iso,
      ciente: !ciente.checked
    };
    Object.entries(erros).forEach(([k, v]) => marcar(k, v));
    const primeiro = Object.keys(erros).find(k => erros[k]);
    if (primeiro) {
      if (primeiro === 'ciente') mostrarErro('Marque a confirmação para continuar.');
      const alvo = form.querySelector(`[data-campo="${primeiro}"] input`);
      alvo && alvo.focus();
      return;
    }

    carregando(true);
    try {
      const r = await window.CorridaAPI.chamar({
        action: 'inscrever', nome: n, sexo, nascimento: iso, site: form.site.value
      });
      mostrarSucesso(r);
    } catch (err) {
      mostrarErro(err.message);
    } finally {
      carregando(false);
    }
  });

  function carregando(on) {
    btn.disabled = on;
    btn.classList.toggle('carregando', on);
    btn.querySelector('.txt').textContent = on ? 'Enviando…' : 'Confirmar inscrição';
  }

  function mostrarErro(msg) {
    alerta.textContent = msg;
    alerta.classList.add('ativo');
  }

  function mostrarSucesso(r) {
    $('#ok-numero').textContent = 'Nº ' + r.numero;
    $('#ok-nome').textContent = r.nome;
    $('#ok-titulo').textContent = r.jaInscrita ? 'Você já tem inscrição!' : 'Inscrição realizada!';
    $('#ok-intro').textContent = r.jaInscrita
      ? 'Encontramos uma inscrição com esse nome e data de nascimento.'
      : 'Falta pouco: confirme sua vaga no sábado.';
    $('#etapa-form').hidden = true;
    const ok = $('#etapa-ok');
    ok.classList.add('ativo');
    document.getElementById('inscricao').scrollIntoView({ behavior: 'smooth', block: 'start' });
    ok.focus({ preventScroll: true });
  }

  $('#outra').addEventListener('click', () => {
    form.reset();
    $('#etapa-ok').classList.remove('ativo');
    $('#etapa-form').hidden = false;
    document.getElementById('inscricao').scrollIntoView({ behavior: 'smooth', block: 'start' });
    nome.focus({ preventScroll: true });
  });
})();
