// ==================== SOLUÃ‡ÃƒO ATUALIZADA - COM FILTRO DE JOGADORES ====================

// ==================== FUNÃ‡ÃƒO AUXILIAR - VERIFICAR SE JOGADOR NÃƒO JOGOU ====================
function jogadorNaoJogou(desempenho) {
    // Retorna true se TODOS os valores forem 0
    return desempenho.abates === 0 && 
           desempenho.assistencias === 0 && 
           desempenho.dano === 0 && 
           desempenho.sobrevivencia === 0 && 
           desempenho.resgate === 0;
}

// ==================== REGISTRO DE PARTIDA - COM FILTRO ====================
window.salvarPartida = async function() {
    const data = document.getElementById('partida-data').value;
    const hora = document.getElementById('partida-hora').value;
    const numero = document.getElementById('partida-numero').value;
    const mapa = document.getElementById('partida-mapa').value;
    const equipe = document.getElementById('partida-equipe').value;
    
    // BUSCAR CAMPO CORRETO - Dentro da pÃ¡gina de partidas
    const campoPosicao = document.querySelector('#page-partidas #partida-posicao');
    let posicao = null;
    
    if (campoPosicao && campoPosicao.value !== '') {
        posicao = Number(campoPosicao.value);
    }
    
    console.log('ðŸ" REGISTRO - Campo encontrado:', campoPosicao);
    console.log('ðŸ" REGISTRO - Valor do campo:', campoPosicao?.value);
    console.log('ðŸ" REGISTRO - PosiÃ§Ã£o final:', posicao);
    
    if (!data || !hora || !equipe) { 
        alert('âŒ Preencha Data, HorÃ¡rio e Equipe!'); 
        return; 
    }
    
    if (!posicao || posicao < 1 || posicao > 32) {
        alert('âŒ Digite a POSIÃ‡ÃƒO da partida (#1 a #32)!');
        if (campoPosicao) campoPosicao.focus();
        return;
    }
    
    // COLETAR DESEMPENHOS DE TODOS OS ATLETAS
    const todosDesempenhos = window.atletasPartida.map(a => ({
        id_atleta: a.id,
        nome_atleta: a.nome, // Para logging
        abates: parseInt(document.getElementById(`kills-${a.id}`).value) || 0,
        assistencias: parseInt(document.getElementById(`assist-${a.id}`).value) || 0,
        dano: parseInt(document.getElementById(`dano-${a.id}`).value) || 0,
        sobrevivencia: parseFloat(document.getElementById(`sobrev-${a.id}`).value) || 0,
        resgate: parseInt(document.getElementById(`resgate-${a.id}`).value) || 0
    }));
    
    // FILTRAR APENAS JOGADORES QUE JOGARAM (pelo menos 1 valor diferente de 0)
    const desempenhos = todosDesempenhos.filter(d => !jogadorNaoJogou(d));
    
    // REMOVER campo nome_atleta antes de enviar (era só para logging)
    desempenhos.forEach(d => delete d.nome_atleta);
    
    // LOG DE CONTROLE
    const jogadoresExcluidos = todosDesempenhos.filter(d => jogadorNaoJogou(d));
    console.log('âœ… Jogadores que jogaram:', desempenhos.length);
    console.log('âŒ Jogadores excluÃ­dos (todos zeros):', jogadoresExcluidos.length);
    if (jogadoresExcluidos.length > 0) {
        console.log('ðŸšº Jogadores nÃ£o incluÃ­dos:', jogadoresExcluidos.map(j => j.nome_atleta).join(', '));
    }
    
    // VALIDAÃ‡ÃƒO - Pelo menos 1 jogador deve ter jogado
    if (desempenhos.length === 0) {
        alert('âŒ Nenhum jogador teve desempenho registrado! Pelo menos 1 jogador precisa ter valores diferentes de zero.');
        return;
    }
    
    console.log('ðŸ"¦ PAYLOAD:', { posicao: posicao, mapa: mapa, equipe: equipe, jogadores: desempenhos.length });
    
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
            desempenhos // JÃ¡ filtrado - sÃ³ jogadores que realmente jogaram
        })
    });
    
    if (r.ok) {
        let mensagem = `âœ… Partida salva com sucesso!\nPosiÃ§Ã£o: #${posicao}\nPontos: ${calcularPontos(posicao)}\nJogadores: ${desempenhos.length}`;
        
        if (jogadoresExcluidos.length > 0) {
            mensagem += `\n\nâ„¹ï¸ ${jogadoresExcluidos.length} jogador(es) nÃ£o incluÃ­do(s) (sem estatÃ­sticas)`;
        }
        
        alert(mensagem);
        
        // Limpar apenas dados dos jogadores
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
        alert('âŒ Erro: ' + (error.error || 'Falha ao salvar'));
    }
};

