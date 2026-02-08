# 🎮 BootCamp Manager Pro - PUBG Mobile

Sistema completo de gerenciamento de bootcamp/torneio de PUBG Mobile com estatísticas, ranking e scout de jogadores.

## 🚀 Deploy no Render (GRATUITO)

### Passo 1: Preparar o Código

1. **Crie uma conta no GitHub** (se não tiver):
   - Acesse: https://github.com
   - Clique em "Sign up"

2. **Crie um novo repositório**:
   - Clique em "New repository"
   - Nome: `bootcamp-manager`
   - Deixe como **público**
   - NÃO marque "Add a README file"
   - Clique em "Create repository"

### Passo 2: Subir o Código para o GitHub

**No seu computador, abra o terminal/prompt de comando** e execute:

```bash
# Entre na pasta do projeto
cd caminho/para/bootcamp-online

# Inicialize o git
git init

# Adicione todos os arquivos
git add .

# Faça o primeiro commit
git commit -m "Primeiro commit - BootCamp Manager"

# Adicione o repositório remoto (substitua SEU-USUARIO pelo seu usuário do GitHub)
git remote add origin https://github.com/SEU-USUARIO/bootcamp-manager.git

# Envie o código
git branch -M main
git push -u origin main
```

**Se pedir usuário e senha:**
- Usuário: seu username do GitHub
- Senha: você precisa criar um **Personal Access Token**:
  1. GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)
  2. Generate new token → Marque "repo" → Generate token
  3. Copie o token e use como senha

### Passo 3: Deploy no Render

1. **Crie conta no Render**:
   - Acesse: https://render.com
   - Clique em "Get Started for Free"
   - Conecte com sua conta do GitHub

2. **Criar novo Web Service**:
   - No dashboard do Render, clique em "New +"
   - Selecione "Web Service"
   - Conecte seu repositório `bootcamp-manager`
   - Clique em "Connect"

3. **Configurações do Web Service**:
   - **Name**: bootcamp-manager (ou o nome que preferir)
   - **Region**: escolha o mais próximo (ex: Oregon-USA)
   - **Branch**: main
   - **Root Directory**: deixe em branco
   - **Runtime**: Python 3
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `gunicorn app:app`
   - **Instance Type**: Free

4. **Variáveis de Ambiente** (opcional):
   - Clique em "Advanced"
   - Add Environment Variable:
     - `PYTHON_VERSION`: `3.11.0`

5. **Criar o Web Service**:
   - Clique em "Create Web Service"
   - Aguarde o deploy (leva 2-5 minutos)
   - Quando aparecer "Live" em verde, está pronto! 🎉

### Passo 4: Acessar seu Site

Após o deploy, você terá uma URL tipo:
```
https://bootcamp-manager.onrender.com
```

**IMPORTANTE:** 
- O Render gratuito "hiberna" após 15 minutos sem uso
- O primeiro acesso após hibernar pode demorar 30-60 segundos
- Para manter sempre ativo, considere o plano pago ($7/mês)

## 🔄 Atualizar o Site

Quando quiser fazer mudanças:

```bash
# Faça suas alterações nos arquivos

# Adicione as mudanças
git add .

# Faça um commit
git commit -m "Descrição da mudança"

# Envie para o GitHub
git push

# O Render detecta automaticamente e faz o redeploy!
```

## 📊 Funcionalidades

- ✅ Gestão de atletas e equipes
- ✅ Registro de partidas com estatísticas
- ✅ Scout individual detalhado
- ✅ Scout de equipes
- ✅ Ranking geral
- ✅ Histórico completo
- ✅ Filtros por período
- ✅ Sistema de pontuação PUBG Mobile

## 🛠️ Tecnologias

- **Backend**: Python + Flask
- **Database**: SQLite
- **Frontend**: HTML, CSS, JavaScript
- **Charts**: Chart.js

## 📝 Suporte

Se tiver problemas no deploy:
1. Verifique os logs no Render (aba "Logs")
2. Certifique-se que todos os arquivos foram enviados ao GitHub
3. Confira se o `requirements.txt` está correto

## 🎯 Próximos Passos

Após o deploy:
1. Acesse seu site
2. Cadastre as equipes
3. Cadastre os atletas
4. Comece a registrar partidas!

Bom jogo! 🎮🏆
