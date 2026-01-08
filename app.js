// app.js

// *** MANTENHA SUA URL AQUI ***
const API_URL = "https://script.google.com/macros/s/AKfycby4zHK7mgMqkEhz-OztaHt1Xq1_17cX7QBhXWKuqfIias8O1_JoAFdsdW5JPuKBmmT-/exec"; 

let dadosCache = []; 
let pastas = {}; 
let itemSelecionado = null; 
let graficos = { pizza: null, barras: null }; // Armazena instâncias dos gráficos

document.addEventListener("DOMContentLoaded", () => {
    // 1. Configurações Iniciais
    const campoData = document.getElementById('data');
    if(campoData) campoData.valueAsDate = new Date();
    
    // 2. Busca e Dark Mode
    const inputBusca = document.getElementById('inputBusca');
    if(inputBusca) inputBusca.addEventListener('input', (e) => filtrarPastas(e.target.value));
    
    verificarModoEscuro(); // Carrega preferência salva

    carregarDados();
    setupEventListeners();
});

// --- MODO ESCURO (DARK MODE) ---
function alternarModoEscuro() {
    const html = document.documentElement;
    const isDark = html.classList.toggle('dark');
    const icone = document.getElementById('iconeTema');
    
    if (isDark) {
        icone.className = 'fas fa-sun text-yellow-300';
        localStorage.setItem('tema', 'dark');
    } else {
        icone.className = 'fas fa-moon text-white';
        localStorage.setItem('tema', 'light');
    }
    // Redesenha gráficos se estiverem visíveis para ajustar cor da fonte
    if (!document.getElementById('viewDashboard').classList.contains('hidden')) {
        renderizarGraficos(); 
    }
}

function verificarModoEscuro() {
    const temaSalvo = localStorage.getItem('tema');
    const icone = document.getElementById('iconeTema');
    
    if (temaSalvo === 'dark') {
        document.documentElement.classList.add('dark');
        icone.className = 'fas fa-sun text-yellow-300';
    } else {
        document.documentElement.classList.remove('dark');
        icone.className = 'fas fa-moon text-white';
    }
}

// --- DASHBOARD E GRÁFICOS ---
function alternarVisao() {
    const lista = document.getElementById('viewLista');
    const dashboard = document.getElementById('viewDashboard');
    const icone = document.getElementById('iconeVisao');
    const boxBusca = document.getElementById('boxBusca'); // Esconde busca no dashboard

    if (lista.classList.contains('hidden')) {
        // Voltar para Lista
        lista.classList.remove('hidden');
        dashboard.classList.add('hidden');
        boxBusca.classList.remove('opacity-0', 'pointer-events-none');
        icone.className = 'fas fa-chart-pie';
    } else {
        // Ir para Dashboard
        lista.classList.add('hidden');
        dashboard.classList.remove('hidden');
        boxBusca.classList.add('opacity-0', 'pointer-events-none');
        icone.className = 'fas fa-list-ul';
        renderizarGraficos();
    }
}

