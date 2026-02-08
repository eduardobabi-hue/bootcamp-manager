from flask import Flask, render_template, jsonify, request, send_from_directory
import sqlite3
from datetime import datetime, timedelta
import os
from werkzeug.utils import secure_filename

# =========================================================
# CONFIGURAÇÃO PARA PRODUÇÃO
# =========================================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_NAME = os.path.join(BASE_DIR, "bootcamp_dados.db")
UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")
MAPAS_DIR = os.path.join(BASE_DIR, "mapas")

os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(MAPAS_DIR, exist_ok=True)

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024  # 16MB max
app.config["UPLOAD_FOLDER"] = UPLOAD_DIR
app.config["MAPAS_FOLDER"] = MAPAS_DIR

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "gif"}

def allowed_file(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS

# =========================================================
# FUNÇÕES DE DATA
# =========================================================

def data_partida_iso_sql(col: str = "p.data_partida") -> str:
    """Return a SQLite expression that normalizes a stored date to ISO (YYYY-MM-DD)."""
    return (
        f"CASE WHEN instr({col}, '/') > 0 "
        f"THEN date(substr({col}, 7, 4) || '-' || substr({col}, 4, 2) || '-' || substr({col}, 1, 2)) "
        f"ELSE date({col}) END"
    )

def normalize_date_param(value: str) -> str:
    """Normalize incoming date params to ISO (YYYY-MM-DD)."""
    if not value:
        return value
    v = value.strip()
    try:
        if "/" in v:
            return datetime.strptime(v, "%d/%m/%Y").strftime("%Y-%m-%d")
        return datetime.fromisoformat(v[:10]).strftime("%Y-%m-%d")
    except Exception:
        return v

# =========================================================
# BANCO DE DADOS
# =========================================================

def get_db_connection():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    return conn

def calcular_pontos_pubg(posicao):
    """Calcula pontos baseado na posição (sistema PUBG Mobile)"""
    if posicao is None:
        return 0
    
    tabela_pontos = {
        1: 10, 2: 6, 3: 5, 4: 4, 5: 3, 6: 2, 7: 1, 8: 1
    }
    return tabela_pontos.get(posicao, 0)

def inicializar_banco():
    """Cria tabelas se não existirem"""
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()

    cursor.execute(
        "CREATE TABLE IF NOT EXISTS atletas (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL, equipe TEXT, caminho_foto TEXT)"
    )
    cursor.execute(
        "CREATE TABLE IF NOT EXISTS partidas (id INTEGER PRIMARY KEY AUTOINCREMENT, data_partida TEXT, horario TEXT, numero_partida INTEGER, nome_equipe TEXT, mapa TEXT, posicao INTEGER, pontos INTEGER DEFAULT 0)"
    )
    cursor.execute(
        """CREATE TABLE IF NOT EXISTS desempenho (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            id_partida INTEGER,
            id_atleta INTEGER,
            abates INTEGER DEFAULT 0,
            assistencias INTEGER DEFAULT 0,
            dano INTEGER DEFAULT 0,
            sobrevivencia REAL DEFAULT 0.0,
            resgate INTEGER DEFAULT 0,
            FOREIGN KEY(id_partida) REFERENCES partidas(id),
            FOREIGN KEY(id_atleta) REFERENCES atletas(id)
        )"""
    )
    cursor.execute(
        "CREATE TABLE IF NOT EXISTS equipes_logos (nome_equipe TEXT PRIMARY KEY, caminho_logo TEXT)"
    )
    cursor.execute(
        """CREATE TABLE IF NOT EXISTS periodos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nome TEXT NOT NULL,
            tipo TEXT DEFAULT 'personalizado',
            data_inicio TEXT NOT NULL,
            data_fim TEXT NOT NULL,
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            arquivado BOOLEAN DEFAULT 0
        )"""
    )

    # Verificar e adicionar colunas se necessário
    cursor.execute("PRAGMA table_info(partidas)")
    colunas = [col[1] for col in cursor.fetchall()]

    if "mapa" not in colunas:
        try:
            cursor.execute("ALTER TABLE partidas ADD COLUMN mapa TEXT")
        except sqlite3.OperationalError:
            pass

    if "posicao" not in colunas:
        try:
            cursor.execute("ALTER TABLE partidas ADD COLUMN posicao INTEGER")
        except sqlite3.OperationalError:
            pass

    if "pontos" not in colunas:
        try:
            cursor.execute("ALTER TABLE partidas ADD COLUMN pontos INTEGER DEFAULT 0")
        except sqlite3.OperationalError:
            pass

    conn.commit()
    conn.close()
    print("✅ Banco de dados inicializado!")

# =========================================================
# ROTAS PRINCIPAIS
# =========================================================

@app.route("/")
def index():
    """Página principal"""
    return render_template("index.html")

# ==================== API - ATLETAS ====================

@app.route("/api/atletas", methods=["GET"])
def get_atletas():
    """Retorna todos os atletas"""
    conn = get_db_connection()
    atletas = conn.execute(
        "SELECT id, nome, equipe, caminho_foto FROM atletas ORDER BY equipe, nome"
    ).fetchall()
    conn.close()
    return jsonify([dict(row) for row in atletas])

@app.route("/api/atletas/<int:id>", methods=["GET"])
def get_atleta(id):
    """Retorna um atleta específico"""
    conn = get_db_connection()
    atleta = conn.execute("SELECT * FROM atletas WHERE id = ?", (id,)).fetchone()
    conn.close()
    if atleta:
        return jsonify(dict(atleta))
    return jsonify({"error": "Atleta não encontrado"}), 404

@app.route("/api/atletas", methods=["POST"])
def create_atleta():
    """Cria novo atleta"""
    data = request.json
    nome = data.get("nome")
    equipe = data.get("equipe", "")
    foto = data.get("caminho_foto", "")

    if not nome:
        return jsonify({"error": "Nome é obrigatório"}), 400

    conn = get_db_connection()

    if equipe:
        count = conn.execute(
            "SELECT COUNT(*) FROM atletas WHERE equipe = ?", (equipe,)
        ).fetchone()[0]
        if count >= 6:
            conn.close()
            return jsonify({"error": "Equipe já tem 6 jogadores"}), 400

    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO atletas (nome, equipe, caminho_foto) VALUES (?, ?, ?)",
        (nome, equipe, foto),
    )
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()

    return jsonify({"id": new_id, "nome": nome, "equipe": equipe}), 201

