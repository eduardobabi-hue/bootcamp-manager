// ==================== ESTADO GLOBAL ====================
let currentAtleta = null;
let charts = { radar: null, evolucao: null, diaNoite: null, mapas: null };
let atletaEditando = null;

// ==================== NAVEGAÇÃO ====================
function showPage(pageName, el) {
    document.querySelectorAll('.menu-item').forEach(i => i.classList.remove('active'));
    const menuItem = el ? el.closest('.menu-item') : null;
    if (menuItem) menuItem.classList.add('active');
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById(`page-${pageName}`).classList.add('active');
    
    if (pageName === 'scout') { loadAtletasSelect(); carregarPeriodosScout(); }
    if (pageName === 'ranking') { carregarPeriodos(); loadRanking(); }
    if (pageName === 'atletas') loadAtletas();
    if (pageName === 'historico') loadHistorico();
    if (pageName === 'partidas') loadEquipesPartida();
    if (pageName === 'equipes') loadEquipesLogos();
    if (pageName === 'scout-equipe') { carregarEquipesScout(); carregarPeriodosScout(); }
}

// ==================== EQUIPES & LOGOS ====================
async function loadEquipesLogos() {
    // Carregar equipes para o dropdown
    const rEq = await fetch('/api/equipes');
    const equipes = await rEq.json();
    const select = document.getElementById('logo-equipe');
    select.innerHTML = '<option value="">Escolha uma equipe...</option>' + equipes.map(e => `<option value="${e}">${e}</option>`).join('');
    
    // Carregar logos existentes
    const rLogos = await fetch('/api/equipes/logos');
    const logos = await rLogos.json();
    
    const container = document.getElementById('equipes-logos-lista');
    container.innerHTML = '';
    
    // Criar um map de logos
    const logosMap = {};
    logos.forEach(l => logosMap[l.nome_equipe] = l.caminho_logo);
    
    // Mostrar todas as equipes
    equipes.forEach(eq => {
        const logo = logosMap[eq];
        const logoUrl = logo ? `/uploads/${logo.split('/').pop()}` : '';
        
        container.innerHTML += `
            <div class="content-card">
                <div style="text-align: center;">
                    ${logoUrl ? 
                        `<img src="${logoUrl}" style="width: 100px; height: 100px; border-radius: 12px; object-fit: cover; border: 2px solid rgba(102, 126, 234, 0.5); margin-bottom: 15px;">` :
                        `<div style="width: 100px; height: 100px; border-radius: 12px; background: linear-gradient(135deg, #667eea, #764ba2); display: flex; align-items: center; justify-content: center; font-size: 40px; margin: 0 auto 15px;">🏢</div>`
                    }
                    <h3 style="margin-bottom: 5px;">${eq}</h3>
                    <p style="color: #888; font-size: 13px;">${logo ? 'Logo cadastrada' : 'Sem logo'}</p>
                </div>
            </div>
        `;
    });
}

function previewLogo() {
    const input = document.getElementById('logo-arquivo');
    const preview = document.getElementById('logo-preview');
    const img = document.getElementById('logo-preview-img');
    
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = e => {
            img.src = e.target.result;
            preview.style.display = 'block';
        };
        reader.readAsDataURL(input.files[0]);
    }
}

async function salvarLogo() {
    const equipe = document.getElementById('logo-equipe').value;
    const arquivo = document.getElementById('logo-arquivo');
    
    if (!equipe) {
        alert('Selecione uma equipe!');
        return;
    }
    
    if (!arquivo.files || !arquivo.files[0]) {
        alert('Selecione um arquivo de logo!');
        return;
    }
    
    const formData = new FormData();
    formData.append('file', arquivo.files[0]);
    formData.append('equipe', equipe);
    
    try {
        const res = await fetch('/api/upload/logo', {
            method: 'POST',
            body: formData
        });
        
        if (res.ok) {
            alert('✅ Logo salva com sucesso!');
            document.getElementById('logo-equipe').value = '';
            document.getElementById('logo-arquivo').value = '';
            document.getElementById('logo-preview').style.display = 'none';
            loadEquipesLogos();
        } else {
            const err = await res.json();
            alert(err.error || 'Erro ao salvar logo');
        }
    } catch (error) {
        console.error('Erro:', error);
        alert('Erro ao fazer upload da logo');
    }
}

// ==================== ATLETAS ====================
async function loadAtletas() {
    const res = await fetch('/api/atletas');
    const atletas = await res.json();
    const c = document.getElementById('atletas-list');
    c.innerHTML = atletas.map(a => {
        const foto = a.caminho_foto ? `/uploads/${a.caminho_foto.split('/').pop()}` : '';
        return `<div class="content-card">
            <div style="display:flex;gap:20px;margin-bottom:15px">
                ${foto ? `<img src="${foto}" style="width:80px;height:80px;border-radius:12px;object-fit:cover;border:2px solid rgba(102,126,234,0.5)">` : 
                `<div style="width:80px;height:80px;border-radius:12px;background:linear-gradient(135deg,#667eea,#764ba2);display:flex;align-items:center;justify-content:center;font-size:36px">👤</div>`}
                <div style="flex:1"><h3>${a.nome}</h3><p style="color:#888">${a.equipe||'Sem Equipe'}</p></div>
            </div>
            <div style="display:flex;gap:10px">
                <button class="btn btn-primary" onclick="verScout(${a.id})" style="flex:1;padding:10px;font-size:13px">📊 Scout</button>
                <button class="btn" onclick="editarAtleta(${a.id})" style="flex:1;padding:10px;font-size:13px;background:rgba(255,255,255,0.05)">✏️ Editar</button>
                <button class="btn" onclick="deletarAtleta(${a.id})" style="padding:10px;background:rgba(211,47,47,0.2);color:#f87171">🗑️</button>
            </div>
        </div>`;
    }).join('');
}

function toggleFormAtleta() {
    const f = document.getElementById('form-atleta');
    f.style.display = f.style.display === 'none' ? 'block' : 'none';
}

function previewFoto() {
    const i = document.getElementById('atleta-foto');
    const p = document.getElementById('foto-preview');
    const img = document.getElementById('foto-preview-img');
    if (i.files && i.files[0]) {
        const r = new FileReader();
        r.onload = e => { img.src = e.target.result; p.style.display = 'block'; };
        r.readAsDataURL(i.files[0]);
    }
}

async function salvarAtleta() {
    const nome = document.getElementById('atleta-nome').value;
    const equipe = document.getElementById('atleta-equipe').value;
    const fotoInput = document.getElementById('atleta-foto');
    const idEdit = document.getElementById('atleta-id-edit').value;
    if (!nome) { alert('Digite o nome do atleta!'); return; }
    
    let fotoPath = '';
    if (fotoInput.files && fotoInput.files[0]) {
        const fd = new FormData();
        fd.append('file', fotoInput.files[0]);
        try {
            const up = await fetch('/api/upload/foto', { method: 'POST', body: fd });
            const data = await up.json();
            fotoPath = data.filename;
        } catch(e) { console.error(e); }
    }
    
    const body = { nome, equipe: equipe||'', caminho_foto: fotoPath || (atletaEditando ? atletaEditando.caminho_foto : '') };
    const url = idEdit ? `/api/atletas/${idEdit}` : '/api/atletas';
    const method = idEdit ? 'PUT' : 'POST';
    const res = await fetch(url, { method, headers: {'Content-Type':'application/json'}, body: JSON.stringify(body) });
    
    if (res.ok) {
        alert(idEdit ? '✅ Atleta atualizado!' : '✅ Atleta cadastrado!');
        cancelarFormAtleta();
        loadAtletas();
        loadAtletasSelect();
    } else {
        const e = await res.json();
        alert(e.error || 'Erro ao salvar');
    }
}

async function editarAtleta(id) {
    const r = await fetch(`/api/atletas/${id}`);
    atletaEditando = await r.json();
    document.getElementById('form-title').textContent = 'Editar Atleta';
    document.getElementById('atleta-nome').value = atletaEditando.nome;
    document.getElementById('atleta-equipe').value = atletaEditando.equipe || '';
    document.getElementById('atleta-id-edit').value = id;
    document.getElementById('form-atleta').style.display = 'block';
    if (atletaEditando.caminho_foto) {
        const p = document.getElementById('foto-preview');
        const img = document.getElementById('foto-preview-img');
        img.src = `/uploads/${atletaEditando.caminho_foto.split('/').pop()}`;
        p.style.display = 'block';
    }
}

async function deletarAtleta(id) {
    if (!confirm('Tem certeza que deseja excluir este atleta?')) return;
    await fetch(`/api/atletas/${id}`, { method: 'DELETE' });
    alert('✅ Atleta excluído!');
    loadAtletas();
    loadAtletasSelect();
}

