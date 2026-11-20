// ==========================================
// LEXICARE - BACKEND (API) - POSTGRESQL
// ==========================================

const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');
const auth = require('./src/middlewares/auth');

// Carregar variáveis de ambiente
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(express.json());

// ==========================================
// BANCO DE DADOS (PostgreSQL)
// ==========================================
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

// Testar conexão e criar tabelas
async function initDatabase() {
    try {
        await pool.connect();
        console.log('✅ Conectado ao PostgreSQL');

        // Criar tabelas
        await pool.query(`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL,
                age INTEGER,
                grade TEXT,
                disorder_type TEXT,
                role TEXT DEFAULT 'student',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS tasks (
                id SERIAL PRIMARY KEY,
                title TEXT NOT NULL,
                description TEXT,
                date TEXT NOT NULL,
                time TEXT,
                color TEXT,
                user_id INTEGER NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS notes (
                id SERIAL PRIMARY KEY,
                title TEXT NOT NULL,
                content TEXT NOT NULL,
                user_id INTEGER NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS reading_results (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL,
                level INTEGER NOT NULL,
                score INTEGER NOT NULL,
                total_questions INTEGER NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS caligraphy_results (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL,
                letter TEXT NOT NULL,
                score INTEGER NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);

        console.log('✅ Tabelas criadas/verificadas');
    } catch (error) {
        console.error('❌ Erro ao conectar ao PostgreSQL:', error.message);
        console.error('Verifique se o PostgreSQL está rodando e se as credenciais estão corretas.');
        process.exit(1);
    }
}

initDatabase();

// ==========================================
// ROTA DE TESTE
// ==========================================
app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', message: 'LexiCare API está funcionando!' });
});

// ==========================================
// ROTA DE CADASTRO
// ==========================================
app.post('/api/auth/register', async (req, res) => {
    try {
        console.log('📥 Dados recebidos:', req.body);
        const { name, email, password, age, grade, disorder_type, role } = req.body;

        if (!name || !email || !password) {
            console.log('❌ Campos obrigatórios faltando');
            return res.status(400).json({ error: 'Nome, e-mail e senha são obrigatórios' });
        }

        // Verificar se e-mail já existe
        console.log('🔍 Verificando e-mail:', email);
        const checkUser = await pool.query('SELECT * FROM users WHERE email = $1', [email]);

        if (checkUser.rows.length > 0) {
            console.log('⚠️ E-mail já cadastrado:', email);
            return res.status(400).json({ error: 'E-mail já cadastrado' });
        }

        // Criptografar senha
        console.log('🔐 Gerando hash da senha...');
        const hashedPassword = await bcrypt.hash(password, 10);
        console.log('✅ Hash gerado');

        // Inserir usuário
        console.log('💾 Inserindo usuário...');
        const result = await pool.query(
            `INSERT INTO users (name, email, password, age, grade, disorder_type, role) 
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, name, email, role`,
            [name, email, hashedPassword, age || null, grade || null, disorder_type || null, role || 'student']
        );

        const user = result.rows[0];
        console.log('✅ Usuário inserido, ID:', user.id);

        // Gerar token JWT
        console.log('🔑 Gerando token JWT...');
        const token = jwt.sign(
            { id: user.id, email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );
        console.log('✅ Token gerado');

        res.status(201).json({ token, user });
    } catch (error) {
        console.error('❌ Erro geral (catch):', error.message);
        console.error('Stack:', error.stack);
        res.status(500).json({ error: 'Erro ao cadastrar usuário' });
    }
});

// ========================================== 
// ROTA DE LOGIN
// ==========================================

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'E-mail e senha são obrigatórios' });
        }

        const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'E-mail ou senha inválidos' });
        }

        const user = result.rows[0];

        const isValidPassword = await bcrypt.compare(password, user.password);
        if (!isValidPassword) {
            return res.status(401).json({ error: 'E-mail ou senha inválidos' });
        }

        const token = jwt.sign(
            { id: user.id, email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,     
                role: user.role
            }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Erro ao fazer login' });
    }
});

// ==========================================
// ROTAS DE TAREFAS (requer autenticação) 
// ==========================================

// --- LISTAR TAREFAS ---
app.get('/api/tasks', auth, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM tasks WHERE user_id = $1 ORDER BY date ASC',
            [req.userId]
        );
        res.json(result.rows);
    } catch (error) {
        console.error('Erro ao buscar tarefas:', error);
        res.status(500).json({ error: 'Erro ao buscar tarefas' });
    }
});

// --- CRIAR TAREFA ---
app.post('/api/tasks', auth, async (req, res) => {
    try {
        const { title, description, date, time, color } = req.body;
        if (!title || !date) {
            return res.status(400).json({ error: 'Título e data são obrigatórios' });
        }

        const result = await pool.query(
            `INSERT INTO tasks (title, description, date, time, color, user_id) 
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
            [title, description || '', date, time || '', color || '#4A90D9', req.userId]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('Erro ao criar tarefa:', error);
        res.status(500).json({ error: 'Erro ao criar tarefa' });
    }
});