@app.route("/api/atletas/<int:id>", methods=["PUT"])
def update_atleta(id):
    """Atualiza um atleta"""
    data = request.json
    nome = data.get("nome")
    equipe = data.get("equipe", "")
    foto = data.get("caminho_foto")

    if not nome:
        return jsonify({"error": "Nome é obrigatório"}), 400

    conn = get_db_connection()
    
    if equipe:
        atleta_atual = conn.execute("SELECT equipe FROM atletas WHERE id = ?", (id,)).fetchone()
        if atleta_atual and atleta_atual["equipe"] != equipe:
            count = conn.execute(
                "SELECT COUNT(*) FROM atletas WHERE equipe = ? AND id != ?", (equipe, id)
            ).fetchone()[0]
            if count >= 6:
                conn.close()
                return jsonify({"error": "Equipe já tem 6 jogadores"}), 400

    if foto is not None:
        conn.execute(
            "UPDATE atletas SET nome = ?, equipe = ?, caminho_foto = ? WHERE id = ?",
            (nome, equipe, foto, id),
        )
    else:
        conn.execute(
            "UPDATE atletas SET nome = ?, equipe = ? WHERE id = ?",
            (nome, equipe, id),
        )
    
    conn.commit()
    conn.close()

    return jsonify({"message": "Atleta atualizado com sucesso"})