function cancelarFormAtleta() {
    document.getElementById('form-atleta').style.display = 'none';
    document.getElementById('form-title').textContent = 'Novo Atleta';
    ['atleta-nome','atleta-equipe','atleta-foto','atleta-id-edit'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('foto-preview').style.display = 'none';
    atletaEditando = null;
}

function verScout(id) {
    document.getElementById('select-atleta').value = id;
    const evt = new Event('click', {bubbles: true});
    document.querySelector('.menu-item:nth-child(3)').dispatchEvent(evt);
    setTimeout(() => loadScout(), 100);
}

// ==================== REGISTRO DE PARTIDAS ====================
async function loadEquipesPartida() {
    const r = await fetch('/api/equipes');
    const eq = await r.json();
    const s = document.getElementById('partida-equipe');
    s.innerHTML = '<option value="">Escolha...</option>' + eq.map(e => `<option value="${e}">${e}</option>`).join('');
    const now = new Date();
    document.getElementById('partida-data').value = now.toLocaleDateString('pt-BR');
    document.getElementById('partida-hora').value = now.toLocaleTimeString('pt-BR', {hour:'2-digit',minute:'2-digit'});
}

async function carregarJogadoresPartida() {
    const eq = document.getElementById('partida-equipe').value;
    if (!eq) {
        document.getElementById('grid-jogadores').style.display = 'none';
        document.getElementById('btn-salvar-partida').style.display = 'none';
        return;
    }
    const r = await fetch(`/api/equipes/${encodeURIComponent(eq)}/atletas`);
    const atletas = await r.json();
    const c = document.getElementById('jogadores-container');
    c.innerHTML = atletas.map((a,i) => {
        const bg = i%2===0 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.01)';
        return `<div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr 1fr;gap:10px;padding:15px;background:${bg};border-radius:8px;margin-bottom:5px;align-items:center">
            <div style="font-weight:600">${a.nome}</div>
            <input type="number" id="kills-${a.id}" value="0" min="0" style="padding:8px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:6px;color:white;text-align:center">
            <input type="number" id="assist-${a.id}" value="0" min="0" style="padding:8px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:6px;color:white;text-align:center">
            <input type="number" id="dano-${a.id}" value="0" min="0" style="padding:8px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:6px;color:white;text-align:center">
            <input type="number" id="sobrev-${a.id}" value="0" min="0" step="0.1" style="padding:8px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:6px;color:white;text-align:center">
            <input type="number" id="resgate-${a.id}" value="0" min="0" style="padding:8px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:6px;color:white;text-align:center">
        </div>`;
    }).join('');
    document.getElementById('grid-jogadores').style.display = 'block';
    document.getElementById('btn-salvar-partida').style.display = 'block';
    window.atletasPartida = atletas;
}

async function salvarPartida() {
    const data = document.getElementById('partida-data').value;
    const hora = document.getElementById('partida-hora').value;
    const numero = document.getElementById('partida-numero').value;
    const mapa = document.getElementById('partida-mapa').value;
    const equipe = document.getElementById('partida-equipe').value;
    if (!data || !hora || !equipe) { alert('Preencha todos os campos!'); return; }
    
    const desempenhos = window.atletasPartida.map(a => ({
        id_atleta: a.id,
        abates: parseInt(document.getElementById(`kills-${a.id}`).value) || 0,
        assistencias: parseInt(document.getElementById(`assist-${a.id}`).value) || 0,
        dano: parseInt(document.getElementById(`dano-${a.id}`).value) || 0,
        sobrevivencia: parseFloat(document.getElementById(`sobrev-${a.id}`).value) || 0,
        resgate: parseInt(document.getElementById(`resgate-${a.id}`).value) || 0
    }));
    
    const r = await fetch('/api/partidas', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ data_partida:data, horario:hora, numero_partida:parseInt(numero), mapa:mapa, nome_equipe:equipe, desempenhos })
    });
    
    if (r.ok) {
        alert('✅ Partida registrada com sucesso!');
        
        // NÃO limpar data, hora, número, mapa (para facilitar registro sequencial)
        // Apenas limpar os dados dos jogadores
        window.atletasPartida.forEach(a => {
            document.getElementById(`kills-${a.id}`).value = '0';
            document.getElementById(`assist-${a.id}`).value = '0';
            document.getElementById(`dano-${a.id}`).value = '0';
            document.getElementById(`sobrev-${a.id}`).value = '0';
            document.getElementById(`resgate-${a.id}`).value = '0';
        });
        
        // Manter equipe selecionada e jogadores visíveis para próxima partida
        // document.getElementById('partida-equipe').value = ''; // COMENTADO - mantém equipe
        // document.getElementById('grid-jogadores').style.display = 'none'; // COMENTADO - mantém grid
        // document.getElementById('btn-salvar-partida').style.display = 'none'; // COMENTADO - mantém botão
    } else {
        const e = await r.json();
        alert(e.error || 'Erro ao salvar partida');
    }
}

// ==================== SCOUT ====================
async function loadAtletasSelect() {
    const r = await fetch('/api/atletas');
    const a = await r.json();
    const s = document.getElementById('select-atleta');
    s.innerHTML = '<option value="">Selecione um atleta...</option>' + a.map(at => 
        `<option value="${at.id}">${at.nome} ${at.equipe?'('+at.equipe+')':''}</option>`
    ).join('');
}

async function loadScout() {
    const id = document.getElementById('select-atleta').value;
    if (!id) {
        document.getElementById('scout-content').style.display = 'none';
        document.getElementById('scout-empty').style.display = 'block';
        return;
    }
    
    // Pegar filtro de período principal
    const periodoSelect = document.getElementById('scout-periodo');
    const periodoValue = periodoSelect.value;
    // Atualiza botão de apagar
    atualizarBotaoApagarPeriodoRanking();
    
    // Pegar filtro de comparação (compatível com versões antigas)
    const compararSelect = document.getElementById('scout-comparar');
    const compararValue = compararSelect ? compararSelect.value : '';
    
    let url = `/api/scout/${id}`;
    let params = [];
    
    // Adicionar parâmetros de data se houver período selecionado
    if (periodoValue !== 'TODOS' && periodoValue.includes('|')) {
        const [inicio, fim] = periodoValue.split('|');
        params.push(`inicio=${inicio}&fim=${fim}`);
    }
    
    // Adicionar parâmetros de comparação se houver
    if (compararValue && compararValue.includes('|')) {
        const [inicioComp, fimComp] = compararValue.split('|');
        params.push(`inicio_comparacao=${inicioComp}&fim_comparacao=${fimComp}`);
    }
    
    if (params.length > 0) {
        url += '?' + params.join('&');
    }
    
    const r = await fetch(url);
    const data = await r.json();
    document.getElementById('scout-content').style.display = 'block';
    document.getElementById('scout-empty').style.display = 'none';
    renderScout(data);
}

function renderScout(data) {
    const { atleta, stats, comparisons, team_stats, stats_mapas } = data;
    
    // Stats Cards
    document.getElementById('stat-kills').textContent = stats?.kills_total || 0;
    document.getElementById('stat-kd').textContent = (stats?.kills_avg || 0).toFixed(1);
    document.getElementById('stat-dano').textContent = stats?.dano_total || 0;
    document.getElementById('stat-sobrev').textContent = (stats?.sobrev_avg || 0).toFixed(1);
    
    // Indicadores de mudança
    if (comparisons) {
        setChangeIndicator('stat-kills-change', comparisons.kills);
        setChangeIndicator('stat-kd-change', comparisons.kills);
        setChangeIndicator('stat-dano-change', comparisons.dano);
        setChangeIndicator('stat-sobrev-change', comparisons.sobrev);
    }
    
    // Player Info
    document.getElementById('player-name').textContent = atleta.nome.toUpperCase();
    document.getElementById('player-team').textContent = atleta.equipe || 'Sem Equipe';
    
    // Foto do jogador
    const av = document.getElementById('player-avatar');
    if (atleta.caminho_foto) {
        av.style.backgroundImage = `url(/uploads/${atleta.caminho_foto.split('/').pop()})`;
        av.style.backgroundSize = 'cover';
        av.style.backgroundPosition = 'center';
        av.textContent = '';
    } else {
        av.style.backgroundImage = 'none';
        av.textContent = '👤';
    }
    
    // Logo da equipe (se houver)
    if (atleta.equipe) {
        fetch('/api/equipes/logos').then(r => r.json()).then(logos => {
            const logo = logos.find(l => l.nome_equipe === atleta.equipe);
            if (logo && logo.caminho_logo) {
                const teamDiv = document.getElementById('player-team');
                teamDiv.innerHTML = `
                    <img src="/uploads/${logo.caminho_logo.split('/').pop()}" 
                         style="height: 20px; margin-right: 8px; vertical-align: middle; border-radius: 4px;">
                    ${atleta.equipe}
                `;
            }
        });
    }
    
    document.getElementById('player-kills').textContent = stats?.kills_total || 0;
    document.getElementById('player-assist').textContent = stats?.assist_total || 0;
    document.getElementById('player-dano100').textContent = (stats?.dano_avg || 0).toFixed(1);
    document.getElementById('player-sobrev').textContent = (stats?.sobrev_avg || 0).toFixed(1);
    document.getElementById('player-resg').textContent = stats?.resgate_total || 0;
    
    // Métricas
    const metricas = [
        { label: 'Kills', value: stats?.kills_avg || 0 },
        { label: 'Assistência', value: (stats?.assist_total / (stats?.partidas_total || 1)) || 0 },
        { label: 'Dano/100', value: stats?.dano_avg || 0 },
        { label: 'Sobrevivência', value: stats?.sobrev_avg || 0 },
        { label: 'Resgate', value: (stats?.resgate_total / (stats?.partidas_total || 1)) || 0 }
    ];
    
    const c = document.getElementById('metricas-container');
    c.innerHTML = metricas.map(m => {
        const percent = Math.min((m.value / 15) * 100, 100);
        return `<div class="progress-item">
            <div class="progress-header"><span>${m.label}</span><span>${m.value.toFixed(1)} / 15</span></div>
            <div class="progress-bar"><div class="progress-fill" style="width:${percent}%"></div></div>
        </div>`;
    }).join('');
    
    renderRadarChart(stats, team_stats);
    renderEvolucaoChart(data.historico);
    renderDiaNoiteChart(data.dia_noite);
    renderMapasChart(stats_mapas);
}