// ==================== EDIÃ‡ÃƒO DE PARTIDA - COM FILTRO ====================
window.salvarEdicaoPartida = async function() {
    const id = window.partidaEditando?.id;
    if (!id) return;
    
    const data = document.getElementById('edit-partida-data').value;
    const hora = document.getElementById('edit-partida-hora').value;
    const numero = document.getElementById('edit-partida-numero').value;
    const mapa = document.getElementById('edit-partida-mapa').value;
    
    // BUSCAR CAMPO CORRETO - Dentro do modal de ediÃ§Ã£o
    const campoPosicao = document.querySelector('#modal-edit-partida #edit-partida-posicao');
    let posicao = null;
    
    if (campoPosicao && campoPosicao.value !== '') {
        posicao = Number(campoPosicao.value);
    }
    
    console.log('ðŸ" EDIÃ‡ÃƒO - Campo encontrado:', campoPosicao);
    console.log('ðŸ" EDIÃ‡ÃƒO - Valor do campo:', campoPosicao?.value);
    console.log('ðŸ" EDIÃ‡ÃƒO - PosiÃ§Ã£o final:', posicao);
    
    if (!posicao || posicao < 1 || posicao > 32) {
        alert('âŒ Digite a POSIÃ‡ÃƒO da partida (#1 a #32)!');
        if (campoPosicao) campoPosicao.focus();
        return;
    }
    
    // COLETAR DESEMPENHOS DE TODOS OS ATLETAS
    const todosDesempenhos = window.atletasEditando.map(a => ({
        id_atleta: a.id,
        nome_atleta: a.nome, // Para logging
        abates: parseInt(document.getElementById(`edit-kills-${a.id}`).value) || 0,
        assistencias: parseInt(document.getElementById(`edit-assist-${a.id}`).value) || 0,
        dano: parseInt(document.getElementById(`edit-dano-${a.id}`).value) || 0,
        sobrevivencia: parseFloat(document.getElementById(`edit-sobrev-${a.id}`).value) || 0,
        resgate: parseInt(document.getElementById(`edit-resgate-${a.id}`).value) || 0
    }));
    
    // FILTRAR APENAS JOGADORES QUE JOGARAM
    const desempenhos = todosDesempenhos.filter(d => !jogadorNaoJogou(d));
    
    // REMOVER campo nome_atleta antes de enviar
    desempenhos.forEach(d => delete d.nome_atleta);
    
    // LOG DE CONTROLE
    const jogadoresExcluidos = todosDesempenhos.filter(d => jogadorNaoJogou(d));
    console.log('âœ… Jogadores que jogaram:', desempenhos.length);
    console.log('âŒ Jogadores excluÃ­dos (todos zeros):', jogadoresExcluidos.length);
    if (jogadoresExcluidos.length > 0) {
        console.log('ðŸšº Jogadores nÃ£o incluÃ­dos:', jogadoresExcluidos.map(j => j.nome_atleta).join(', '));
    }
    
    // VALIDAÃ‡ÃƒO - Pelo menos 1 jogador deve ter jogado
    if (desempenhos.length === 0) {
        alert('âŒ Nenhum jogador teve desempenho registrado! Pelo menos 1 jogador precisa ter valores diferentes de zero.');
        return;
    }
    
    console.log('ðŸ"¦ PAYLOAD EDIÃ‡ÃƒO:', { posicao: posicao, jogadores: desempenhos.length });
    
    const r = await fetch(`/api/partidas/${id}`, {
        method: 'PUT',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({
            data_partida: data,
            horario: hora,
            numero_partida: parseInt(numero),
            mapa: mapa,
            posicao: posicao,
            nome_equipe: window.partidaEditando.nome_equipe,
            desempenhos: desempenhos // JÃ¡ filtrado
        })
    });
    
    if (r.ok) {
        let mensagem = `âœ… Partida atualizada!\nPosiÃ§Ã£o: #${posicao}\nPontos: ${calcularPontos(posicao)}\nJogadores: ${desempenhos.length}`;
        
        if (jogadoresExcluidos.length > 0) {
            mensagem += `\n\nâ„¹ï¸ ${jogadoresExcluidos.length} jogador(es) nÃ£o incluÃ­do(s) (sem estatÃ­sticas)`;
        }
        
        alert(mensagem);
        fecharModalEdit();
        loadHistorico();
    } else {
        alert('âŒ Erro ao atualizar');
    }
};

// ==================== CALCULAR PONTOS ====================
function calcularPontos(posicao) {
    const tabela = {1:10, 2:6, 3:5, 4:4, 5:3, 6:2, 7:1, 8:1};
    return tabela[posicao] || 0;
}

console.log('âœ… Sistema com filtro de jogadores inativos ativado!');
console.log('âœ… Jogadores com todos os valores em 0 nÃ£o serÃ£o incluÃ­dos nas estatÃ­sticas');