@app.route("/api/atletas/<int:id>", methods=["DELETE"])
def delete_atleta(id):
    """Deleta um atleta"""
    conn = get_db_connection()
    conn.execute("DELETE FROM desempenho WHERE id_atleta = ?", (id,))
    conn.execute("DELETE FROM atletas WHERE id = ?", (id,))
    conn.commit()
    conn.close()

    return jsonify({"message": "Atleta deletado com sucesso"})

# ==================== API - PARTIDAS ====================

@app.route("/api/partidas", methods=["GET"])
def get_partidas():
    """Retorna todas as partidas"""
    conn = get_db_connection()
    partidas = conn.execute("""
        SELECT p.*, 
               GROUP_CONCAT(d.id_atleta) as atletas_ids,
               GROUP_CONCAT(a.nome) as atletas_nomes
        FROM partidas p
        LEFT JOIN desempenho d ON p.id = d.id_partida
        LEFT JOIN atletas a ON d.id_atleta = a.id
        GROUP BY p.id
        ORDER BY p.id DESC
    """).fetchall()
    conn.close()
    
    result = []
    for p in partidas:
        partida_dict = dict(p)
        if partida_dict['atletas_ids']:
            partida_dict['atletas'] = [
                {'id': int(aid), 'nome': nome}
                for aid, nome in zip(
                    partida_dict['atletas_ids'].split(','),
                    partida_dict['atletas_nomes'].split(',')
                )
            ]
        else:
            partida_dict['atletas'] = []
        del partida_dict['atletas_ids']
        del partida_dict['atletas_nomes']
        result.append(partida_dict)
    
    return jsonify(result)

@app.route("/api/partidas", methods=["POST"])
def create_partida():
    """Cria nova partida"""
    data = request.json
    data_partida = normalize_date_param(data.get("data_partida"))
    horario = data.get("horario")
    numero = data.get("numero_partida")
    equipe = data.get("nome_equipe")
    mapa = data.get("mapa", "")
    posicao = data.get("posicao")
    desempenhos = data.get("desempenhos", [])

    if not data_partida or not equipe:
        return jsonify({"error": "Data e equipe são obrigatórios"}), 400

    if not posicao or posicao < 1 or posicao > 32:
        return jsonify({"error": "Posição deve estar entre 1 e 32"}), 400

    pontos = calcular_pontos_pubg(posicao)

    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute(
        """INSERT INTO partidas 
           (data_partida, horario, numero_partida, nome_equipe, mapa, posicao, pontos) 
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        (data_partida, horario, numero, equipe, mapa, posicao, pontos),
    )
    
    partida_id = cursor.lastrowid

    for d in desempenhos:
        cursor.execute(
            """INSERT INTO desempenho 
               (id_partida, id_atleta, abates, assistencias, dano, sobrevivencia, resgate)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (
                partida_id,
                d["id_atleta"],
                d.get("abates", 0),
                d.get("assistencias", 0),
                d.get("dano", 0),
                d.get("sobrevivencia", 0),
                d.get("resgate", 0),
            ),
        )

    conn.commit()
    conn.close()

    return jsonify({
        "id": partida_id, 
        "message": "Partida criada com sucesso",
        "pontos": pontos
    }), 201

@app.route("/api/partidas/<int:id>", methods=["GET"])
def get_partida(id):
    """Retorna uma partida específica com desempenhos"""
    conn = get_db_connection()
    
    partida = conn.execute("SELECT * FROM partidas WHERE id = ?", (id,)).fetchone()
    
    if not partida:
        conn.close()
        return jsonify({"error": "Partida não encontrada"}), 404
    
    desempenhos = conn.execute("""
        SELECT d.*, a.nome as nome_atleta
        FROM desempenho d
        JOIN atletas a ON d.id_atleta = a.id
        WHERE d.id_partida = ?
    """, (id,)).fetchall()
    
    conn.close()
    
    return jsonify({
        "partida": dict(partida),
        "desempenhos": [dict(d) for d in desempenhos]
    })