function setChangeIndicator(id, comp) {
    const el = document.getElementById(id);
    if (!comp || comp.direction === 'neutral') { el.textContent = ''; return; }
    const arrow = comp.direction === 'up' ? '↑' : '↓';
    const color = comp.direction === 'up' ? '#4ade80' : '#f87171';
    el.textContent = `${arrow} ${comp.percent}% vs semana anterior`;
    el.style.color = color;
}

function renderRadarChart(stats, team) {
    if (charts.radar) charts.radar.destroy();
    if (!stats || !team) return;
    charts.radar = new Chart(document.getElementById('chart-radar'), {
        type: 'radar',
        data: {
            labels: ['Kills','Assist','Dano/100','Sobrev','Resgate'],
            datasets: [
                { label: 'Jogador', data: [stats.kills_avg||0, (stats.assist_total/(stats.partidas_total||1))||0, stats.dano_avg||0, stats.sobrev_avg||0, (stats.resgate_total/(stats.partidas_total||1))||0], borderColor: '#d32f2f', backgroundColor: 'rgba(211,47,47,0.2)', borderWidth: 2 },
                { label: 'Média do Time', data: [team.kills_avg||0, team.assist_avg||0, team.dano_avg||0, team.sobrev_avg||0, team.resgate_avg||0], borderColor: '#666', backgroundColor: 'rgba(102,102,102,0.1)', borderWidth: 1, borderDash: [5,5] }
            ]
        },
        options: { responsive: true, maintainAspectRatio: true, scales: { r: { beginAtZero: true, grid: {color:'#444'}, ticks: {display:false}, pointLabels: {color:'#fff',font:{size:11}} }}, plugins: { legend: {labels:{color:'#fff',font:{size:11}}} }}
    });
}

function renderEvolucaoChart(hist) {
    if (charts.evolucao) charts.evolucao.destroy();
    if (!hist || hist.length === 0) return;
    const rev = [...hist].reverse();
    charts.evolucao = new Chart(document.getElementById('chart-evolucao'), {
        type: 'bar',
        data: {
            labels: rev.map((_,i) => `P${i+1}`),
            datasets: [
                { label: 'Contribuição (K+A+R)', data: rev.map(h => h.abates+h.assistencias+h.resgate), backgroundColor: 'rgba(76,175,80,0.7)', yAxisID: 'y' },
                { label: 'Dano', type: 'line', data: rev.map(h => h.dano), borderColor: '#d32f2f', backgroundColor: 'rgba(211,47,47,0.1)', yAxisID: 'y1', tension: 0.3 }
            ]
        },
        options: { responsive: true, maintainAspectRatio: true, scales: { y: {type:'linear',position:'left',grid:{color:'rgba(255,255,255,0.1)'},ticks:{color:'#fff',font:{size:10}}}, y1: {type:'linear',position:'right',grid:{display:false},ticks:{color:'#fff',font:{size:10}}}, x: {grid:{display:false},ticks:{color:'#fff',font:{size:10}}} }, plugins: {legend:{labels:{color:'#fff',font:{size:11}}}} }
    });
}

function renderDiaNoiteChart(data) {
    if (charts.diaNoite) charts.diaNoite.destroy();
    if (!data || data.length === 0) return;
    const dia = [0,0,0,0,0], noite = [0,0,0,0,0];
    data.forEach(r => {
        const h = parseInt(r.horario.split(':')[0]);
        const arr = (h>=6 && h<18) ? dia : noite;
        arr[0]+=r.abates; arr[1]+=r.assistencias; arr[2]+=r.dano/100; arr[3]+=r.sobrevivencia; arr[4]+=r.resgate;
    });
    charts.diaNoite = new Chart(document.getElementById('chart-diaNoite'), {
        type: 'bar',
        data: { labels: ['Kills','Assist','Dano/100','Sobrev','Resgate'], datasets: [{ label:'Dia', data:dia, backgroundColor:'#ffca28' }, { label:'Noite', data:noite, backgroundColor:'#6a9bdc' }] },
        options: { indexAxis:'y', responsive:true, maintainAspectRatio:true, scales: { x:{grid:{color:'rgba(255,255,255,0.1)'},ticks:{color:'#fff',font:{size:10}}}, y:{grid:{display:false},ticks:{color:'#fff',font:{size:10}}} }, plugins:{legend:{labels:{color:'#fff',font:{size:11}}}} }
    });
}