function renderizarGraficos() {
    // Cores baseadas no tema
    const isDark = document.documentElement.classList.contains('dark');
    const corTexto = isDark ? '#e2e8f0' : '#475569';
    
    // 1. Preparar Dados
    const nomes = Object.keys(pastas);
    const valoresPorPessoa = nomes.map(k => {
        // Soma apenas o que falta pagar (Status Pendente) de saídas
        return pastas[k].itens
            .filter(i => i.tipo === 'PAGAR' && i.status === 'PENDENTE')
            .reduce((acc, i) => {
                let hist = [];
                try { hist = JSON.parse(i.historico || "[]"); } catch(e){}
                let pago = hist.reduce((a,h)=> a + parseFloat(h.valor), 0);
                return acc + (parseFloat(i.valor) - pago);
            }, 0);
    });

    // Filtra quem não tem dívida para não poluir
    let labelsPizza = [];
    let dadosPizza = [];
    nomes.forEach((nome, i) => {
        if(valoresPorPessoa[i] > 0) {
            labelsPizza.push(nome);
            dadosPizza.push(valoresPorPessoa[i]);
        }
    });

    // Balanço Geral
    const totalR = parseFloat(document.getElementById('totalGeralReceber').innerText.replace('R$','').replace('.','').replace(',','.'));
    const totalP = parseFloat(document.getElementById('totalGeralPagar').innerText.replace('R$','').replace('.','').replace(',','.'));

    // 2. Renderizar Pizza (Gastos por Pessoa)
    const ctxPizza = document.getElementById('graficoPizza');
    if (graficos.pizza) graficos.pizza.destroy();
    
    graficos.pizza = new Chart(ctxPizza, {
        type: 'doughnut',
        data: {
            labels: labelsPizza,
            datasets: [{
                data: dadosPizza,
                backgroundColor: ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'right', labels: { color: corTexto, boxWidth: 12 } }
            }
        }
    });

    // 3. Renderizar Barras (Balanço)
    const ctxBarras = document.getElementById('graficoBarras');
    if (graficos.barras) graficos.barras.destroy();

    graficos.barras = new Chart(ctxBarras, {
        type: 'bar',
        data: {
            labels: ['A Receber', 'A Pagar'],
            datasets: [{
                label: 'Total',
                data: [totalR, totalP],
                backgroundColor: ['#10b981', '#ef4444'],
                borderRadius: 5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { ticks: { color: corTexto }, grid: { color: isDark ? '#334155' : '#e2e8f0' } },
                x: { ticks: { color: corTexto }, grid: { display: false } }
            }
        }
    });
}

// --- COMPARTILHAR COMPROVANTE (WHATSAPP) ---
function compartilharItem(historicoItem, nomeDescricao) {
    const texto = `✅ *Comprovante de Pagamento*\n\n📄 Item: ${nomeDescricao}\n💰 Valor: R$ ${historicoItem.valor.toFixed(2)}\n📅 Data: ${historicoItem.data}\n\n_Gerado pelo App Minhas Contas_`;
    
    // Tenta usar a API nativa do celular (mais chique)
    if (navigator.share) {
        navigator.share({
            title: 'Comprovante',
            text: texto
        }).catch(console.error);
    } else {
        // Se não der (PC), abre WhatsApp Web
        const url = `https://wa.me/?text=${encodeURIComponent(texto)}`;
        window.open(url, '_blank');
    }
}

// --- FUNÇÕES UTILITÁRIAS ---
function formatarDataBr(dataRaw) {
    if (!dataRaw) return "--/--/----";
    if (typeof dataRaw === 'string' && dataRaw.includes('/') && dataRaw.length === 10) return dataRaw;
    let d = new Date(dataRaw);
    if (isNaN(d.getTime())) return dataRaw;
    return d.toLocaleDateString('pt-BR', { timeZone: 'UTC' }); 
}

function mostrarToast(mensagem, tipo = 'sucesso') {
    const container = document.getElementById('toastContainer');
    if(!container) return alert(mensagem); 
    const toast = document.createElement('div');
    let cor = tipo === 'sucesso' ? 'bg-green-600' : 'bg-red-500';
    let icone = tipo === 'sucesso' ? 'fa-check-circle' : 'fa-exclamation-circle';
    toast.className = `${cor} text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 text-sm font-bold toast-enter pointer-events-auto min-w-[200px] justify-center mb-2`;
    toast.innerHTML = `<i class="fas ${icone}"></i> ${mensagem}`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.classList.remove('toast-enter');
        toast.classList.add('toast-exit');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function filtrarPastas(texto) {
    const termo = texto.toLowerCase();
    const cards = document.querySelectorAll('.card-pasta');
    cards.forEach(card => {
        const nome = card.getAttribute('data-nome').toLowerCase();
        card.style.display = nome.includes(termo) ? 'flex' : 'none';
    });
}

function getStatusData(dataString, status) {
    if (status === 'PAGO') return { cor: 'text-gray-400 dark:text-gray-500', texto: 'Pago', bg: '' };
    let dataVencimento = new Date(dataString);
    if (typeof dataString === 'string' && dataString.includes('/')) {
        const partes = dataString.split('/');
        dataVencimento = new Date(partes[2], partes[1] - 1, partes[0]);
    }
    const hoje = new Date();
    hoje.setHours(0,0,0,0);
    if (isNaN(dataVencimento.getTime())) return { cor: 'text-gray-400', bg: '', texto: '' };
    dataVencimento.setHours(0,0,0,0);

    if (dataVencimento < hoje) {
        return { cor: 'text-red-500', bg: 'bg-red-50 dark:bg-red-900/20', texto: 'Vencido' };
    } else if (dataVencimento.getTime() === hoje.getTime()) {
        return { cor: 'text-orange-500', bg: 'bg-orange-50 dark:bg-orange-900/20', texto: 'Vence Hoje' };
    } else {
        return { cor: 'text-gray-400 dark:text-gray-500', bg: '', texto: '' };
    }
}

// --- CARREGAMENTO DE DADOS ---
async function carregarDados() {
    const container = document.getElementById('containerPastas');
    const loading = document.getElementById('loading');
    if(container) container.innerHTML = '';
    if(loading) loading.classList.remove('hidden');

    try {
        const urlComCache = API_URL + "?t=" + new Date().getTime();
        const res = await fetch(urlComCache);
        dadosCache = await res.json();
        if(loading) loading.classList.add('hidden');

        pastas = {};
        let totalGeralR = 0; let totalGeralP = 0;

        dadosCache.forEach(item => {
            let chave = item.pessoa.trim(); 
            let valor = parseFloat(item.valor);
            let historico = [];
            try { historico = JSON.parse(item.historico || "[]"); } catch(e) {}
            let totalPago = historico.reduce((acc, h) => acc + parseFloat(h.valor), 0);
            let saldoItem = valor - totalPago;
            if (item.status === 'PAGO') saldoItem = 0; 

            if(!pastas[chave]) pastas[chave] = { nomeDisplay: item.pessoa, itens: [], saldo: 0 };
            pastas[chave].itens.push(item);

            if(item.status === 'PENDENTE') {
                if(item.tipo === 'RECEBER') { pastas[chave].saldo += saldoItem; totalGeralR += saldoItem; }
                else { pastas[chave].saldo -= saldoItem; totalGeralP += saldoItem; }
            }
        });

        document.getElementById('totalGeralReceber').innerText = totalGeralR.toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
        document.getElementById('totalGeralPagar').innerText = totalGeralP.toLocaleString('pt-BR', {style:'currency', currency:'BRL'});

        const nomes = Object.keys(pastas).sort();
        if(nomes.length === 0 && container) { container.innerHTML = '<div class="text-center text-gray-300 mt-20 opacity-50"><i class="fas fa-folder-open text-5xl mb-2"></i><br>Tudo limpo!</div>'; return; }

        nomes.forEach(chave => {
            const pasta = pastas[chave];
            const qtdPend = pasta.itens.filter(i => i.status === 'PENDENTE').length;
            let corSaldo = 'text-gray-400';
            if(pasta.saldo > 0) corSaldo = 'text-green-600';
            if(pasta.saldo < 0) corSaldo = 'text-red-600';

            const card = document.createElement('div');
            card.className = "card-pasta bg-white dark:bg-darkcard p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 active:scale-[0.98] transition cursor-pointer flex justify-between items-center mb-3 focusable-item";
            card.setAttribute('data-nome', pasta.nomeDisplay); card.setAttribute('tabindex', '0');
            card.addEventListener('keydown', (e) => { if (e.key === 'Enter') abrirPasta(chave); });
            card.onclick = () => abrirPasta(chave);
            
            card.innerHTML = `
                <div class="flex items-center gap-4 pointer-events-none">
                    <div class="w-12 h-12 bg-blue-50 dark:bg-slate-700 text-blue-600 dark:text-blue-300 rounded-full flex items-center justify-center text-lg shadow-sm border border-blue-100 dark:border-gray-600">
                        <i class="fas fa-folder"></i>
                    </div>
                    <div>
                        <h3 class="font-bold text-gray-800 dark:text-white text-lg leading-tight">${pasta.nomeDisplay}</h3>
                        <p class="text-xs text-gray-400 dark:text-gray-500 font-bold mt-0.5">${qtdPend} pendências</p>
                    </div>
                </div>
                <div class="text-right pointer-events-none">
                    <p class="text-[10px] text-gray-400 uppercase font-bold">Restante</p>
                    <p class="font-bold text-lg ${corSaldo}">${pasta.saldo.toLocaleString('pt-BR', {style:'currency', currency:'BRL'})}</p>
                </div>
            `;
            if(container) container.appendChild(card);
        });
    } catch (error) {
        if(loading) loading.innerText = "Offline";
        mostrarToast("Erro de conexão", "erro");
    }
}

function abrirPasta(chave) {
    const pasta = pastas[chave];
    document.getElementById('tituloPasta').innerText = pasta.nomeDisplay;
    let cor = pasta.saldo >= 0 ? 'text-green-600' : 'text-red-600';
    document.getElementById('saldoPasta').className = `text-2xl font-bold ${cor}`;
    document.getElementById('saldoPasta').innerText = pasta.saldo.toLocaleString('pt-BR', {style:'currency', currency:'BRL'});

    const lista = document.getElementById('listaItensPasta');
    lista.innerHTML = '';
    pasta.itens.sort((a,b) => (a.status === 'PENDENTE' ? -1 : 1));

    pasta.itens.forEach(item => {
        const statusData = getStatusData(item.data, item.status);
        const isPagar = item.tipo === 'PAGAR';
        const corIcone = isPagar ? 'text-red-500 bg-red-50 dark:bg-red-900/30' : 'text-green-500 bg-green-50 dark:bg-green-900/30';
        const icone = isPagar ? 'fa-arrow-up' : 'fa-arrow-down';
        const opacidade = item.status === 'PAGO' ? 'opacity-50 grayscale' : '';

        let historico = [];
        try { historico = JSON.parse(item.historico || "[]"); } catch(e) {}
        let totalPago = historico.reduce((acc, h) => acc + parseFloat(h.valor), 0);
        let valorOriginal = parseFloat(item.valor);
        let restante = valorOriginal - totalPago;
        if(item.status === 'PAGO') restante = 0;

        let tagParcela = '';
        if(item.parcela && item.parcela.includes('/')) {
            tagParcela = `<span class="bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 text-[10px] px-2 py-0.5 rounded-full font-bold ml-2 border border-blue-100 dark:border-blue-800">${item.parcela}</span>`;
        }

        let dataBonita = formatarDataBr(item.data); 
        let htmlDataStatus = dataBonita;
        if(statusData.texto) htmlDataStatus += ` <span class="${statusData.cor} font-bold ml-1">(${statusData.texto})</span>`;

        const card = document.createElement('div');
        card.className = `bg-white dark:bg-darkcard p-4 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 flex justify-between items-center ${opacidade} active:bg-gray-50 dark:active:bg-gray-800 transition cursor-pointer mb-2 focusable-item ${statusData.bg}`;
        card.setAttribute('tabindex', '0');
        card.addEventListener('keydown', (e) => { if (e.key === 'Enter') abrirAcaoItem(item); });
        card.onclick = () => abrirAcaoItem(item);
        
        card.innerHTML = `
            <div class="flex items-center gap-3 pointer-events-none">
                <div class="w-10 h-10 rounded-full ${corIcone} flex items-center justify-center text-sm border border-gray-100 dark:border-gray-600 shrink-0">
                    <i class="fas ${icone}"></i>
                </div>
                <div>
                    <div class="flex items-center flex-wrap">
                        <p class="font-bold text-gray-800 dark:text-white text-sm">${item.descricao}</p>
                        ${tagParcela}
                    </div>
                    <p class="text-xs text-gray-400 dark:text-gray-500 font-bold mt-0.5 flex items-center gap-1">
                        <i class="far fa-calendar-alt"></i> ${htmlDataStatus}
                    </p>
                </div>
            </div>
            <div class="text-right shrink-0 pointer-events-none">
                <p class="font-bold text-gray-800 dark:text-white text-sm">R$ ${valorOriginal.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</p>
                ${restante > 0 ? `<p class="text-xs text-red-500 font-bold mt-1">Falta: ${restante.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</p>` : `<span class="text-[9px] font-bold text-green-500 bg-green-100 dark:bg-green-900/30 px-2 rounded-full">OK</span>`}
            </div>
        `;
        lista.appendChild(card);
    });
    document.getElementById('modalPasta').classList.remove('hidden');
}

function abrirAcaoItem(item) {
    itemSelecionado = item;
    let historico = [];
    try { historico = JSON.parse(item.historico || "[]"); } catch(e) {}
    let totalPago = historico.reduce((acc, h) => acc + parseFloat(h.valor), 0);
    let valorTotal = parseFloat(item.valor);
    let restante = valorTotal - totalPago;
    if(restante < 0 || item.status === 'PAGO') restante = 0;

    let textoParcelaHtml = '';
    if(item.parcela && item.parcela.includes('/')) {
        let partes = item.parcela.replace(/[()]/g, '').split('/');
        let totalVezes = parseInt(partes[1]);
        if(totalVezes > 0) {
            let valorDeUmaParcela = valorTotal / totalVezes;
            textoParcelaHtml = `
                <p class="text-[12px] text-blue-500 dark:text-blue-300 font-bold mt-3 cursor-pointer hover:bg-blue-50 dark:hover:bg-slate-700 p-2 rounded-lg transition text-center border border-blue-100 dark:border-gray-600 flex justify-center items-center gap-2" 
                   onclick="usarValorParcela(${valorDeUmaParcela.toFixed(2)}, ${restante.toFixed(2)})">
                    <i class="fas fa-arrow-up"></i> Pagar parcela (${valorDeUmaParcela.toLocaleString('pt-BR', {style:'currency', currency:'BRL'})})
                </p>
            `;
        }
    }

    document.getElementById('acaoTitulo').innerText = item.descricao;
    let btnExcluir = document.getElementById('btnExcluirFlutuante');
    if (!btnExcluir) {
        btnExcluir = document.createElement('button');
        btnExcluir.id = 'btnExcluirFlutuante';
        btnExcluir.className = "absolute top-4 right-4 text-gray-300 hover:text-red-500 transition p-2";
        document.querySelector('#modalAcao .relative').appendChild(btnExcluir);
    }
    btnExcluir.innerHTML = '<i class="fas fa-trash-alt"></i>';
    btnExcluir.onclick = excluirItemAtual;

    let areaForm = document.getElementById('areaPagamentoDinamica');
    if (!areaForm) {
        areaForm = document.createElement('div');
        areaForm.id = 'areaPagamentoDinamica';
        const titulo = document.getElementById('acaoTitulo');
        titulo.parentNode.insertBefore(areaForm, titulo.nextSibling);
    }
    
    areaForm.innerHTML = `
        <div class="mt-4 bg-blue-50 dark:bg-slate-700/50 p-4 rounded-xl border border-blue-100 dark:border-gray-600 mb-6 text-center">
            <p class="text-[10px] text-blue-400 dark:text-blue-300 uppercase font-bold mb-1">Falta Pagar</p>
            <p class="text-3xl font-bold text-blue-700 dark:text-blue-100">R$ ${restante.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</p>
        </div>

        <div class="mb-2 text-left">
             <label class="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase mb-2 ml-1">Valor a ser pago agora:</label>
             <input type="number" id="inputFinalDoPagamento" 
                class="w-full p-4 border-2 border-gray-100 dark:border-gray-600 dark:bg-slate-700 dark:text-white rounded-xl text-3xl font-bold text-gray-800 outline-none focus:border-green-500 transition bg-white shadow-sm placeholder-gray-300 text-center" 
                placeholder="0,00" 
                step="0.01">
             ${textoParcelaHtml}
        </div>
    `;
    document.getElementById('modalAcao').classList.remove('hidden');
    setTimeout(() => { const input = document.getElementById('inputFinalDoPagamento'); if(input) input.focus(); }, 100);
}

function usarValorParcela(valorParcela, valorRestanteTotal) {
    const input = document.getElementById('inputFinalDoPagamento');
    if (valorRestanteTotal < valorParcela) input.value = valorRestanteTotal.toFixed(2);
    else input.value = valorParcela.toFixed(2);
    input.classList.add('ring-4', 'ring-blue-200');
    setTimeout(() => input.classList.remove('ring-4', 'ring-blue-200'), 300);
}

async function realizarPagamento() {
    const input = document.getElementById('inputFinalDoPagamento');
    if(!input) return;
    let valorTexto = String(input.value).trim().replace(',', '.');
    const valorPago = parseFloat(valorTexto);
    if(isNaN(valorPago) || valorPago <= 0) { mostrarToast("Valor inválido", "erro"); return; }

    const btn = document.getElementById('btnConfirmarPagamento');
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processando...';
    btn.disabled = true;

    try {
        await fetch(API_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'pagar', id: itemSelecionado.id, valorPago: valorPago })
        });
        mostrarToast(`Pago: R$ ${valorPago.toFixed(2)}`, "sucesso");
        document.getElementById('modalAcao').classList.add('hidden');
        document.getElementById('modalPasta').classList.add('hidden');
        carregarDados();
    } catch (e) { mostrarToast("Erro ao conectar", "erro"); console.error(e); } 
    finally { btn.innerHTML = originalText; btn.disabled = false; }
}