@app.route("/api/partidas/<int:id>", methods=["PUT"])
def update_partida(id):
    """Atualiza uma partida"""
    data = request.json
    data_partida = normalize_date_param(data.get("data_partida"))
    horario = data.get("horario")
    numero = data.get("numero_partida")
    equipe = data.get("nome_equipe")
    mapa = data.get("mapa", "")
    posicao = data.get("posicao")
    desempenhos = data.get("desempenhos", [])

    if not posicao or posicao < 1 or posicao > 32:
        return jsonify({"error": "Posição deve estar entre 1 e 32"}), 400

    pontos = calcular_pontos_pubg(posicao)

    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute(
        """UPDATE partidas 
           SET data_partida = ?, horario = ?, numero_partida = ?, 
               nome_equipe = ?, mapa = ?, posicao = ?, pontos = ?
           WHERE id = ?""",
        (data_partida, horario, numero, equipe, mapa, posicao, pontos, id),
    )

    cursor.execute("DELETE FROM desempenho WHERE id_partida = ?", (id,))

    for d in desempenhos:
        cursor.execute(
            """INSERT INTO desempenho 
               (id_partida, id_atleta, abates, assistencias, dano, sobrevivencia, resgate)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (
                id,
                d["id_atleta"],
                d.get("abates", 0),
                d.get("assistencias", 0),
                d.get("dano", 0),
                d.get("sobrevivencia", 0),
                d.get("resgate", 0),
            ),
        )

    conn.commit()
    conn.close()

    return jsonify({"message": "Partida atualizada com sucesso", "pontos": pontos})

@app.route("/api/partidas/<int:id>", methods=["DELETE"])
def delete_partida(id):
    """Deleta uma partida"""
    conn = get_db_connection()
    conn.execute("DELETE FROM desempenho WHERE id_partida = ?", (id,))
    conn.execute("DELETE FROM partidas WHERE id = ?", (id,))
    conn.commit()
    conn.close()

    return jsonify({"message": "Partida deletada com sucesso"})

# ==================== API - EQUIPES ====================

@app.route("/api/equipes", methods=["GET"])
def get_equipes():
    """Retorna todas as equipes únicas"""
    conn = get_db_connection()
    equipes = conn.execute(
        "SELECT DISTINCT equipe FROM atletas WHERE equipe IS NOT NULL AND equipe != '' ORDER BY equipe"
    ).fetchall()
    
    logos = conn.execute("SELECT * FROM equipes_logos").fetchall()
    conn.close()
    
    equipes_list = [e["equipe"] for e in equipes]
    logos_dict = {l["nome_equipe"]: l["caminho_logo"] for l in logos}
    
    return jsonify({
        "equipes": equipes_list,
        "logos": logos_dict
    })

@app.route("/api/equipes/logo", methods=["POST"])
def upload_logo():
    """Upload de logo de equipe"""
    if "logo" not in request.files:
        return jsonify({"error": "Nenhum arquivo enviado"}), 400
    
    file = request.files["logo"]
    nome_equipe = request.form.get("nome_equipe")
    
    if not nome_equipe:
        return jsonify({"error": "Nome da equipe é obrigatório"}), 400
    
    if file.filename == "":
        return jsonify({"error": "Nenhum arquivo selecionado"}), 400
    
    if file and allowed_file(file.filename):
        filename = secure_filename(f"logo_{nome_equipe}_{file.filename}")
        filepath = os.path.join(app.config["UPLOAD_FOLDER"], filename)
        file.save(filepath)
        
        caminho_logo = f"/uploads/{filename}"
        
        conn = get_db_connection()
        conn.execute(
            "INSERT OR REPLACE INTO equipes_logos (nome_equipe, caminho_logo) VALUES (?, ?)",
            (nome_equipe, caminho_logo)
        )
        conn.commit()
        conn.close()
        
        return jsonify({"caminho_logo": caminho_logo}), 201
    
    return jsonify({"error": "Tipo de arquivo não permitido"}), 400

# ==================== API - ESTATÍSTICAS ====================

@app.route("/api/ranking", methods=["GET"])
def get_ranking():
    """Retorna ranking geral de jogadores"""
    inicio = request.args.get('inicio')
    fim = request.args.get('fim')
    
    date_filter = ""
    params = []
    
    if inicio and fim:
        date_filter = f" AND {data_partida_iso_sql()} BETWEEN ? AND ?"
        params = [normalize_date_param(inicio), normalize_date_param(fim)]
    
    conn = get_db_connection()
    
    ranking = conn.execute(f"""
        SELECT 
            a.id,
            a.nome,
            a.equipe,
            a.caminho_foto,
            COUNT(DISTINCT d.id_partida) as partidas,
            COALESCE(SUM(d.abates), 0) as total_kills,
            COALESCE(SUM(d.assistencias), 0) as total_assist,
            COALESCE(SUM(d.dano), 0) as total_dano,
            COALESCE(AVG(d.sobrevivencia), 0) as avg_sobrev,
            COALESCE(SUM(d.resgate), 0) as total_resgate,
            COALESCE(AVG(d.abates), 0) as avg_kills,
            COALESCE(SUM(p.pontos), 0) as total_pontos
        FROM atletas a
        LEFT JOIN desempenho d ON a.id = d.id_atleta
        LEFT JOIN partidas p ON d.id_partida = p.id{date_filter}
        GROUP BY a.id
        HAVING partidas > 0
        ORDER BY total_pontos DESC, total_kills DESC
    """, params).fetchall()
    
    conn.close()
    
    return jsonify([dict(row) for row in ranking])

@app.route("/api/scout/<int:atleta_id>", methods=["GET"])
def get_scout(atleta_id):
    """Retorna estatísticas detalhadas de um atleta"""
    inicio = request.args.get('inicio')
    fim = request.args.get('fim')
    
    conn = get_db_connection()
    
    atleta = conn.execute("SELECT * FROM atletas WHERE id = ?", (atleta_id,)).fetchone()
    
    if not atleta:
        conn.close()
        return jsonify({"error": "Atleta não encontrado"}), 404
    
    date_filter = ""
    params = [atleta_id]
    
    if inicio and fim:
        date_filter = f" AND {data_partida_iso_sql()} BETWEEN ? AND ?"
        params.extend([normalize_date_param(inicio), normalize_date_param(fim)])
    
    stats = conn.execute(f"""
        SELECT 
            COUNT(DISTINCT d.id_partida) as partidas,
            COALESCE(SUM(d.abates), 0) as total_kills,
            COALESCE(SUM(d.assistencias), 0) as total_assist,
            COALESCE(SUM(d.dano), 0) as total_dano,
            COALESCE(AVG(d.sobrevivencia), 0) as avg_sobrev,
            COALESCE(SUM(d.resgate), 0) as total_resgate,
            COALESCE(AVG(d.abates), 0) as avg_kills,
            COALESCE(AVG(d.dano), 0) as avg_dano,
            COALESCE(SUM(p.pontos), 0) as total_pontos
        FROM desempenho d
        JOIN partidas p ON d.id_partida = p.id
        WHERE d.id_atleta = ?{date_filter}
    """, params).fetchone()
    
    historico = conn.execute(f"""
        SELECT 
            p.data_partida,
            p.numero_partida,
            p.mapa,
            p.posicao,
            p.pontos,
            d.abates,
            d.assistencias,
            d.dano,
            d.sobrevivencia,
            d.resgate
        FROM desempenho d
        JOIN partidas p ON d.id_partida = p.id
        WHERE d.id_atleta = ?{date_filter}
        ORDER BY p.id DESC
        LIMIT 20
    """, params).fetchall()
    
    conn.close()
    
    return jsonify({
        "atleta": dict(atleta),
        "stats": dict(stats) if stats else None,
        "historico": [dict(row) for row in historico]
    })

@app.route("/api/scout-equipe/<equipe>", methods=["GET"])
def get_scout_equipe(equipe):
    """Retorna estatísticas de uma equipe"""
    inicio = request.args.get('inicio')
    fim = request.args.get('fim')
    
    conn = get_db_connection()
    
    date_filter = ""
    params_partidas = [equipe]
    params_jogadores = [equipe]
    
    if inicio and fim:
        date_filter = f" AND {data_partida_iso_sql()} BETWEEN ? AND ?"
        params_partidas.extend([normalize_date_param(inicio), normalize_date_param(fim)])
        params_jogadores.extend([normalize_date_param(inicio), normalize_date_param(fim)])
    
    stats_equipe = conn.execute(f"""
        SELECT 
            COUNT(DISTINCT p.id) as total_partidas,
            COALESCE(SUM(p.pontos), 0) as total_pontos,
            COALESCE(AVG(p.posicao), 0) as avg_posicao,
            COUNT(CASE WHEN p.posicao <= 3 THEN 1 END) as top3,
            COUNT(CASE WHEN p.posicao = 1 THEN 1 END) as wins
        FROM partidas p
        WHERE p.nome_equipe = ?{date_filter}
    """, params_partidas).fetchone()
    
    stats_jogadores = conn.execute(f"""
        SELECT 
            a.id,
            a.nome,
            a.caminho_foto,
            COUNT(DISTINCT d.id_partida) as partidas,
            COALESCE(SUM(d.abates), 0) as total_kills,
            COALESCE(AVG(d.abates), 0) as avg_kills,
            COALESCE(SUM(d.dano), 0) as total_dano,
            COALESCE(AVG(d.sobrevivencia), 0) as avg_sobrev
        FROM atletas a
        LEFT JOIN desempenho d ON a.id = d.id_atleta
        LEFT JOIN partidas p ON d.id_partida = p.id
        WHERE a.equipe = ?{date_filter}
        GROUP BY a.id
        ORDER BY total_kills DESC
    """, params_jogadores).fetchall()
    
    historico = conn.execute(f"""
        SELECT 
            p.data_partida,
            p.numero_partida,
            p.mapa,
            p.posicao,
            p.pontos
        FROM partidas p
        WHERE p.nome_equipe = ?{date_filter}
        ORDER BY p.id DESC
        LIMIT 10
    """, params_partidas).fetchall()
    
    conn.close()
    
    return jsonify({
        "equipe": equipe,
        "stats": dict(stats_equipe) if stats_equipe else None,
        "jogadores": [dict(j) for j in stats_jogadores],
        "historico": [dict(h) for h in historico]
    })

# ==================== API - PERÍODOS ====================

@app.route("/api/periodos", methods=["GET"])
def get_periodos():
    """Retorna períodos disponíveis"""
    conn = get_db_connection()
    
    periodos_db = conn.execute("""
        SELECT id, nome, data_inicio as inicio, data_fim as fim, tipo
        FROM periodos
        ORDER BY data_inicio DESC
    """).fetchall()
    
    conn.close()
    
    import calendar
    hoje = datetime.now()
    ano = hoje.year
    mes = hoje.month
    
    primeiro_dia = datetime(ano, mes, 1)
    ultimo_dia = datetime(ano, mes, calendar.monthrange(ano, mes)[1])
    
    semanas = []
    contador = 1
    
    inicio_semana = primeiro_dia
    dias_ate_domingo = 6 - inicio_semana.weekday()
    fim_semana = inicio_semana + timedelta(days=dias_ate_domingo)
    if fim_semana > ultimo_dia:
        fim_semana = ultimo_dia
    
    semanas.append({
        "label": f"Semana {contador} ({inicio_semana.day}-{fim_semana.day})",
        "inicio": inicio_semana.strftime("%Y-%m-%d"),
        "fim": fim_semana.strftime("%Y-%m-%d"),
        "tipo": "semana"
    })
    contador += 1
    
    inicio_semana = fim_semana + timedelta(days=1)
    while inicio_semana <= ultimo_dia:
        fim_semana = inicio_semana + timedelta(days=6)
        if fim_semana > ultimo_dia:
            fim_semana = ultimo_dia
        
        semanas.append({
            "label": f"Semana {contador} ({inicio_semana.day}-{fim_semana.day})",
            "inicio": inicio_semana.strftime("%Y-%m-%d"),
            "fim": fim_semana.strftime("%Y-%m-%d"),
            "tipo": "semana"
        })
        
        inicio_semana = fim_semana + timedelta(days=1)
        contador += 1
    
    meses = []
    semanas_personalizadas = []
    
    for p in periodos_db:
        periodo = {
            "id": p["id"],
            "label": p["nome"],
            "inicio": normalize_date_param(p["inicio"]),
            "fim": normalize_date_param(p["fim"]),
            "tipo": p["tipo"]
        }
        
        tipo_lower = (p["tipo"] or "").lower()
        if "mes" in tipo_lower or "mês" in tipo_lower:
            meses.append(periodo)
        else:
            semanas_personalizadas.append(periodo)
    
    return jsonify({"meses": meses, "semanas": semanas + semanas_personalizadas})

@app.route("/api/periodos", methods=["POST"])
def criar_periodo():
    """Cria um novo período"""
    data = request.json
    nome = data.get("nome")
    inicio = normalize_date_param(data.get("inicio"))
    fim = normalize_date_param(data.get("fim"))
    tipo = data.get("tipo", "personalizado")
    
    if not nome or not inicio or not fim:
        return jsonify({"error": "Nome, início e fim são obrigatórios"}), 400
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute(
        "INSERT INTO periodos (nome, tipo, data_inicio, data_fim) VALUES (?, ?, ?, ?)",
        (nome, tipo, inicio, fim)
    )
    
    conn.commit()
    conn.close()
    
    return jsonify({"message": "Período criado", "id": cursor.lastrowid}), 201

@app.route("/api/periodos/<int:id>", methods=["DELETE"])
def deletar_periodo(id):
    """Deleta um período"""
    conn = get_db_connection()
    conn.execute("DELETE FROM periodos WHERE id = ?", (id,))
    conn.commit()
    conn.close()
    
    return jsonify({"message": "Período deletado"})

# ==================== UPLOAD DE ARQUIVOS ====================

@app.route("/uploads/<filename>")
def uploaded_file(filename):
    """Serve arquivos enviados"""
    return send_from_directory(app.config["UPLOAD_FOLDER"], filename)

@app.route("/api/upload", methods=["POST"])
def upload_file():
    """Upload genérico de arquivo"""
    if "file" not in request.files:
        return jsonify({"error": "Nenhum arquivo"}), 400
    
    file = request.files["file"]
    
    if file.filename == "":
        return jsonify({"error": "Arquivo vazio"}), 400
    
    if file and allowed_file(file.filename):
        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config["UPLOAD_FOLDER"], filename)
        file.save(filepath)
        
        return jsonify({"caminho": f"/uploads/{filename}"}), 201
    
    return jsonify({"error": "Tipo não permitido"}), 400

# =========================================================
# INICIALIZAÇÃO
# =========================================================

if __name__ == "__main__":
    if not os.path.exists(DB_NAME):
        print("🔧 Criando banco de dados...")
        inicializar_banco()
    
    port = int(os.environ.get("PORT", 5000))
    
    print("\n" + "=" * 50)
    print("🚀 BOOTCAMP MANAGER - SERVIDOR ONLINE")
    print("=" * 50)
    print(f"\n📊 Rodando na porta {port}")
    
    app.run(host="0.0.0.0", port=port, debug=False)