function renderMapasChart(stats_mapas) {
    if (charts.mapas) charts.mapas.destroy();
    
    if (!stats_mapas || stats_mapas.length === 0) {
        document.getElementById('melhor-mapa-info').style.display = 'none';
        return;
    }
    
    // Encontrar melhor mapa (por kills_avg)
    const melhorMapa = stats_mapas.reduce((prev, curr) => 
        (curr.kills_avg > prev.kills_avg) ? curr : prev
    );
    
    // Mostrar info do melhor mapa
    const infoDiv = document.getElementById('melhor-mapa-info');
    infoDiv.style.display = 'block';
    document.getElementById('melhor-mapa-nome').textContent = melhorMapa.mapa || 'N/A';
    document.getElementById('melhor-mapa-stats').textContent = 
        `${melhorMapa.kills_avg.toFixed(1)} K/D • ${Math.round(melhorMapa.dano_avg)} Dano • ${melhorMapa.partidas} partidas`;
    
    // Preparar dados para o gráfico
    const mapas = stats_mapas.map(m => m.mapa || 'N/A');
    const kills = stats_mapas.map(m => m.kills_avg || 0);
    const dano = stats_mapas.map(m => (m.dano_avg || 0) / 100); // Dividir por 100 para escala similar
    const sobrev = stats_mapas.map(m => m.sobrev_avg || 0);
    
    // Cores por mapa
    const coresMapa = {
        'Erangel': 'rgba(102, 187, 106, 0.8)',
        'Miramar': 'rgba(255, 167, 38, 0.8)',
        'Rondo': 'rgba(66, 165, 245, 0.8)'
    };
    
    const cores = mapas.map(m => coresMapa[m] || 'rgba(158, 158, 158, 0.8)');
    
    charts.mapas = new Chart(document.getElementById('chart-mapas'), {
        type: 'bar',
        data: {
            labels: mapas,
            datasets: [
                {
                    label: 'Kills Média',
                    data: kills,
                    backgroundColor: '#d32f2f',
                    borderRadius: 8
                },
                {
                    label: 'Dano/100 Média',
                    data: dano,
                    backgroundColor: '#ff9800',
                    borderRadius: 8
                },
                {
                    label: 'Sobrevivência Média',
                    data: sobrev,
                    backgroundColor: '#4caf50',
                    borderRadius: 8
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    labels: {
                        color: '#fff',
                        font: { size: 11 },
                        padding: 15
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const label = context.dataset.label || '';
                            const value = context.parsed.y.toFixed(1);
                            return `${label}: ${value}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { 
                        color: '#fff',
                        font: { size: 11, weight: 'bold' }
                    }
                },
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(255,255,255,0.1)' },
                    ticks: { 
                        color: '#fff',
                        font: { size: 10 }
                    }
                }
            }
        }
    });
    
    charts.mapas = charts.mapas; // Salvar referência
}

// ==================== RANKING ====================
async function loadRanking() {
    const eq = document.getElementById('filter-equipe').value;
    const periodoSelect = document.getElementById('filter-periodo');
    const periodoValue = periodoSelect.value;
    // Atualiza botão de apagar
    atualizarBotaoApagarPeriodoRanking();
    
    let url = `/api/ranking?equipe=${eq}`;
    
    // Se for um período específico (formato: inicio|fim)
    if (periodoValue !== 'TODOS' && periodoValue.includes('|')) {
        const [inicio, fim] = periodoValue.split('|');
        url += `&inicio=${inicio}&fim=${fim}`;
    }
    
    const r = await fetch(url);
    const ranking = await r.json();
    
    // Buscar logos
    const rLogos = await fetch('/api/equipes/logos');
    const logos = await rLogos.json();
    const logosMap = {};
    logos.forEach(l => logosMap[l.nome_equipe] = l.caminho_logo);
    
    const c = document.getElementById('ranking-table');
    
    // CABEÇALHO COM LABELS
    const header = `
        <div class="ranking-header" style="display: grid; grid-template-columns: 80px 2fr 1fr 1fr 1fr 1fr 1fr; gap: 15px; padding: 15px 20px; background: rgba(102, 126, 234, 0.15); border-radius: 12px; margin-bottom: 10px; font-weight: bold; color: #aaa; font-size: 13px; text-transform: uppercase;">
            <div style="text-align: center;">Pos</div>
            <div>Jogador</div>
            <div style="text-align: center;">🔫 Kills Total</div>
            <div style="text-align: center;">💥 Dano Total</div>
            <div style="text-align: center;">⚡ Kills/Média</div>
            <div style="text-align: center;">🛡️ Sobrev. Média</div>
            <div style="text-align: center;">💊 Resgates</div>
        </div>
    `;
    
    // LINHAS COM 5 ATRIBUTOS
    const rows = ranking.map((j, i) => {
        const pos = i + 1;
        const top = pos <= 3 ? 'top3' : '';
        const foto = j.caminho_foto ? `/uploads/${j.caminho_foto.split('/').pop()}` : '';
        const logoEquipe = logosMap[j.equipe] ? `/uploads/${logosMap[j.equipe].split('/').pop()}` : '';
        
        return `
            <div class="ranking-row" style="display: grid; grid-template-columns: 80px 2fr 1fr 1fr 1fr 1fr 1fr; gap: 15px; padding: 15px 20px; background: rgba(255,255,255,0.03); border-radius: 12px; margin-bottom: 8px; align-items: center; transition: all 0.3s ease;">
                <div class="rank-position ${top}" style="text-align: center; font-size: 20px; font-weight: bold; ${pos <= 3 ? 'color: #FFD700;' : ''}">${pos}º</div>
                
                <div class="rank-player" style="display: flex; gap: 12px; align-items: center;">
                    ${foto ? `<img src="${foto}" class="rank-avatar" style="width: 45px; height: 45px; border-radius: 50%; object-fit: cover; border: 2px solid rgba(102,126,234,0.5);">` : 
                    `<div class="rank-avatar" style="width: 45px; height: 45px; border-radius: 50%; background: linear-gradient(135deg, #667eea, #764ba2); display: flex; align-items: center; justify-content: center; font-size: 20px;">👤</div>`}
                    <div>
                        <div style="font-weight: 600; font-size: 15px;">${j.nome}</div>
                        <div style="font-size: 12px; color: #888; display: flex; align-items: center; gap: 4px;">
                            ${logoEquipe ? `<img src="${logoEquipe}" style="height: 14px; border-radius: 3px;">` : ''}
                            ${j.equipe || 'Sem Equipe'}
                        </div>
                    </div>
                </div>
                
                <div class="rank-stat" style="text-align: center; color: #ffca28; font-weight: bold; font-size: 16px;">${j.kills_total || 0}</div>
                <div class="rank-stat" style="text-align: center; color: #f87171; font-weight: bold; font-size: 16px;">${(j.dano_total || 0).toLocaleString()}</div>
                <div class="rank-stat" style="text-align: center; color: #4ade80; font-weight: bold; font-size: 16px;">${(j.kills_avg || 0).toFixed(1)}</div>
                <div class="rank-stat" style="text-align: center; color: #60a5fa; font-weight: bold; font-size: 16px;">${(j.sobrev_avg || 0).toFixed(1)}</div>
                <div class="rank-stat" style="text-align: center; color: #a78bfa; font-weight: bold; font-size: 16px;">${j.resgate_total || 0}</div>
            </div>
        `;
    }).join('');
    
    c.innerHTML = header + rows;
    
    // Carregar equipes para filtro
    const re = await fetch('/api/equipes');
    const equipes = await re.json();
    const s = document.getElementById('filter-equipe');
    s.innerHTML = '<option value="TODAS">Todas as Equipes</option>' + equipes.map(e => `<option value="${e}">${e}</option>`).join('');
}

async function carregarPeriodos() {
    const select = document.getElementById('filter-periodo');
    if (!select) return;

    try {
        // Mostrar carregando para evitar abrir o dropdown só com o item inicial
        select.innerHTML = '<option value="TODOS">⏳ Carregando períodos...</option>';
        select.disabled = true;

        const r = await fetch('/api/periodos');
        const periodos = await r.json();

        let html = '<option value="TODOS">📊 Todos os Períodos</option>';

        const addPeriodo = (p) => {
            const inicio = p.inicio_date || p.inicio;
            const fim = p.fim_date || p.fim;
            if (!inicio || !fim) return;

            const idAttr = p.id ? ` data-periodo-id="${p.id}"` : '';
            const label = p.label || p.nome || 'Período';
            html += `<option value="${inicio}|${fim}"${idAttr}>${label}</option>`;
        };

        if (periodos.meses && Array.isArray(periodos.meses)) periodos.meses.forEach(addPeriodo);
        if (periodos.semanas && Array.isArray(periodos.semanas)) periodos.semanas.forEach(addPeriodo);

        select.innerHTML = html;
        select.disabled = false;

        // Atualiza estado do botão de apagar (se existir)
        atualizarBotaoApagarPeriodoRanking();
    } catch (e) {
        console.error('Erro ao carregar períodos:', e);
        select.innerHTML = '<option value="TODOS">📊 Todos os Períodos</option>';
        select.disabled = false;
    }
}

async function criarNovoPeriodo() {
    const nome = prompt('Nome do período (ex: Janeiro 2025, Temporada 1, etc):');
    if (!nome) return;
    
    const dataInicio = prompt('Data de início (formato: DD/MM/YYYY):');
    if (!dataInicio) return;
    
    const dataFim = prompt('Data final (formato: DD/MM/YYYY):');
    if (!dataFim) return;
    
    try {
        const response = await fetch('/api/periodos', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                nome: nome,
                inicio: dataInicio,
                fim: dataFim,
                tipo: 'personalizado'
            })
        });
        
        if (response.ok) {
            alert('✅ Período criado com sucesso!');
            carregarPeriodos();
            loadRanking();
        } else {
            const error = await response.json();
            alert('❌ Erro: ' + (error.error || 'Falha ao criar período'));
        }
    } catch (error) {
        console.error('Erro:', error);
        alert('❌ Erro ao criar período');
    }
}

async function arquivarMesAtual() {
    if (!confirm('Deseja arquivar os dados do mês atual?\n\nIsso irá:\n- Salvar todas as estatísticas atuais\n- Permitir visualização retroativa\n- Continuar com novos dados')) {
        return;
    }
    
    const nomeMes = prompt('Nome para este arquivo (ex: Janeiro 2025):');
    if (!nomeMes) return;
    
    try {
        const response = await fetch('/api/arquivar-periodo', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                nome: nomeMes
            })
        });
        
        if (response.ok) {
            alert('✅ Dados arquivados com sucesso!\n\nAgora você pode continuar registrando novas partidas.');
            carregarPeriodos();
            loadRanking();
        } else {
            const error = await response.json();
            alert('❌ Erro: ' + (error.error || 'Falha ao arquivar'));
        }
    } catch (error) {
        console.error('Erro:', error);
        alert('❌ Erro ao arquivar dados');
    }
}

function toggleGerenciarPeriodos() {
    const painel = document.getElementById('painel-periodos');
    painel.style.display = painel.style.display === 'none' ? 'block' : 'none';
}

function visualizarArquivos() {
    alert('📂 Arquivos Disponíveis\n\nSelecione um período no dropdown acima para visualizar dados arquivados.\n\nOs períodos arquivados aparecem na seção "MESES" do filtro.');
}

async function carregarPeriodosScout() {
    try {
        const setLoading = (id, includeTodos=true) => {
            const s = document.getElementById(id);
            if (!s) return;
            s.innerHTML = includeTodos
                ? '<option value="TODOS">⏳ Carregando...</option>'
                : '<option value="TODOS">⏳ Carregando...</option>';
            s.disabled = true;
        };
        setLoading('scout-periodo', true);
        setLoading('scout-comp-periodo1', false);
        setLoading('scout-comp-periodo2', false);
        setLoading('scout-equipe-periodo', true);

        const r = await fetch('/api/periodos');
        const periodos = await r.json();
        
        console.log('Períodos Scout carregados:', periodos); // Debug
        
        // Função auxiliar para construir HTML de períodos
        function buildPeriodosHTML(incluirTodos = true) {
            // Evitar <optgroup> porque em alguns temas ele aparece como uma “linha em branco” com ícone.
            // Também evitamos option vazio sem label visível.
            let html = incluirTodos
                ? '<option value="TODOS">📊 Geral (Todas)</option>'
                : '<option value="TODOS">📊 Todos os Períodos</option>';

            const addPeriodo = (p) => {
                // Compatível com backend antigo (inicio_date/fim_date) e novo (inicio/fim)
                const inicio = p.inicio_date || p.inicio;
                const fim = p.fim_date || p.fim;
                if (!inicio || !fim) return;
                const idAttr = p.id ? ` data-periodo-id="${p.id}"` : '';
                html += `<option value="${inicio}|${fim}"${idAttr}>${p.label || p.nome || ''}</option>`;
            };

            if (periodos.meses && Array.isArray(periodos.meses)) {
                periodos.meses.forEach(addPeriodo);
            }
            if (periodos.semanas && Array.isArray(periodos.semanas)) {
                periodos.semanas.forEach(addPeriodo);
            }
            return html;
        }
        
        // Carregar no Scout Individual - Período Principal
        const selectScout = document.getElementById('scout-periodo');
        if (selectScout) {
            selectScout.innerHTML = buildPeriodosHTML(true);
            selectScout.disabled = false;
        }
        
        // Carregar no Scout Individual - Comparação Lado a Lado
        const selectCompP1 = document.getElementById('scout-comp-periodo1');
        if (selectCompP1) {
            selectCompP1.innerHTML = buildPeriodosHTML(false);
            selectCompP1.disabled = false;
        }
        
        const selectCompP2 = document.getElementById('scout-comp-periodo2');
        if (selectCompP2) {
            selectCompP2.innerHTML = buildPeriodosHTML(false);
            selectCompP2.disabled = false;
        }
        
        // Carregar no Scout de Equipe - Período Principal
        const selectEquipe = document.getElementById('scout-equipe-periodo');
        if (selectEquipe) {
            selectEquipe.innerHTML = buildPeriodosHTML(true);
            selectEquipe.disabled = false;
        }
        
        // Carregar no Scout de Equipe - Comparação
        const selectEquipeComparar = document.getElementById('scout-equipe-comparar');
        if (selectEquipeComparar) {
            selectEquipeComparar.innerHTML = buildPeriodosHTML(false);
            selectEquipeComparar.disabled = false;
        }
        
    } catch (error) {
        console.error('Erro ao carregar períodos do scout:', error);
    }
}

function toggleModoComparacao() {
    const modoNormal = document.getElementById('scout-modo-normal');
    const modoComparacao = document.getElementById('scout-modo-comparacao');
    
    if (modoComparacao.style.display === 'none') {
        // Ativar modo comparação
        modoNormal.style.display = 'none';
        modoComparacao.style.display = 'block';
        carregarPeriodosScout(); // Recarregar períodos
    } else {
        // Voltar para modo normal
        modoNormal.style.display = 'block';
        modoComparacao.style.display = 'none';
    }
}

async function loadComparacao() {
    const atletaId = document.getElementById('select-atleta').value;
    if (!atletaId) {
        alert('Selecione um atleta primeiro!');
        return;
    }
    
    const periodo1 = document.getElementById('scout-comp-periodo1').value;
    const periodo2 = document.getElementById('scout-comp-periodo2').value;
    
    if (!periodo1 || !periodo2) {
        alert('Selecione ambos os períodos para comparar!');
        return;
    }
    
    // Extrair datas dos períodos
    const [inicio1, fim1] = periodo1.split('|');
    const [inicio2, fim2] = periodo2.split('|');
    
    // Buscar dados de ambos períodos
    const [data1, data2] = await Promise.all([
        fetch(`/api/scout/${atletaId}?inicio=${inicio1}&fim=${fim1}`).then(r => r.json()),
        fetch(`/api/scout/${atletaId}?inicio=${inicio2}&fim=${fim2}`).then(r => r.json())
    ]);
    
    // Renderizar comparação
    renderComparacao(data1, data2, periodo1, periodo2);
}

function renderComparacao(data1, data2, periodo1Label, periodo2Label) {
    // Mostrar resultado e esconder empty state
    document.getElementById('resultado-comparacao').style.display = 'block';
    document.getElementById('comp-empty').style.display = 'none';

    // Mostrar atleta (foto / nome) no modo comparação
    const atleta = (data1 && data1.atleta) ? data1.atleta : ((data2 && data2.atleta) ? data2.atleta : null);
    if (atleta) {
        const nomeEl = document.getElementById('comp-player-name');
        const teamEl = document.getElementById('comp-player-team');
        const avatarEl = document.getElementById('comp-player-avatar');

        if (nomeEl) nomeEl.textContent = (atleta.nome || '-').toUpperCase();
        if (teamEl) teamEl.textContent = atleta.equipe || 'Sem Equipe';

        if (avatarEl) {
            if (atleta.caminho_foto) {
                const filename = atleta.caminho_foto.split('/').pop();
                avatarEl.innerHTML = `<img src="/uploads/${filename}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
            } else {
                avatarEl.style.backgroundImage = '';
                avatarEl.textContent = '👤';
            }
        }
    }

    
    // Obter labels dos períodos
    const select1 = document.getElementById('scout-comp-periodo1');
    const select2 = document.getElementById('scout-comp-periodo2');
    const label1 = select1.options[select1.selectedIndex].text;
    const label2 = select2.options[select2.selectedIndex].text;
    
    // Atualizar títulos
    document.getElementById('comp-titulo-periodo1').textContent = label1;
    document.getElementById('comp-titulo-periodo2').textContent = label2;
    document.getElementById('grafico-titulo-p1').textContent = label1 + ' - Performance';
    document.getElementById('grafico-titulo-p2').textContent = label2 + ' - Performance';
    
    // Preencher stats período 1
    document.getElementById('comp-p1-kills').textContent = data1.stats?.kills_total || 0;
    document.getElementById('comp-p1-dano').textContent = (data1.stats?.dano_total || 0).toLocaleString();
    document.getElementById('comp-p1-kd').textContent = (data1.stats?.kills_avg || 0).toFixed(1);
    document.getElementById('comp-p1-sobrev').textContent = (data1.stats?.sobrev_avg || 0).toFixed(1);
    
    // Preencher stats período 2
    document.getElementById('comp-p2-kills').textContent = data2.stats?.kills_total || 0;
    document.getElementById('comp-p2-dano').textContent = (data2.stats?.dano_total || 0).toLocaleString();
    document.getElementById('comp-p2-kd').textContent = (data2.stats?.kills_avg || 0).toFixed(1);
    document.getElementById('comp-p2-sobrev').textContent = (data2.stats?.sobrev_avg || 0).toFixed(1);
    
    // Calcular diferenças
    const diferencas = calcularDiferencas(data1.stats, data2.stats);
    renderTabelaDiferencas(diferencas);
    
    // Renderizar gráficos
    renderGraficoComparacao('chart-comparacao-p1', data1);
    renderGraficoComparacao('chart-comparacao-p2', data2);
}

function calcularDiferencas(stats1, stats2) {
    const calc = (val1, val2) => {
        const dif = val2 - val1;
        const percent = val1 > 0 ? ((dif / val1) * 100) : 0;
        return { diferenca: dif, percentual: percent };
    };
    
    return {
        kills: calc(stats1?.kills_total || 0, stats2?.kills_total || 0),
        dano: calc(stats1?.dano_total || 0, stats2?.dano_total || 0),
        kd: calc(stats1?.kills_avg || 0, stats2?.kills_avg || 0),
        sobrev: calc(stats1?.sobrev_avg || 0, stats2?.sobrev_avg || 0)
    };
}

function renderTabelaDiferencas(diferencas) {
    const container = document.getElementById('tabela-diferencas');
    
    const formatDiff = (diff, showDecimals = false) => {
        const valor = showDecimals ? diff.diferenca.toFixed(1) : Math.round(diff.diferenca);
        const cor = diff.diferenca > 0 ? '#4ade80' : diff.diferenca < 0 ? '#f87171' : '#888';
        const seta = diff.diferenca > 0 ? '↑' : diff.diferenca < 0 ? '↓' : '→';
        const sinal = diff.diferenca > 0 ? '+' : '';
        
        return `<span style="color: ${cor}; font-weight: bold;">${seta} ${sinal}${valor} (${sinal}${diff.percentual.toFixed(1)}%)</span>`;
    };
    
    container.innerHTML = `
        <div style="display: grid; gap: 15px;">
            <div style="display: grid; grid-template-columns: 150px 1fr; gap: 15px; padding: 15px; background: rgba(255,255,255,0.03); border-radius: 8px;">
                <div style="font-weight: 600;">🎯 Kills:</div>
                <div>${formatDiff(diferencas.kills)}</div>
            </div>
            <div style="display: grid; grid-template-columns: 150px 1fr; gap: 15px; padding: 15px; background: rgba(255,255,255,0.03); border-radius: 8px;">
                <div style="font-weight: 600;">💥 Dano:</div>
                <div>${formatDiff(diferencas.dano)}</div>
            </div>
            <div style="display: grid; grid-template-columns: 150px 1fr; gap: 15px; padding: 15px; background: rgba(255,255,255,0.03); border-radius: 8px;">
                <div style="font-weight: 600;">📊 K/D:</div>
                <div>${formatDiff(diferencas.kd, true)}</div>
            </div>
            <div style="display: grid; grid-template-columns: 150px 1fr; gap: 15px; padding: 15px; background: rgba(255,255,255,0.03); border-radius: 8px;">
                <div style="font-weight: 600;">⭐ Sobrevivência:</div>
                <div>${formatDiff(diferencas.sobrev, true)}</div>
            </div>
        </div>
    `;
}

let chartsComparacao = { p1: null, p2: null };

function renderGraficoComparacao(canvasId, data) {
    const canvas = document.getElementById(canvasId);
    const ctx = canvas.getContext('2d');
    
    // Destruir gráfico anterior se existir
    if (chartsComparacao[canvasId === 'chart-comparacao-p1' ? 'p1' : 'p2']) {
        chartsComparacao[canvasId === 'chart-comparacao-p1' ? 'p1' : 'p2'].destroy();
    }
    
    const chart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Kills', 'Assists', 'Dano/100', 'Sobrevivência', 'Resgates'],
            datasets: [{
                label: 'Média',
                data: [
                    data.stats?.kills_avg || 0,
                    (data.stats?.assist_total / (data.stats?.partidas_total || 1)) || 0,
                    data.stats?.dano_avg || 0,
                    data.stats?.sobrev_avg || 0,
                    (data.stats?.resgate_total / (data.stats?.partidas_total || 1)) || 0
                ],
                backgroundColor: [
                    'rgba(255, 202, 40, 0.6)',
                    'rgba(96, 165, 250, 0.6)',
                    'rgba(248, 113, 113, 0.6)',
                    'rgba(74, 222, 128, 0.6)',
                    'rgba(167, 139, 250, 0.6)'
                ],
                borderColor: [
                    'rgba(255, 202, 40, 1)',
                    'rgba(96, 165, 250, 1)',
                    'rgba(248, 113, 113, 1)',
                    'rgba(74, 222, 128, 1)',
                    'rgba(167, 139, 250, 1)'
                ],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: { 
                    beginAtZero: true,
                    grid: { color: 'rgba(255,255,255,0.1)' },
                    ticks: { color: '#888' }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: '#888' }
                }
            }
        }
    });
    
    chartsComparacao[canvasId === 'chart-comparacao-p1' ? 'p1' : 'p2'] = chart;
}