async function excluirItemAtual() {
    if(!itemSelecionado) return;
    if(confirm(`Tem certeza que deseja EXCLUIR "${itemSelecionado.descricao}"?`)) {
        const btn = document.getElementById('btnExcluirFlutuante');
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
        try {
            await fetch(API_URL, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'excluir', id: itemSelecionado.id })
            });
            mostrarToast("Item excluído!", "sucesso");
            document.getElementById('modalAcao').classList.add('hidden');
            document.getElementById('modalPasta').classList.add('hidden');
            carregarDados();
        } catch (e) { mostrarToast("Erro ao excluir", "erro"); btn.innerHTML = '<i class="fas fa-trash-alt"></i>'; }
    }
}

// Histórico com Botão Compartilhar
function abrirHistorico() {
    const nomePastaAtual = document.getElementById('tituloPasta').innerText;
    const chaves = Object.keys(pastas);
    const chaveEncontrada = chaves.find(k => pastas[k].nomeDisplay === nomePastaAtual);
    if (!chaveEncontrada) return;

    const pasta = pastas[chaveEncontrada];
    const listaH = document.getElementById('listaHistorico');
    document.getElementById('nomeHistorico').innerText = pasta.nomeDisplay;
    listaH.innerHTML = '';

    let extrato = [];
    pasta.itens.forEach(item => {
        extrato.push({ tipo: 'DIVIDA', data: item.data, desc: item.descricao, valor: parseFloat(item.valor) });
        let historico = [];
        try { historico = JSON.parse(item.historico || "[]"); } catch(e) {}
        // Adiciona objeto original de histórico para poder compartilhar
        historico.forEach(pag => extrato.push({ tipo: 'PAGAMENTO', data: pag.data, desc: `Pgto: ${item.descricao}`, valor: parseFloat(pag.valor), raw: pag, itemDesc: item.descricao }));
    });

    extrato.sort((a,b) => {
        let da = new Date(formatarDataBr(a.data).split('/').reverse().join('-'));
        let db = new Date(formatarDataBr(b.data).split('/').reverse().join('-'));
        return db - da;
    });

    if (extrato.length === 0) listaH.innerHTML = '<div class="text-center mt-10 text-gray-400">Vazio</div>';
    else extrato.forEach(mov => {
        let cor = mov.tipo === 'DIVIDA' ? 'text-red-500' : 'text-green-500';
        let sinal = mov.tipo === 'DIVIDA' ? '-' : '+';
        let dataFormatada = formatarDataBr(mov.data);
        
        // Botão Compartilhar (Só para pagamentos)
        let btnShare = '';
        if(mov.tipo === 'PAGAMENTO') {
            // Passamos os dados via atributos data- para evitar problemas com aspas no HTML
            btnShare = `<button class="ml-2 text-gray-400 hover:text-blue-500 transition" onclick="compartilharItem({valor: ${mov.valor}, data: '${dataFormatada}'}, '${mov.itemDesc}')"><i class="fas fa-share-alt"></i></button>`;
        }

        const div = document.createElement('div');
        div.className = "bg-white dark:bg-darkcard p-3 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 flex justify-between items-center";
        div.innerHTML = `
            <div><p class="font-bold text-gray-700 dark:text-gray-200 text-sm">${mov.desc}</p><p class="text-xs text-gray-400">${dataFormatada}</p></div>
            <div class="flex items-center"><span class="font-bold ${cor}">${sinal} R$ ${mov.valor.toFixed(2)}</span>${btnShare}</div>
        `;
        listaH.appendChild(div);
    });
    document.getElementById('modalHistorico').classList.remove('hidden');
}
function fecharHistorico() { document.getElementById('modalHistorico').classList.add('hidden'); }

