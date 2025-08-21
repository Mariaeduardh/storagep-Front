const API_URL = 'https://storagepro.onrender.com';

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById('formProduto');
  const tabela = document.querySelector('#tabelaProdutos tbody');

  const spanFat = document.getElementById('fat');
  const spanVendidos = document.getElementById('vendidos');
  const spanMaisVendido = document.getElementById('maisVendido');
  const btnLimparEstoque = document.getElementById('btnLimparEstoque');
  const btnReload = document.getElementById('btnReload');

  const ctxGrafico = document.getElementById('graficoVendas')?.getContext('2d');
  let chartInstance; 

  let produtos = [];
  let vendas = [];

  async function carregarProdutos() {
    try {
      const res = await fetch(`${API_URL}/produtos`);
      if (!res.ok) { alert('Falha ao carregar produtos'); return; }
      produtos = await res.json();
      atualizarTabela();
    } catch (err) {
      console.error(err);
      alert('Erro ao carregar produtos');
    }
  }

  function atualizarTabela() {
    tabela.innerHTML = '';
    produtos.forEach(produto => {
      const tr = document.createElement('tr');
      if ((produto.quantidade ?? 0) === 0) tr.classList.add('fora-estoque');

      tr.innerHTML = `
        <td>${produto.nome}</td>
        <td>${produto.categoria || '-'}</td>
        <td>${produto.quantidade}</td>
        <td>R$ ${Number(produto.preco_venda).toFixed(2)}</td>
        <td>${produto.validade ? new Date(produto.validade).toLocaleDateString() : '-'}</td>
        <td></td>
      `;

      const tdAcoes = tr.querySelector('td:last-child');

      const btnVender = document.createElement('button');
      btnVender.textContent = 'Vender';
      btnVender.disabled = (produto.quantidade ?? 0) === 0;
      btnVender.addEventListener('click', () => venderProduto(produto.id));
      tdAcoes.appendChild(btnVender);

      const btnEditar = document.createElement('button');
      btnEditar.textContent = 'Editar';
      btnEditar.addEventListener('click', () => editarProduto(produto));
      tdAcoes.appendChild(btnEditar);

      const btnRemover = document.createElement('button');
      btnRemover.textContent = 'Remover';
      btnRemover.addEventListener('click', () => removerProduto(produto.id));
      tdAcoes.appendChild(btnRemover);

      tabela.appendChild(tr);
    });
  }

  async function venderProduto(id) {
    const qtd = parseInt(prompt('Quantidade vendida:'), 10);
    if (!qtd || qtd <= 0) return;

    try {
      const res = await fetch(`${API_URL}/vendas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ produto_id: id, quantidade: qtd })
      });
      if (!res.ok) { alert('Erro ao vender'); return; }
      await carregarProdutos();
      await carregarRelatorio();
    } catch (err) {
      console.error(err);
      alert('Erro ao vender produto');
    }
  }

  async function removerProduto(id) {
    if (!confirm('Deseja remover este produto?')) return;
    try {
      const res = await fetch(`${API_URL}/produtos/${id}`, { method: 'DELETE' });
      if (!res.ok) { alert('Erro ao remover'); return; }
      await carregarProdutos();
      await carregarRelatorio();
    } catch (err) {
      console.error(err);
      alert('Erro ao remover produto');
    }
  }

  async function editarProduto(produto) {
    const novoNome = prompt('Novo nome:', produto.nome);
    if (!novoNome) return;

    const payload = { ...produto, nome: novoNome };
    try {
      const res = await fetch(`${API_URL}/produtos/${produto.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) { alert('Erro ao editar'); return; }
      await carregarProdutos();
      await carregarRelatorio();
    } catch (err) {
      console.error(err);
      alert('Erro ao editar produto');
    }
  }

  async function carregarRelatorio() {
    try {
      const res = await fetch(`${API_URL}/relatorio`);
      if (!res.ok) return;
      const r = await res.json();

      spanFat.textContent = Number(r.faturamento || 0).toFixed(2);
      spanVendidos.textContent = r.itens_vendidos || 0;
      spanMaisVendido.textContent = r.produto_mais_vendido
        ? `${r.produto_mais_vendido.nome} (${r.produto_mais_vendido.qtd})`
        : '-';

      const produtosGrafico = r.produtos || [];

      if (ctxGrafico) {
        const labels = produtosGrafico.map(p => p.nome);
        const data = produtosGrafico.map(p => p.qtd);

        if (chartInstance) chartInstance.destroy();

        chartInstance = new Chart(ctxGrafico, {
          type: 'bar',
          data: {
            labels,
            datasets: [{
              label: 'Itens vendidos',
              data,
              backgroundColor: '#1abc9c'
            }]
          },
          options: {
            responsive: true,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true } }
          }
        });
      }

    } catch (err) {
      console.error(err);
    }
  }

  form?.addEventListener('submit', async ev => {
    ev.preventDefault();

    const nomeEl = document.getElementById('nome');
    const categoriaEl = document.getElementById('categoria');
    const quantidadeEl = document.getElementById('quantidade');
    const precoCompraEl = document.getElementById('precoCompra');
    const precoVendaEl = document.getElementById('precoVenda');
    const validadeEl = document.getElementById('validade');

    if (!nomeEl || !quantidadeEl || !precoCompraEl || !precoVendaEl) return;

    const payload = {
      nome: nomeEl.value.trim(),
      categoria: categoriaEl?.value.trim() || null,
      quantidade: parseInt(quantidadeEl.value, 10),
      preco_compra: parseFloat(precoCompraEl.value),
      preco_venda: parseFloat(precoVendaEl.value),
      validade: validadeEl?.value || null
    };

    try {
      const res = await fetch(`${API_URL}/produtos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) { alert('Erro ao cadastrar'); return; }
      form.reset();
      await carregarProdutos();
      await carregarRelatorio();
    } catch (err) {
      console.error(err);
      alert('Erro ao cadastrar produto');
    }
  });

  btnLimparEstoque?.addEventListener('click', async () => {
    if (!confirm('Tem certeza que quer zerar todo o estoque?')) return;

    try {
      for (const produto of produtos) {
        await fetch(`${API_URL}/produtos/${produto.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...produto, quantidade: 0 })
        });
        produto.quantidade = 0;
      }
      vendas = [];
      atualizarTabela();
      alert('Estoque zerado!');
    } catch (error) {
      console.error(error);
      alert('Erro ao limpar estoque');
    }
  });

  btnReload?.addEventListener('click', async () => {
    produtos = [];
    await carregarProdutos();
    await carregarRelatorio();
  });

  (async function init() {
    await carregarProdutos();
    await carregarRelatorio();
  })();
});