async function carregarSemanasRanking() {
    const r = await fetch('/api/semanas');
    const semanas = await r.json();
    const select = document.getElementById('filter-semana');
    select.innerHTML = '<option value="TODAS">Todas as Semanas</option>';
    semanas.forEach(s => {
        select.innerHTML += `<option value="${s.inicio}|${s.fim}">${s.label}</option>`;
    });
}

// ==================== HISTÓRICO ====================
let partidaEditando = null;

async function loadHistorico() {
    const r = await fetch('/api/partidas');
    const partidas = await r.json();
    const c = document.getElementById('historico-lista');
    c.innerHTML = '';
    
    for (const p of partidas) {
        const dr = await fetch(`/api/partidas/${p.id}`);
        const d = await dr.json();
        
        // Definir background do mapa
        let mapaBg = '';
        if (p.mapa) {
            const mapaLower = p.mapa.toLowerCase();
            mapaBg = `background-image: url(/mapas/${mapaLower}.png); background-size: cover; background-position: center; background-repeat: no-repeat;`;
        }
        
        const card = document.createElement('div');
        card.className = 'content-card';
        card.style.marginBottom = '20px';
        card.style.cursor = 'pointer';
        card.style.cssText += mapaBg;
        card.style.position = 'relative';
        
        // Overlay semi-transparente para melhor legibilidade
        const overlay = 'background: linear-gradient(to bottom, rgba(15,15,25,0.85), rgba(15,15,25,0.95));';
        
        card.innerHTML = `
            <div style="position: relative; z-index: 1; ${overlay} padding: 20px; border-radius: 20px;">
                <div onclick="togglePartidaDetails(${p.id})" style="display:flex;justify-content:space-between;align-items:center">
                    <div>
                        <h3 style="margin-bottom:8px">${p.nome_equipe} - Partida ${p.numero_partida}</h3>
                        <p style="color:#888;font-size:14px">
                            📅 ${p.data_partida} às ${p.horario}
                            ${p.mapa ? `<span style="margin-left: 15px; padding: 4px 12px; background: rgba(102,126,234,0.3); border-radius: 6px; font-size: 12px;">🗺️ ${p.mapa}</span>` : ''}
                        </p>
                    </div>
                    <div style="font-size:24px" id="arrow-${p.id}">▼</div>
                </div>
                <div id="details-${p.id}" style="display:none;margin-top:20px;padding-top:20px;border-top:1px solid rgba(255,255,255,0.1)">
                    <div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr 1fr;gap:10px;padding:10px;background:rgba(255,255,255,0.05);border-radius:8px;margin-bottom:10px;font-weight:bold;color:#888;font-size:12px">
                        <div>ATLETA</div>
                        <div style="text-align:center">KILLS</div>
                        <div style="text-align:center">ASSIST</div>
                        <div style="text-align:center">DANO</div>
                        <div style="text-align:center">SOBREV.</div>
                        <div style="text-align:center">RESGATE</div>
                    </div>
                    ${d.desempenhos.map((des,i) => `
                        <div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr 1fr;gap:10px;padding:12px;background:${i%2===0?'rgba(255,255,255,0.03)':'rgba(255,255,255,0.01)'};border-radius:8px;margin-bottom:5px;align-items:center">
                            <div style="font-weight:600">${des.nome}</div>
                            <div style="text-align:center;color:#ffca28;font-weight:bold">${des.abates}</div>
                            <div style="text-align:center">${des.assistencias}</div>
                            <div style="text-align:center">${des.dano}</div>
                            <div style="text-align:center;color:#4ade80">${des.sobrevivencia.toFixed(1)}</div>
                            <div style="text-align:center;color:#4ade80">${des.resgate}</div>
                        </div>
                    `).join('')}
                    <div style="display:flex;gap:10px;margin-top:15px">
                        <button class="btn btn-primary" onclick="editarPartida(${p.id})" style="flex:1;padding:10px">
                            ✏️ Editar Partida
                        </button>
                        <button class="btn" onclick="deletarPartida(${p.id})" style="background:rgba(211,47,47,0.2);color:#f87171;padding:10px">
                            🗑️ Excluir
                        </button>
                    </div>
                </div>
            </div>
        `;
        c.appendChild(card);
    }
}