// Compartilhar WhatsApp
function compartilharItem(dados, descricao) {
    const texto = `✅ *Comprovante de Pagamento*\n\n📄 Item: ${descricao}\n💰 Valor: R$ ${dados.valor.toFixed(2)}\n📅 Data: ${dados.data}\n\n_Gerado pelo App Minhas Contas_`;
    if (navigator.share) {
        navigator.share({ title: 'Comprovante', text: texto }).catch(console.error);
    } else {
        window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank');
    }
}

document.getElementById('formFinanceiro').onsubmit = async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btnSalvar');
    const originalText = btn.innerText;
    btn.innerText = 'Salvando...'; btn.disabled = true;
    const nome = document.getElementById('inputPessoa').value;
    const valor = parseFloat(document.getElementById('valor').value);
    const tipo = document.querySelector('input[name="tipo"]:checked').value;
    const dataRaw = document.getElementById('data').value;
    let descricao = document.getElementById('descricaoItem').value;
    if(!descricao) descricao = nome; 
    if(!nome) { mostrarToast("Digite o nome", "erro"); btn.innerText = originalText; btn.disabled = false; return; }
    let txtParcela = "";
    if(document.getElementById('checkParcelado').checked) { const total = document.getElementById('qtdParcelas').value; if(total) txtParcela = `(0/${total})`; }
    let d = new Date(dataRaw + 'T12:00:00');
    let dataF = `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`;
    try {
        await fetch(API_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'criar', lista: [{ id: crypto.randomUUID(), data: dataF, tipo: tipo, pessoa: nome, descricao: descricao, valor: valor, parcela: txtParcela }] }) });
        mostrarToast("Salvo com sucesso!", "sucesso"); document.getElementById('formFinanceiro').reset(); document.getElementById('modalCadastro').classList.add('hidden'); carregarDados();
    } catch (error) { mostrarToast("Erro ao salvar", "erro"); } finally { btn.innerText = originalText; btn.disabled = false; }
};