// --- ATUALIZAR TAREFA ---
app.put('/api/tasks/:id', auth, async (req, res) => {
    try {
        const { title, description, date, time, color } = req.body;
        const taskId = req.params.id;

        const result = await pool.query(
            `UPDATE tasks SET title = $1, description = $2, date = $3, time = $4, color = $5 
             WHERE id = $6 AND user_id = $7 RETURNING *`,
            [title, description || '', date, time || '', color || '#4A90D9', taskId, req.userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Tarefa não encontrada' });
        }

        res.json({ message: 'Tarefa atualizada com sucesso' });
    } catch (error) {
        console.error('Erro ao atualizar tarefa:', error);
        res.status(500).json({ error: 'Erro ao atualizar tarefa' });
    }
});

// --- DELETAR TAREFA --- 
app.delete('/api/tasks/:id', auth, async (req, res) => {
    try {
        const taskId = req.params.id;

        const result = await pool.query(
            'DELETE FROM tasks WHERE id = $1 AND user_id = $2 RETURNING id',
            [taskId, req.userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Tarefa não encontrada' });
        }

        res.json({ message: 'Tarefa deletada com sucesso' });
    } catch (error) {
        console.error('Erro ao deletar tarefa:', error);
        res.status(500).json({ error: 'Erro ao deletar tarefa' });
    }
});

// ========================================== 
// ROTAS DE ANOTAÇÕES (requer autenticação) 
// ==========================================


// --- LISTAR ANOTAÇÕES ---
app.get('/api/notes', auth, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM notes WHERE user_id = $1 ORDER BY created_at DESC',
            [req.userId]
        );
        res.json(result.rows);
    } catch (error) {
        console.error('Erro ao buscar anotações:', error);
        res.status(500).json({ error: 'Erro ao buscar anotações' });
    }
});



// --- CRIAR ANOTAÇÃO ---
app.post('/api/notes', auth, async (req, res) => {
    try {
        const { title, content } = req.body;
        if (!title || !content) {
            return res.status(400).json({ error: 'Título e conteúdo são obrigatórios' });
        }

        const result = await pool.query(
            `INSERT INTO notes (title, content, user_id) VALUES ($1, $2, $3) RETURNING *`,
            [title, content, req.userId]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('Erro ao criar anotação:', error);
        res.status(500).json({ error: 'Erro ao criar anotação' });
    }
});

// --- ATUALIZAR ANOTAÇÃO ---
app.put('/api/notes/:id', auth, async (req, res) => {
    try {
        const { title, content } = req.body;
        const noteId = req.params.id;

        const result = await pool.query(
            `UPDATE notes SET title = $1, content = $2, updated_at = CURRENT_TIMESTAMP 
             WHERE id = $3 AND user_id = $4 RETURNING *`,
            [title, content, noteId, req.userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Anotação não encontrada' });
        }
        res.json({ message: 'Anotação atualizada com sucesso' });
    } catch (error) {
        console.error('Erro ao atualizar anotação:', error);
        res.status(500).json({ error: 'Erro ao atualizar anotação' });
    }
});

// --- DELETAR ANOTAÇÃO ---
app.delete('/api/notes/:id', auth, async (req, res) => {
    try {
        const noteId = req.params.id;

        const result = await pool.query(
            'DELETE FROM notes WHERE id = $1 AND user_id = $2 RETURNING id',
            [noteId, req.userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Anotação não encontrada' });
        }

        res.json({ message: 'Anotação deletada com sucesso' });
    } catch (error) {
        console.error('Erro ao deletar anotação:', error);
        res.status(500).json({ error: 'Erro ao deletar anotação' });
    }
});

// ==========================================
// ROTAS DE RESULTADOS DE LEITURA
// ==========================================

// --- SALVAR RESULTADO ---
app.post('/api/reading/results', auth, async (req, res) => {
    try {
        const { level, score, total_questions } = req.body;
        const userId = req.userId;

        if (!level || score === undefined || !total_questions) {
            return res.status(400).json({ error: 'Dados incompletos' });
        }

        const result = await pool.query(
            `INSERT INTO reading_results (user_id, level, score, total_questions) 
             VALUES ($1, $2, $3, $4) RETURNING *`,
            [userId, level, score, total_questions]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('Erro ao salvar resultado de leitura:', error);
        res.status(500).json({ error: 'Erro ao salvar resultado' });
    }
});

// --- LISTAR RESULTADOS ---
app.get('/api/reading/results', auth, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM reading_results WHERE user_id = $1 ORDER BY created_at DESC',
            [req.userId]
        );
        res.json(result.rows);
    } catch (error) {
        console.error('Erro ao buscar resultados de leitura:', error);
        res.status(500).json({ error: 'Erro ao buscar resultados' });
    }
});

// ==========================================
// ROTAS DE RESULTADOS DE CALIGRAFIA
// ==========================================

// --- SALVAR RESULTADO --
app.post('/api/caligraphy/results', auth, async (req, res) => {
    try {
        const { letter, score } = req.body;
        const userId = req.userId;

        if (!letter || score === undefined) {
            return res.status(400).json({ error: 'Dados incompletos: letter e score são obrigatórios' });
        }

        const result = await pool.query(
            `INSERT INTO caligraphy_results (user_id, letter, score) 
             VALUES ($1, $2, $3) RETURNING *`,
            [userId, letter, score]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('❌ Erro ao salvar resultado de caligrafia:', error);
        res.status(500).json({ error: 'Erro ao salvar resultado' });
    }
});

// --- LISTAR RESULTADOS ---
app.get('/api/caligraphy/results', auth, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM caligraphy_results WHERE user_id = $1 ORDER BY created_at DESC',
            [req.userId]
        );
        res.json(result.rows);
    } catch (error) {
        console.error('❌ Erro ao buscar resultados de caligrafia:', error);
        res.status(500).json({ error: 'Erro ao buscar resultados' });
    }
});

// ==========================================
// INICIAR SERVIDOR
// ==========================================
app.listen(PORT, () => {
    console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
});