async function editarPartida(id) {
    const r = await fetch(`/api/partidas/${id}`);
    const partida = await r.json();
    partidaEditando = partida;
    
    // Preencher modal
    document.getElementById('edit-partida-id').value = id;
    document.getElementById('edit-partida-data').value = partida.data_partida;
    document.getElementById('edit-partida-hora').value = partida.horario;
    document.getElementById('edit-partida-numero').value = partida.numero_partida;
    document.getElementById('edit-partida-mapa').value = partida.mapa || 'Erangel';
    
    // Carregar posição
    if (document.getElementById('edit-partida-posicao')) {
        document.getElementById('edit-partida-posicao').value = partida.posicao || '';
    }
    
    // Carregar jogadores da equipe
    const rAtletas = await fetch(`/api/equipes/${encodeURIComponent(partida.nome_equipe)}/atletas`);
    const atletas = await rAtletas.json();
    
    const container = document.getElementById('edit-jogadores-container');
    container.innerHTML = '';
    
    atletas.forEach((a, i) => {
        const desemp = partida.desempenhos.find(d => d.id_atleta === a.id) || {};
        const bg = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.01)';
        container.innerHTML += `
            <div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr 1fr;gap:10px;padding:15px;background:${bg};border-radius:8px;margin-bottom:5px;align-items:center">
                <div style="font-weight:600">${a.nome}</div>
                <input type="number" id="edit-kills-${a.id}" value="${desemp.abates||0}" min="0" style="padding:8px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:6px;color:white;text-align:center">
                <input type="number" id="edit-assist-${a.id}" value="${desemp.assistencias||0}" min="0" style="padding:8px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:6px;color:white;text-align:center">
                <input type="number" id="edit-dano-${a.id}" value="${desemp.dano||0}" min="0" style="padding:8px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:6px;color:white;text-align:center">
                <input type="number" id="edit-sobrev-${a.id}" value="${desemp.sobrevivencia||0}" min="0" step="0.1" style="padding:8px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:6px;color:white;text-align:center">
                <input type="number" id="edit-resgate-${a.id}" value="${desemp.resgate||0}" min="0" style="padding:8px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:6px;color:white;text-align:center">
            </div>
        `;
    });
    
    window.atletasEditando = atletas;
    document.getElementById('modal-edit-partida').style.display = 'block';
}

async function salvarEdicaoPartida() {
    const id = document.getElementById('edit-partida-id').value;
    const data = document.getElementById('edit-partida-data').value;
    const hora = document.getElementById('edit-partida-hora').value;
    const numero = document.getElementById('edit-partida-numero').value;
    const mapa = document.getElementById('edit-partida-mapa').value;
    const posicao = parseInt(document.getElementById('edit-partida-posicao')?.value) || null;
    
    const desempenhos = window.atletasEditando.map(a => ({
        id_atleta: a.id,
        abates: parseInt(document.getElementById(`edit-kills-${a.id}`).value) || 0,
        assistencias: parseInt(document.getElementById(`edit-assist-${a.id}`).value) || 0,
        dano: parseInt(document.getElementById(`edit-dano-${a.id}`).value) || 0,
        sobrevivencia: parseFloat(document.getElementById(`edit-sobrev-${a.id}`).value) || 0,
        resgate: parseInt(document.getElementById(`edit-resgate-${a.id}`).value) || 0
    }));
    
    const r = await fetch(`/api/partidas/${id}`, {
        method: 'PUT',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({
            data_partida: data,
            horario: hora,
            numero_partida: parseInt(numero),
            mapa: mapa,
            posicao: posicao,
            nome_equipe: partidaEditando.nome_equipe,
            desempenhos: desempenhos
        })
    });
    
    if (r.ok) {
        alert('✅ Partida atualizada com sucesso!');
        fecharModalEdit();
        loadHistorico();
    } else {
        const e = await r.json();
        alert(e.error || 'Erro ao atualizar');
    }
}

function fecharModalEdit() {
    document.getElementById('modal-edit-partida').style.display = 'none';
    partidaEditando = null;
}

function togglePartidaDetails(id) {
    const d = document.getElementById(`details-${id}`);
    const a = document.getElementById(`arrow-${id}`);
    if (d.style.display === 'none') { 
        d.style.display = 'block'; 
        a.textContent = '▲'; 
    } else { 
        d.style.display = 'none'; 
        a.textContent = '▼'; 
    }
}