function setupEventListeners() {
    document.getElementById('btnReload').onclick = carregarDados;
    document.getElementById('btnAbrirModalCadastro').onclick = () => document.getElementById('modalCadastro').classList.remove('hidden');
    document.getElementById('btnFecharModalCadastro').onclick = () => document.getElementById('modalCadastro').classList.add('hidden');
    document.getElementById('btnFecharModalPasta').onclick = () => document.getElementById('modalPasta').classList.add('hidden');
    document.getElementById('btnFecharModalAcao').onclick = () => document.getElementById('modalAcao').classList.add('hidden');
    document.getElementById('checkParcelado').onchange = (e) => { const area = document.getElementById('areaParcelas'); if(e.target.checked) area.classList.remove('hidden'); else { area.classList.add('hidden'); document.getElementById('qtdParcelas').value = ""; document.getElementById('infoCalculoParcela').innerText = ""; } };
    const calcParcela = () => { const v = parseFloat(document.getElementById('valor').value); const q = parseInt(document.getElementById('qtdParcelas').value); if(v && q > 0) document.getElementById('infoCalculoParcela').innerText = `${q}x de ${(v/q).toFixed(2)}`; else document.getElementById('infoCalculoParcela').innerText = ""; };
    document.getElementById('valor').addEventListener('input', calcParcela); document.getElementById('qtdParcelas').addEventListener('input', calcParcela);
    document.getElementById('btnToggleDropdown').onclick = toggleDropdown; document.getElementById('btnConfirmarPagamento').onclick = realizarPagamento;
}
function toggleDropdown() { const dropdown = document.getElementById('dropdownPessoas'); const lista = document.getElementById('listaSugestoes'); if (!dropdown.classList.contains('hidden')) { dropdown.classList.add('hidden'); return; } const nomes = Object.keys(pastas).sort(); lista.innerHTML = ''; if (nomes.length === 0) lista.innerHTML = '<li class="p-3 text-gray-400 text-sm">Vazio</li>'; else nomes.forEach(n => { const li = document.createElement('li'); li.className = "px-4 py-3 hover:bg-gray-50 cursor-pointer text-gray-700 border-b"; li.innerHTML = n; li.onclick = () => { document.getElementById('inputPessoa').value = n; dropdown.classList.add('hidden'); }; lista.appendChild(li); }); dropdown.classList.remove('hidden'); }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { ['modalCadastro', 'modalPasta', 'modalAcao', 'modalHistorico'].forEach(id => document.getElementById(id).classList.add('hidden')); } if (e.key === 'F2' || e.key === 'Insert') { e.preventDefault(); document.getElementById('btnAbrirModalCadastro').click(); setTimeout(() => document.getElementById('inputPessoa').focus(), 100); } if (['ArrowUp', 'ArrowDown'].includes(e.key)) { const modalsAbertos = document.querySelectorAll('.fixed:not(.hidden)'); if (modalsAbertos.length === 0) { e.preventDefault(); navegarLista('containerPastas', e.key); } else if (!document.getElementById('modalPasta').classList.contains('hidden')) { e.preventDefault(); navegarLista('listaItensPasta', e.key); } } });
function navegarLista(containerId, key) { const container = document.getElementById(containerId); if (!container) return; const items = Array.from(container.querySelectorAll('.focusable-item')); if (items.length === 0) return; const activeElement = document.activeElement; let currentIndex = items.indexOf(activeElement); if (key === 'ArrowDown') { const nextIndex = (currentIndex === -1 || currentIndex === items.length - 1) ? 0 : currentIndex + 1; items[nextIndex].focus(); items[nextIndex].scrollIntoView({ behavior: 'smooth', block: 'center' }); } else if (key === 'ArrowUp') { const prevIndex = (currentIndex <= 0) ? items.length - 1 : currentIndex - 1; items[prevIndex].focus(); items[prevIndex].scrollIntoView({ behavior: 'smooth', block: 'center' }); } }