async function deletarPartida(id) {
    if (!confirm('Tem certeza que deseja excluir esta partida?')) return;
    await fetch(`/api/partidas/${id}`, { method: 'DELETE' });
    alert('✅ Partida excluída!');
    loadHistorico();
}

// ==================== INICIALIZAÇÃO ====================
document.addEventListener('DOMContentLoaded', () => {
    // Pré-carregar selects para evitar aparecer só "Geral" antes da requisição concluir
    loadAtletasSelect();
    carregarPeriodosScout();
    carregarPeriodos();
});

// ==================== SCOUT DE EQUIPE ====================

let chartsEquipe = { mapas: null, posicoes: null, evolucao: null };

async function carregarEquipesScout() {
    const r = await fetch('/api/equipes');
    const equipes = await r.json();
    const select = document.getElementById('scout-equipe-select');
    if (select) {
        select.innerHTML = '<option value="">Selecione uma Equipe...</option>' + 
            equipes.map(e => `<option value="${e}">${e}</option>`).join('');
    }
}

async function loadScoutEquipe() {
    const equipe = document.getElementById('scout-equipe-select').value;
    if (!equipe) {
        document.getElementById('scout-equipe-content').style.display = 'none';
        document.getElementById('scout-equipe-empty').style.display = 'flex';
        return;
    }
    
    // Pegar filtro de período principal
    const periodoSelect = document.getElementById('scout-equipe-periodo');
    const periodoValue = periodoSelect.value;
    // Atualiza botão de apagar
    atualizarBotaoApagarPeriodoRanking();
    
    // Pegar filtro de comparação
    const compararSelect = document.getElementById('scout-equipe-comparar');
    const compararValue = compararSelect.value;
    
    let url = `/api/scout/equipe/${encodeURIComponent(equipe)}`;
    let params = [];
    
    // Adicionar parâmetros de data se houver período selecionado
    if (periodoValue !== 'TODOS' && periodoValue.includes('|')) {
        const [inicio, fim] = periodoValue.split('|');
        params.push(`inicio=${inicio}&fim=${fim}`);
    }
    
    // Adicionar parâmetros de comparação se houver
    if (compararValue && compararValue.includes('|')) {
        const [inicioComp, fimComp] = compararValue.split('|');
        params.push(`inicio_comparacao=${inicioComp}&fim_comparacao=${fimComp}`);
    }
    
    if (params.length > 0) {
        url += '?' + params.join('&');
    }
    
    const r = await fetch(url);
    const data = await r.json();
    
    // Mostrar conteúdo
    document.getElementById('scout-equipe-content').style.display = 'block';
    document.getElementById('scout-equipe-empty').style.display = 'none';
    
    // Atualizar stats cards
    document.getElementById('equipe-partidas').textContent = data.stats.partidas_total || 0;
    document.getElementById('equipe-kills-total').textContent = data.stats.kills_total || 0;
    document.getElementById('equipe-kills-partida').textContent = (data.stats.kills_por_partida || 0).toFixed(1);
    document.getElementById('equipe-taxa-vitoria').textContent = (data.stats.taxa_vitoria || 0).toFixed(1) + '%';
    
    document.getElementById('equipe-vitorias').textContent = data.stats.vitorias || 0;
    document.getElementById('equipe-top3').textContent = data.stats.top3 || 0;
    document.getElementById('equipe-top5').textContent = data.stats.top5 || 0;
        document.getElementById('equipe-pontos-total').textContent = data.stats.pontos_total || 0;
    document.getElementById('equipe-pontos-media').textContent = (data.stats.pontos_media || 0).toFixed(1);
    
    // Renderizar gráficos
    renderChartEquipeMapas(data.stats_por_mapa);
    renderChartEquipePosicoes(data.distribuicao_posicoes);
    renderChartEquipeEvolucao(data.evolucao);
    
    // Renderizar ranking interno
    renderRankingInterno(data.ranking_interno);
    
    // Renderizar histórico
    renderHistoricoEquipe(data.historico);
}

function renderChartEquipeMapas(stats_mapas) {
    if (chartsEquipe.mapas) chartsEquipe.mapas.destroy();
    
    if (!stats_mapas || stats_mapas.length === 0) return;
    
    const mapas = stats_mapas.map(m => m.mapa);
    const kills = stats_mapas.map(m => m.kills_total || 0);
    const posicoes = stats_mapas.map(m => m.posicao_media || 0);
    
    chartsEquipe.mapas = new Chart(document.getElementById('chart-equipe-mapas'), {
        type: 'bar',
        data: {
            labels: mapas,
            datasets: [
                {
                    label: 'Kills Totais',
                    data: kills,
                    backgroundColor: '#d32f2f',
                    yAxisID: 'y',
                    borderRadius: 8
                },
                {
                    label: 'Posição Média',
                    data: posicoes,
                    backgroundColor: '#ff9800',
                    yAxisID: 'y1',
                    borderRadius: 8
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                y: {
                    type: 'linear',
                    position: 'left',
                    title: { display: true, text: 'Kills', color: '#fff' },
                    ticks: { color: '#fff' },
                    grid: { color: 'rgba(255,255,255,0.1)' }
                },
                y1: {
                    type: 'linear',
                    position: 'right',
                    title: { display: true, text: 'Posição', color: '#fff' },
                    ticks: { color: '#fff', reverse: true },
                    grid: { display: false }
                },
                x: {
                    ticks: { color: '#fff' },
                    grid: { display: false }
                }
            },
            plugins: {
                legend: { labels: { color: '#fff', font: { size: 11 } } }
            }
        }
    });
}

function renderChartEquipePosicoes(distribuicao) {
    if (chartsEquipe.posicoes) chartsEquipe.posicoes.destroy();
    
    if (!distribuicao || distribuicao.length === 0) return;
    
    const posicoes = distribuicao.map(d => `#${d.posicao}`);
    const quantidades = distribuicao.map(d => d.quantidade);
    
    // Cores: ouro para #1, prata para #2, bronze para #3, cinza resto
    const cores = distribuicao.map(d => {
        if (d.posicao === 1) return '#FFD700';
        if (d.posicao === 2) return '#C0C0C0';
        if (d.posicao === 3) return '#CD7F32';
        return '#888';
    });
    
    chartsEquipe.posicoes = new Chart(document.getElementById('chart-equipe-posicoes'), {
        type: 'bar',
        data: {
            labels: posicoes,
            datasets: [{
                label: 'Quantidade',
                data: quantidades,
                backgroundColor: cores,
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            indexAxis: 'y',
            scales: {
                x: { 
                    ticks: { color: '#fff' },
                    grid: { color: 'rgba(255,255,255,0.1)' }
                },
                y: { 
                    ticks: { color: '#fff' },
                    grid: { display: false }
                }
            },
            plugins: {
                legend: { display: false }
            }
        }
    });
}

function renderChartEquipeEvolucao(evolucao) {
    if (chartsEquipe.evolucao) chartsEquipe.evolucao.destroy();
    
    if (!evolucao || evolucao.length === 0) return;
    
    // Reverter para ordem cronológica
    evolucao = [...evolucao].reverse();
    
    const labels = evolucao.map((e, i) => `P${i+1}`);
    const kills = evolucao.map(e => e.kills);
    const posicoes = evolucao.map(e => e.posicao || null);
    
    chartsEquipe.evolucao = new Chart(document.getElementById('chart-equipe-evolucao'), {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Kills',
                    data: kills,
                    borderColor: '#4caf50',
                    backgroundColor: 'rgba(76, 175, 80, 0.1)',
                    yAxisID: 'y',
                    tension: 0.3
                },
                {
                    label: 'Posição',
                    data: posicoes,
                    borderColor: '#ff9800',
                    backgroundColor: 'rgba(255, 152, 0, 0.1)',
                    yAxisID: 'y1',
                    tension: 0.3
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                y: {
                    position: 'left',
                    title: { display: true, text: 'Kills', color: '#fff' },
                    ticks: { color: '#fff' },
                    grid: { color: 'rgba(255,255,255,0.1)' }
                },
                y1: {
                    position: 'right',
                    title: { display: true, text: 'Posição', color: '#fff' },
                    ticks: { color: '#fff', reverse: true },
                    grid: { display: false }
                },
                x: {
                    ticks: { color: '#fff' },
                    grid: { display: false }
                }
            },
            plugins: {
                legend: { labels: { color: '#fff', font: { size: 11 } } }
            }
        }
    });
}

function renderRankingInterno(ranking) {
    const container = document.getElementById('equipe-ranking-interno');
    
    if (!ranking || ranking.length === 0) {
        container.innerHTML = '<div style="text-align: center; padding: 40px; color: #888;">Nenhum jogador encontrado</div>';
        return;
    }
    
    container.innerHTML = ranking.map((j, i) => {
        const foto = j.caminho_foto ? `/uploads/${j.caminho_foto.split('/').pop()}` : '';
        const medalha = i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : ''));
        
        return `
            <div class="jogador-card">
                <div class="jogador-medalha">${medalha || `${i+1}º`}</div>
                ${foto ? `<img src="${foto}" class="jogador-foto">` : '<div class="jogador-foto-placeholder">👤</div>'}
                <div style="flex: 1;">
                    <div style="font-weight: 600; font-size: 14px;">${j.nome}</div>
                    <div style="font-size: 12px; color: #888;">${j.kills_total} kills • ${(j.kills_media || 0).toFixed(1)} K/D • ${j.partidas} partidas</div>
                </div>
            </div>
        `;
    }).join('');
}

function renderHistoricoEquipe(historico) {
    const container = document.getElementById('equipe-historico');
    
    if (!historico || historico.length === 0) {
        container.innerHTML = '<div style="text-align: center; padding: 40px; color: #888;">Nenhuma partida encontrada</div>';
        return;
    }
    
    container.innerHTML = `
        <div style="display: grid; grid-template-columns: 1fr 1fr 1fr 1fr 1fr 1fr 1fr; gap: 10px; padding: 12px; background: rgba(255,255,255,0.05); border-radius: 8px; margin-bottom: 10px; font-weight: bold; color: #888; font-size: 12px;">
            <div>DATA</div>
            <div>PARTIDA</div>
            <div>MAPA</div>
            <div style="text-align: center;">POSIÇÃO</div>
            <div style="text-align: center;">PONTOS</div>
            <div style="text-align: center;">KILLS</div>
            <div style="text-align: center;">DANO</div>
        </div>
        ${historico.map((h, i) => {
            let bgPosicao, textColor;
            if (h.posicao === 1) {
                bgPosicao = '#FFD700';
                textColor = '#000';
            } else if (h.posicao === 2) {
                bgPosicao = '#C0C0C0';
                textColor = '#000';
            } else if (h.posicao === 3) {
                bgPosicao = '#CD7F32';
                textColor = '#000';
            } else {
                bgPosicao = 'rgba(255,255,255,0.1)';
                textColor = '#fff';
            }
            
            return `
                <div style="display: grid; grid-template-columns: 1fr 1fr 1fr 1fr 1fr 1fr 1fr; gap: 10px; padding: 12px; background: ${i%2===0 ? 'rgba(255,255,255,0.02)' : 'transparent'}; border-radius: 8px; margin-bottom: 5px; align-items: center;">
                    <div style="font-size: 13px;">${h.data_partida}</div>
                    <div style="font-size: 13px;">Partida ${h.numero_partida}</div>
                    <div style="font-size: 13px;">${h.mapa || '-'}</div>
                    <div style="text-align: center;">
                        ${h.posicao ? `<span class="posicao-badge" style="background: ${bgPosicao}; color: ${textColor};">#${h.posicao}</span>` : '-'}
                    </div>
                    <div style="text-align: center; color: #4ade80; font-weight: bold;">${h.pontos || 0}</div>
                    <div style="text-align: center; color: #ffca28; font-weight: bold;">${h.kills_equipe || 0}</div>
                    <div style="text-align: center; color: #aaa;">${h.dano_equipe || 0}</div>
                </div>
            `;
        }).join('')}
    `;
}

// Atualizar função showPage para carregar equipes
const _originalShowPage = window.showPage;
window.showPage = function(pageName) {
    _originalShowPage(pageName);
    if (pageName === 'scout-equipe') {
        carregarEquipesScout();
    }
};

// Atualizar salvarPartida para incluir posição
const _originalSalvarPartida = window.salvarPartida;
window.salvarPartida = async function() {
    const data = document.getElementById('partida-data').value;
    const hora = document.getElementById('partida-hora').value;
    const numero = document.getElementById('partida-numero').value;
    const mapa = document.getElementById('partida-mapa').value;
    const posicao = parseInt(document.getElementById('partida-posicao')?.value) || null;
    const equipe = document.getElementById('partida-equipe').value;
    
    if (!data || !hora || !equipe) { 
        alert('Preencha todos os campos obrigatórios!'); 
        return; 
    }
    
    const desempenhos = window.atletasPartida.map(a => ({
        id_atleta: a.id,
        abates: parseInt(document.getElementById(`kills-${a.id}`).value) || 0,
        assistencias: parseInt(document.getElementById(`assist-${a.id}`).value) || 0,
        dano: parseInt(document.getElementById(`dano-${a.id}`).value) || 0,
        sobrevivencia: parseFloat(document.getElementById(`sobrev-${a.id}`).value) || 0,
        resgate: parseInt(document.getElementById(`resgate-${a.id}`).value) || 0
    }));
    
    const r = await fetch('/api/partidas', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ 
            data_partida: data, 
            horario: hora, 
            numero_partida: parseInt(numero), 
            mapa: mapa,
            posicao: posicao,
            nome_equipe: equipe, 
            desempenhos 
        })
    });
    
    if (r.ok) {
        alert('✅ Partida salva com sucesso!');
        
        // NÃO limpar data, hora, número, mapa, posição (para registro sequencial)
        // document.getElementById('partida-data').value = ''; // COMENTADO
        // document.getElementById('partida-hora').value = ''; // COMENTADO
        // if (document.getElementById('partida-posicao')) {
        //     document.getElementById('partida-posicao').value = ''; // COMENTADO
        // }
        
        // Limpar apenas os dados dos jogadores
        window.atletasPartida.forEach(a => {
            document.getElementById(`kills-${a.id}`).value = '0';
            document.getElementById(`assist-${a.id}`).value = '0';
            document.getElementById(`dano-${a.id}`).value = '0';
            document.getElementById(`sobrev-${a.id}`).value = '0';
            document.getElementById(`resgate-${a.id}`).value = '0';
        });
        
        loadHistorico();
    } else {
        const error = await r.json();
        alert('Erro: ' + (error.error || 'Falha ao salvar'));
    }
};

// Atualizar salvarEdicaoPartida para incluir posição
const _originalSalvarEdicaoPartida = window.salvarEdicaoPartida;
window.salvarEdicaoPartida = async function() {
    const id = window.partidaEditando?.id;
    if (!id) {
        alert('Erro: ID da partida não encontrado');
        return;
    }
    
    const data = document.getElementById('edit-partida-data').value;
    const hora = document.getElementById('edit-partida-hora').value;
    const numero = document.getElementById('edit-partida-numero').value;
    const mapa = document.getElementById('edit-partida-mapa').value;
    
    // Pegar posição de forma robusta
    let posicao = null;
    const campoPosicao = document.getElementById('edit-partida-posicao');
    if (campoPosicao && campoPosicao.value && campoPosicao.value.trim() !== '') {
        const valorPosicao = parseInt(campoPosicao.value.trim());
        if (!isNaN(valorPosicao) && valorPosicao > 0) {
            posicao = valorPosicao;
        }
    }
    
    console.log('SALVANDO EDIÇÃO - Posição:', posicao);
    
    const desempenhos = window.atletasEditando.map(a => ({
        id_atleta: a.id,
        abates: parseInt(document.getElementById(`edit-kills-${a.id}`).value) || 0,
        assistencias: parseInt(document.getElementById(`edit-assist-${a.id}`).value) || 0,
        dano: parseInt(document.getElementById(`edit-dano-${a.id}`).value) || 0,
        sobrevivencia: parseFloat(document.getElementById(`edit-sobrev-${a.id}`).value) || 0,
        resgate: parseInt(document.getElementById(`edit-resgate-${a.id}`).value) || 0
    }));
    
    const payload = {
        data_partida: data,
        horario: hora,
        numero_partida: parseInt(numero),
        mapa: mapa,
        posicao: posicao,
        nome_equipe: window.partidaEditando.nome_equipe,
        desempenhos: desempenhos
    };
    
    console.log('PAYLOAD COMPLETO:', JSON.stringify(payload, null, 2));
    
    const r = await fetch(`/api/partidas/${id}`, {
        method: 'PUT',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify(payload)
    });
    
    if (r.ok) {
        alert('✅ Partida atualizada com sucesso!');
        fecharModalEdit();
        loadHistorico();
    } else {
        const erro = await r.json();
        alert('Erro ao atualizar: ' + (erro.error || 'Erro desconhecido'));
    }
};

// ==================== RANKING - APAGAR PERÍODO PERSONALIZADO ====================
function atualizarBotaoApagarPeriodoRanking() {
    const btn = document.getElementById('btn-apagar-periodo');
    const select = document.getElementById('filter-periodo');
    if (!btn || !select) return;

    const opt = select.options[select.selectedIndex];
    const id = opt ? opt.getAttribute('data-periodo-id') : null;

    // Só permite apagar quando é período do banco (tem id)
    btn.disabled = !id;
    btn.style.opacity = id ? '1' : '0.5';
}

async function apagarPeriodoSelecionadoRanking() {
    const select = document.getElementById('filter-periodo');
    if (!select) return;

    const opt = select.options[select.selectedIndex];
    const id = opt ? opt.getAttribute('data-periodo-id') : null;

    if (!id) {
        alert('Selecione um período personalizado para apagar.');
        return;
    }

    const label = opt.textContent || 'este período';
    if (!confirm(`Apagar ${label}?\n\nIsso remove o período da lista (não apaga partidas/atletas).`)) return;

    try {
        const r = await fetch(`/api/periodos/${id}`, { method: 'DELETE' });
        if (!r.ok) throw new Error('Falha ao apagar período');
        await carregarPeriodos();
        loadRanking();
    } catch (e) {
        console.error(e);
        alert('Não foi possível apagar o período. Verifique o servidor.');
    }
}

