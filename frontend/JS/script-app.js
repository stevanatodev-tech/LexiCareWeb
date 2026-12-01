// ==========================================================================
// LEXICARE - WEB (web-test)
// Um único arquivo para todas as páginas. Cada módulo só roda se a página
// tiver os elementos dele. Mesmos bancos de exercícios e mesma regra de
// pontuação da caligrafia do app Android (Kotlin).
// ==========================================================================
(function () {
    'use strict';

    // Endereço da API. Se o site for servido pelo próprio backend (porta 3000),
    // usa o mesmo endereço; senão usa o backend local. Para mudar, defina
    // window.LEXICARE_API_URL antes de carregar este script.
  const API_BASE = window.LEXICARE_API_URL || (location.port === '3000' ? '' : 'https://lexicare-api.onrender.com');

    // ======================================================================
    // 0. UTILITÁRIOS
    // ======================================================================
    function esc(value) {
        return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    function toast(message, type) {
        let host = document.getElementById('toastHost');
        if (!host) { host = document.createElement('div'); host.id = 'toastHost'; document.body.appendChild(host); }
        const el = document.createElement('div');
        el.className = 'toast' + (type ? ' ' + type : '');
        el.textContent = message;
        host.appendChild(el);
        setTimeout(() => el.remove(), type === 'error' ? 5200 : 3000);
    }

    function pad2(n) { return String(n).padStart(2, '0'); }
    function toDateStr(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
    function parseDateStr(s) { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); }
    function shuffle(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
    }

    // ======================================================================
    // 1. SESSÃO + API
    // ======================================================================
    const SESSION_KEYS = ['token', 'userName', 'userId', 'isLoggedIn'];
    const Session = {
        get(key) { return sessionStorage.getItem(key) ?? localStorage.getItem('lc_' + key); },
        save(data, remember) {
            this.clear();
            Object.entries(data).forEach(([k, v]) => {
                if (remember) localStorage.setItem('lc_' + k, v); else sessionStorage.setItem(k, v);
            });
        },
        clear() { SESSION_KEYS.forEach(k => { sessionStorage.removeItem(k); localStorage.removeItem('lc_' + k); }); }
    };

    function firstName() {
        const full = (Session.get('userName') || '').trim();
        if (!full) return 'Aluno';
        const first = full.split(/\s+/)[0];
        return first.charAt(0).toUpperCase() + first.slice(1);
    }

    let redirectingToLogin = false;
    function goToLogin(message) {
        if (redirectingToLogin) return;
        redirectingToLogin = true;
        Session.clear();
        if (message) toast(message, 'error');
        setTimeout(() => { window.location.href = 'login.html'; }, message ? 1400 : 0);
    }

    async function api(path, options) {
        const opts = options || {};
        const token = Session.get('token');
        let response;
        try {
            response = await fetch(API_BASE + path, {
                method: opts.method || 'GET',
                headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}),
                body: opts.body ? JSON.stringify(opts.body) : undefined
            });
        } catch (e) {
            const err = new Error('Não foi possível conectar ao servidor. Verifique se o backend está rodando (npm start na pasta backend).');
            err.offline = true;
            throw err;
        }
        let data = null;
        try { data = await response.json(); } catch (e) { /* resposta sem corpo */ }
        if (!response.ok) {
            const isAuthRoute = path.startsWith('/api/auth/');
            if (response.status === 401 && !isAuthRoute) {
                goToLogin('Sua sessão expirou. Faça login novamente.');
                const err = new Error('Sessão expirada'); err.handled = true; throw err;
            }
            const err = new Error((data && data.error) || ('Erro ' + response.status));
            err.status = response.status;
            throw err;
        }
        return data;
    }

    function reportError(error, fallback) {
        if (error && error.handled) return;
        toast((error && error.message) || fallback || 'Algo deu errado.', 'error');
    }

    // ======================================================================
    // 2. GLOBAL: TEMA, SAIR, SENHA, SESSÃO, NOME
    // ======================================================================
    document.addEventListener('DOMContentLoaded', function () {
        // --- Tema (claro = cores do app; escuro opcional) ---
        const html = document.documentElement;
        const sun = document.getElementById('icon-sun');
        const moon = document.getElementById('icon-moon');
        function applyTheme(theme) {
            html.setAttribute('data-theme', theme);
            sun?.classList.toggle('hidden', theme !== 'light');
            moon?.classList.toggle('hidden', theme === 'light');
        }
        applyTheme(localStorage.getItem('theme') === 'dark' ? 'dark' : 'light');
        document.getElementById('theme-toggle')?.addEventListener('click', () => {
            const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            localStorage.setItem('theme', next);
            applyTheme(next);
        });

        // --- Sair ---
        document.getElementById('logoutBtn')?.addEventListener('click', () => goToLogin());

        // --- Olhinho da senha ---
        const eyeOpen = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
        const eyeOff = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';
        document.querySelectorAll('.toggle-password').forEach(btn => {
            btn.addEventListener('click', function () {
                const input = this.parentElement.querySelector('input');
                const show = input.type === 'password';
                input.type = show ? 'text' : 'password';
                this.innerHTML = show ? eyeOff : eyeOpen;
            });
        });

        // --- Login social: ainda não existe no backend ---
        document.querySelectorAll('.btn-social').forEach(btn => {
            btn.addEventListener('click', () => toast('Login social ainda não está disponível. Entre com e-mail e senha.'));
        });

        // --- Páginas internas: exige login e mostra o PRIMEIRO nome ---
        if (document.body.classList.contains('app-page')) {
            const token = Session.get('token');
            if (!token || token === 'mock-token') { goToLogin(); return; }
            const first = firstName();
            document.querySelectorAll('#welcomeText').forEach(el => { el.textContent = 'Olá, ' + first; });
            document.querySelectorAll('#userNameDisplay').forEach(el => { el.textContent = first; });
        }
    });

    window.goToPage = function (page) { window.location.href = page; };

    // ======================================================================
    // 3. LOGIN E CADASTRO (mesma API: /api/auth/login e /api/auth/register)
    // ======================================================================
    document.addEventListener('DOMContentLoaded', function () {
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            // Já está logado? Vai direto para o dashboard.
            if (Session.get('token') && Session.get('token') !== 'mock-token') { window.location.replace('dashboard.html'); return; }
            loginForm.addEventListener('submit', async function (event) {
                event.preventDefault();
                const email = document.getElementById('email').value.trim();
                const password = document.getElementById('password').value;
                const remember = document.getElementById('remember')?.checked;
                if (!email || !password) { toast('Preencha todos os campos.', 'error'); return; }
                const btn = loginForm.querySelector('button[type=submit]');
                btn.disabled = true;
                try {
                    const data = await api('/api/auth/login', { method: 'POST', body: { email, password } });
                    Session.save({ isLoggedIn: 'true', token: data.token, userName: data.user.name, userId: data.user.id }, remember);
                    window.location.href = 'dashboard.html';
                } catch (error) { reportError(error, 'Erro ao entrar.'); btn.disabled = false; }
            });
        }

        const registerForm = document.getElementById('registerForm');
        if (registerForm) {
            registerForm.addEventListener('submit', async function (event) {
                event.preventDefault();
                const name = document.getElementById('name').value.trim();
                const age = document.getElementById('age').value;
                const email = document.getElementById('email').value.trim();
                const password = document.getElementById('password').value;
                const confirmPassword = document.getElementById('confirmPassword').value;
                const disorder = document.getElementById('disorder').value;
                const errorSpan = document.getElementById('passwordError');

                if (password !== confirmPassword) {
                    errorSpan?.classList.add('visible');
                    document.getElementById('confirmPassword').focus();
                    return;
                }
                errorSpan?.classList.remove('visible');
                if (!name || !age || !email || !password || !disorder) { toast('Preencha todos os campos.', 'error'); return; }

                const btn = registerForm.querySelector('button[type=submit]');
                btn.disabled = true;
                try {
                    await api('/api/auth/register', {
                        method: 'POST',
                        body: { name, email, password, age: parseInt(age, 10), disorder_type: disorder, grade: 'Não informado' }
                    });
                    toast('Cadastro realizado! Agora faça login.', 'success');
                    setTimeout(() => { window.location.href = 'login.html'; }, 1200);
                } catch (error) { reportError(error, 'Erro ao cadastrar.'); btn.disabled = false; }
            });
        }
    });

    // ======================================================================
    // 4. DASHBOARD
    // ======================================================================
    document.addEventListener('DOMContentLoaded', async function () {
        if (document.body.dataset.page !== 'dashboard' || !Session.get('token')) return;
        const list = document.getElementById('taskList');
        const counter = document.getElementById('todayCount');
        const todayStr = toDateStr(new Date());

        try {
            const tasks = await api('/api/tasks');
            const today = tasks.filter(t => String(t.date).slice(0, 10) === todayStr)
                .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
            if (counter) counter.textContent = 'Tarefas de hoje: ' + today.length;
            if (list) {
                list.innerHTML = today.length
                    ? today.map(t => `
                        <li class="task-item">
                            <div class="task-main"><span class="task-dot" style="background:${esc(t.color || '#2B6CB0')}"></span>
                                <div class="task-text"><div class="task-title">${esc(t.title)}</div>${t.description ? `<div class="task-desc">${esc(t.description)}</div>` : ''}</div></div>
                            <span class="task-time">${esc(t.time || '')}</span>
                        </li>`).join('')
                    : '<li class="empty-state"><span class="big">🎉</span>Nenhuma tarefa para hoje.</li>';
            }
        } catch (error) {
            if (list) list.innerHTML = `<li class="empty-state">${esc(error.message)}</li>`;
            reportError(error);
        }

        // Resumo do progresso (mesmos dados que o app guarda: leitura e caligrafia)
        try {
            const [reading, calig] = await Promise.all([api('/api/reading/results'), api('/api/caligraphy/results')]);
            const best = reading.reduce((m, r) => Math.max(m, Math.round((r.score / r.total_questions) * 100)), 0);
            const bestCal = calig.reduce((m, r) => Math.max(m, r.score), 0);
            const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
            set('statReadingCount', reading.length);
            set('statReadingBest', reading.length ? best + '%' : '--');
            set('statCaligCount', calig.length);
            set('statCaligBest', calig.length ? bestCal : '--');
        } catch (error) { /* o resumo é opcional */ }
    });

    // ======================================================================
    // 5. CALENDÁRIO
    // ======================================================================
    (function () {
        const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
        let viewDate = new Date();
        let selectedDate = new Date();
        let tasks = [];
        let editingId = null;

        const $ = id => document.getElementById(id);
        const tasksOn = dateStr => tasks.filter(t => String(t.date).slice(0, 10) === dateStr)
            .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));

        function renderGrid() {
            const grid = $('calendarGrid');
            const year = viewDate.getFullYear(), month = viewDate.getMonth();
            const firstDow = new Date(year, month, 1).getDay();
            const start = new Date(year, month, 1 - firstDow);
            const todayStr = toDateStr(new Date()), selStr = toDateStr(selectedDate);
            $('monthYear').textContent = `${MONTHS[month]} ${year}`;
            let html = '';
            for (let i = 0; i < 42; i++) {
                const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
                const ds = toDateStr(d);
                const other = d.getMonth() !== month;
                const dayTasks = tasksOn(ds);
                const dots = dayTasks.slice(0, 3).map(t => `<i style="background:${esc(t.color || '#2B6CB0')}"></i>`).join('');
                html += `<div class="day-cell${other ? ' other-month' : ''}${ds === todayStr ? ' today' : ''}${ds === selStr ? ' selected' : ''}" data-date="${ds}">
                            <span>${d.getDate()}</span><span class="dots">${dots}</span></div>`;
            }
            grid.innerHTML = html;
        }

        function renderTasks() {
            const list = $('taskList');
            const ds = toDateStr(selectedDate);
            $('selectedDateTitle').textContent = '📌 ' + selectedDate.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
            const dayTasks = tasksOn(ds);
            if (!dayTasks.length) { list.innerHTML = '<li class="empty-state">Nenhuma tarefa para este dia.</li>'; return; }
            list.innerHTML = dayTasks.map(t => `
                <li class="task-item clickable" data-id="${t.id}" title="Clique para editar">
                    <div class="task-main"><span class="task-dot" style="background:${esc(t.color || '#2B6CB0')}"></span>
                        <div class="task-text"><div class="task-title">${esc(t.title)}</div>${t.description ? `<div class="task-desc">${esc(t.description)}</div>` : ''}</div></div>
                    <div style="display:flex;align-items:center;gap:6px;"><span class="task-time">${esc(t.time || '')}</span>
                        <button class="btn-danger-ghost" data-del="${t.id}" aria-label="Excluir tarefa">🗑️</button></div>
                </li>`).join('');
        }

        function render() { renderGrid(); renderTasks(); }

        function resetForm() {
            editingId = null;
            $('taskForm').reset();
            $('taskDate').value = toDateStr(selectedDate);
            $('taskTime').value = '12:00';
            $('taskSubmit').textContent = 'Salvar';
            $('taskCancel').classList.add('hidden');
            $('taskFormTitle').textContent = '➕ Nova tarefa';
        }

        function startEdit(task) {
            editingId = task.id;
            $('taskTitle').value = task.title || '';
            $('taskDesc').value = task.description || '';
            $('taskDate').value = String(task.date).slice(0, 10);
            $('taskTime').value = task.time || '12:00';
            const radio = document.querySelector(`input[name=taskColor][value="${task.color}"]`);
            if (radio) radio.checked = true; else document.querySelector('input[name=taskColor]').checked = true;
            $('taskSubmit').textContent = 'Atualizar';
            $('taskCancel').classList.remove('hidden');
            $('taskFormTitle').textContent = '✏️ Editar tarefa';
            $('taskTitle').focus();
        }

        async function load() {
            try { tasks = await api('/api/tasks'); }
            catch (error) { tasks = []; reportError(error); }
            render();
        }

        async function onSubmit(event) {
            event.preventDefault();
            const payload = {
                title: $('taskTitle').value.trim(),
                description: $('taskDesc').value.trim(),
                date: $('taskDate').value,
                time: $('taskTime').value || '12:00',
                color: document.querySelector('input[name=taskColor]:checked')?.value || '#2B6CB0'
            };
            if (!payload.title || !payload.date) { toast('Preencha pelo menos o título e a data.', 'error'); return; }
            const btn = $('taskSubmit'); btn.disabled = true;
            try {
                if (editingId) {
                    await api('/api/tasks/' + editingId, { method: 'PUT', body: payload });
                    tasks = tasks.map(t => t.id === editingId ? Object.assign({}, t, payload) : t);
                    toast('Tarefa atualizada!', 'success');
                } else {
                    const created = await api('/api/tasks', { method: 'POST', body: payload });
                    tasks.push(created);
                    toast('Tarefa adicionada!', 'success');
                }
                selectedDate = parseDateStr(payload.date);
                viewDate = new Date(selectedDate);
                resetForm();
                render();
            } catch (error) { reportError(error, 'Não foi possível salvar a tarefa.'); }
            btn.disabled = false;
        }

        document.addEventListener('DOMContentLoaded', function () {
            if (!$('calendarGrid') || !Session.get('token')) return;
            $('prevMonth').addEventListener('click', () => { viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1); renderGrid(); });
            $('nextMonth').addEventListener('click', () => { viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1); renderGrid(); });
            $('todayBtn')?.addEventListener('click', () => { viewDate = new Date(); selectedDate = new Date(); if (!editingId) $('taskDate').value = toDateStr(selectedDate); render(); });
            $('calendarGrid').addEventListener('click', e => {
                const cell = e.target.closest('.day-cell');
                if (!cell) return;
                selectedDate = parseDateStr(cell.dataset.date);
                viewDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
                if (!editingId) $('taskDate').value = cell.dataset.date;
                render();
            });
            $('taskList').addEventListener('click', async e => {
                const del = e.target.closest('[data-del]');
                if (del) {
                    e.stopPropagation();
                    if (!confirm('Tem certeza que deseja excluir esta tarefa?')) return;
                    const id = parseInt(del.dataset.del, 10);
                    try {
                        await api('/api/tasks/' + id, { method: 'DELETE' });
                        tasks = tasks.filter(t => t.id !== id);
                        if (editingId === id) resetForm();
                        render();
                        toast('Tarefa excluída.');
                    } catch (error) { reportError(error, 'Não foi possível excluir.'); }
                    return;
                }
                const item = e.target.closest('.task-item[data-id]');
                if (item) { const task = tasks.find(t => t.id === parseInt(item.dataset.id, 10)); if (task) startEdit(task); }
            });
            $('taskForm').addEventListener('submit', onSubmit);
            $('taskCancel').addEventListener('click', resetForm);
            resetForm();
            load();
        });
    })();

    // ======================================================================
    // 6. LEITURA (mesmos bancos e regras do app: 10 exercícios por rodada,
    //    sem repetir, 4 opções diferentes do mesmo nível)
    // ======================================================================
    (function () {
        const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
        const SILABAS = [
            'BA', 'BE', 'BI', 'BO', 'BU', 'BÃO', 'CA', 'CE', 'CI', 'CO', 'CÃO', 'DA', 'DE', 'DI', 'DO', 'DU', 'DÃO',
            'FA', 'FE', 'FI', 'FO', 'FU', 'FÃO', 'GA', 'GE', 'GI', 'GO', 'GU', 'GÃO', 'HA', 'HE', 'HI', 'HO', 'HU',
            'JA', 'JE', 'JI', 'JO', 'JU', 'JÃO', 'LA', 'LE', 'LI', 'LO', 'LU', 'LÃO', 'MA', 'ME', 'MI', 'MO', 'MU', 'MÃO',
            'NA', 'NE', 'NI', 'NO', 'NU', 'NÃO', 'PA', 'PE', 'PI', 'PO', 'PU', 'PÃO', 'RA', 'RE', 'RI', 'RO', 'RU', 'RÃO',
            'SA', 'SE', 'SI', 'SO', 'SU', 'SÃO', 'TA', 'TE', 'TI', 'TO', 'TU', 'TÃO', 'VA', 'VE', 'VI', 'VO', 'VU', 'VÃO',
            'XA', 'XE', 'XI', 'XO', 'XU', 'XÃO', 'ZA', 'ZE', 'ZI', 'ZO', 'ZU', 'ZÃO',
            'BRA', 'BRE', 'BRI', 'BRO', 'BRU', 'CRA', 'CRE', 'CRI', 'CRO', 'CRU', 'DRA', 'DRE', 'DRI', 'DRO', 'DRU',
            'FRA', 'FRE', 'FRI', 'FRO', 'FRU', 'GRA', 'GRE', 'GRI', 'GRO', 'GRU', 'PRA', 'PRE', 'PRI', 'PRO', 'PRU',
            'TRA', 'TRE', 'TRI', 'TRO', 'TRU', 'VRA', 'VRE', 'VRI', 'VRO',
            'BLA', 'BLE', 'BLI', 'BLO', 'BLU', 'CLA', 'CLE', 'CLI', 'CLO', 'CLU', 'FLA', 'FLE', 'FLI', 'FLO', 'FLU',
            'GLA', 'GLE', 'GLI', 'GLO', 'GLU', 'PLA', 'PLE', 'PLI', 'PLO', 'PLU',
            'CHA', 'CHE', 'CHI', 'CHO', 'CHU', 'LHA', 'LHE', 'LHI', 'LHO', 'LHU', 'NHA', 'NHE', 'NHI', 'NHO', 'NHU',
            'GUA', 'GUE', 'GUI', 'QUA', 'QUE', 'QUI',
            'AI', 'AU', 'EI', 'EU', 'OI', 'OU', 'IU', 'UI', 'ÃE', 'ÕE'
        ];
        const PALAVRAS = [
            'CASA', 'MESA', 'BOLA', 'GATO', 'PATO', 'SOL', 'LUA', 'MAR', 'FLOR', 'NUVEM',
            'AMIGO', 'FELIZ', 'BONITO', 'GRANDE', 'PEQUENO', 'FAMÍLIA', 'ESCOLA', 'JANELA', 'CADERNO', 'LIVRO',
            'GIRAFA', 'JACARÉ', 'ELEFANTE', 'OCEANO', 'PIPOCA', 'ABACAXI', 'MELANCIA', 'TELEFONE', 'GUITARRA', 'TRABALHO',
            'ESTRADA', 'CRIANÇA', 'BRASIL', 'FLORESTA', 'MONTANHA', 'PALAVRA', 'TEXTO', 'PROBLEMA', 'DIFÍCIL', 'INCRÍVEL',
            'PRÓXIMO', 'FRACASSO', 'EXTRA', 'ÁRVORE', 'CAVALO', 'JARDIM', 'BANANA', 'LARANJA', 'PEIXE', 'COELHO',
            'CARRO', 'LIMÃO', 'FOGUETE', 'ESTRELA', 'PRAIA', 'CAMINHO', 'BRINCAR', 'LEITURA', 'SORRISO', 'AMIZADE',
            'CORAÇÃO', 'LÁPIS', 'ESCREVER', 'AVENTURA', 'VERMELHO'
        ].filter(p => p.length <= 8);
        const FRASES = [
            'O GATO DORME NO SOFÁ', 'A CRIANÇA BRINCA NO PARQUE', 'O SOL NASCE TODOS OS DIAS', 'MEU AMIGO ESTUDA MUITO',
            'A FAMÍLIA JANTA JUNTA', 'O PROFESSOR EXPLICA A LIÇÃO', 'O CACHORRO CORRE NO QUINTAL', 'A CHUVA CAI FORTE LÁ FORA',
            'O LIVRO ESTÁ SOBRE A MESA', 'NÓS VAMOS À ESCOLA DE MANHÃ', 'ELA CANTA UMA LINDA CANÇÃO', 'O BRASIL É UM PAÍS GRANDE',
            'A FELICIDADE ESTÁ NAS PEQUENAS COISAS', 'O RELÂMPAGO ILUMINOU O CÉU', 'PRECISAMOS RESOLVER ESSE PROBLEMA'
        ];
        // .distinct() remove repetições dos bancos (nada aparece duas vezes como opção)
        const BANCOS = { 1: [...new Set(LETRAS)], 2: [...new Set(SILABAS)], 3: [...new Set(PALAVRAS)], 4: [...new Set(FRASES)] };
        const NOMES = { 1: 'Letras', 2: 'Sílabas', 3: 'Palavras', 4: 'Frases' };
        const MAX = 10;

        let level = 1, sequence = [], index = 0, score = 0, answered = false, finished = false, timer = null;
        const $ = id => document.getElementById(id);

        function applyAccessibility() {
            const fs = $('fontSizeSlider'), sp = $('spacingSlider');
            const display = document.querySelector('.exercise-display');
            if (fs) { $('fontSizeLabel').textContent = fs.value + '%'; }
            if (sp) { $('spacingLabel').textContent = sp.value; }
            if (display) {
                display.style.setProperty('--ex-scale', (fs ? fs.value : 100) / 100);
                display.style.setProperty('--ex-space', sp ? sp.value : 1.2);
            }
        }

        function updateHeader() {
            $('progressText').textContent = `Progresso: ${Math.min(index + (answered ? 1 : 0), MAX)} / ${MAX}`;
            $('scoreText').textContent = `✅ ${score} acertos`;
            $('progressFill').style.width = (Math.min(index + (answered ? 1 : 0), MAX) / MAX * 100) + '%';
        }

        function buildOptions(correct) {
            const bank = BANCOS[level];
            const options = new Set([correct]);
            const pool = shuffle(bank.filter(x => x !== correct));
            for (const candidate of pool) { if (options.size >= 4) break; options.add(candidate); }
            return shuffle([...options]);
        }

        function renderQuestion() {
            clearTimeout(timer);
            if (index >= MAX) { renderResult(); return; }
            answered = false;
            const correct = sequence[index];
            const options = buildOptions(correct);
            const long = level === 4;
            $('exerciseArea').innerHTML = `
                <div class="exercise-stage"><div class="exercise-display lvl${level}">${esc(correct)}</div></div>
                <div class="feedback" id="feedbackArea" aria-live="polite"></div>
                <div class="options-container${long ? ' long' : ''}" id="optionsContainer">
                    ${options.map(o => `<button type="button" class="option-btn" data-value="${esc(o)}">${esc(o)}</button>`).join('')}
                </div>`;
            applyAccessibility();
            updateHeader();
        }

        function onAnswer(button) {
            if (answered || finished) return;
            answered = true;
            const correct = sequence[index];
            const chosen = button.dataset.value;
            const ok = chosen === correct;
            document.querySelectorAll('.option-btn').forEach(b => {
                b.disabled = true;
                if (b.dataset.value === correct) b.classList.add('correct');
            });
            const fb = $('feedbackArea');
            if (ok) { score++; fb.textContent = '✅ Correto!'; fb.style.color = 'var(--success)'; }
            else { button.classList.add('wrong'); fb.textContent = '❌ Tente novamente! A resposta era: ' + correct; fb.style.color = 'var(--error)'; }
            updateHeader();
            timer = setTimeout(() => { index++; renderQuestion(); }, ok ? 1000 : 1700);
        }

        async function renderResult() {
            finished = true;
            $('progressText').textContent = `Progresso: ${MAX} / ${MAX}`;
            $('progressFill').style.width = '100%';
            const pct = Math.round(score / MAX * 100);
            const msg = pct >= 80 ? 'Excelente trabalho!' : pct >= 50 ? 'Muito bem! Continue praticando.' : 'Bom começo! Tente de novo para melhorar.';
            $('exerciseArea').innerHTML = `
                <div class="result-screen">
                    <div style="font-size:2.4rem">🎉</div>
                    <h2>Parabéns!</h2>
                    <div class="result-big">${score} / ${MAX}</div>
                    <p class="muted">${esc(msg)}</p>
                    <div class="result-actions">
                        <button type="button" class="btn-primary" id="redoBtn">Refazer exercício</button>
                        <button type="button" class="btn-secondary" id="dashBtn">Voltar ao início</button>
                    </div>
                </div>`;
            $('redoBtn').addEventListener('click', () => loadLevel(level));
            $('dashBtn').addEventListener('click', () => { window.location.href = 'dashboard.html'; });
            try { await api('/api/reading/results', { method: 'POST', body: { level, score, total_questions: MAX } }); }
            catch (error) { if (!error.handled) console.warn('Resultado de leitura não salvo:', error.message); }
        }

        function loadLevel(n) {
            clearTimeout(timer);
            level = n; index = 0; score = 0; answered = false; finished = false;
            sequence = shuffle(BANCOS[level]).slice(0, MAX); // 10 exercícios DIFERENTES
            document.querySelectorAll('.level-btn').forEach(b => b.classList.toggle('active', parseInt(b.dataset.level, 10) === level));
            renderQuestion();
        }

        document.addEventListener('DOMContentLoaded', function () {
            if (!document.querySelector('.reading-card') || !Session.get('token')) return;
            document.querySelectorAll('.level-btn').forEach(btn => btn.addEventListener('click', () => loadLevel(parseInt(btn.dataset.level, 10))));
            $('exerciseArea').addEventListener('click', e => { const b = e.target.closest('.option-btn'); if (b) onAnswer(b); });
            ['fontSizeSlider', 'spacingSlider'].forEach(id => $(id)?.addEventListener('input', applyAccessibility));
            loadLevel(1);
        });
    })();

    // ======================================================================
    // 7. CALIGRAFIA — modelo das letras e pontuação portados do app (Kotlin):
    //    precisão + cobertura (F1), proximidade e penalidade de rabisco.
    // ======================================================================
    (function () {
        const TRACO_USUARIO = '#1976D2';
        const TRACO_MODELO = '#E0E0E0';

        // Contornos (listas de pontos) de cada letra, na mesma geometria do CanvasCaligrafia.kt
        function buildModel(letter, w, h) {
            const cx = w / 2, cy = h / 2, t = Math.min(w * 0.25, h * 0.32);
            const out = [];
            const line = (...pts) => out.push(pts);
            const arc = (l, top, r, b, start, sweep) => {
                const ccx = (l + r) / 2, ccy = (top + b) / 2, rx = (r - l) / 2, ry = (b - top) / 2;
                const n = Math.max(8, Math.ceil(Math.abs(sweep) / 4));
                const pts = [];
                for (let i = 0; i <= n; i++) {
                    const a = (start + sweep * i / n) * Math.PI / 180;
                    pts.push([ccx + rx * Math.cos(a), ccy + ry * Math.sin(a)]);
                }
                out.push(pts);
            };
            const circle = r => arc(cx - r, cy - r, cx + r, cy + r, 0, 360);
            const X = k => cx + k * t, Y = k => cy + k * t;
            const vLeft = () => line([X(-1), Y(-1.2)], [X(-1), Y(1.2)]);

            switch (letter) {
                case 'A': line([X(-1), Y(1.2)], [X(0), Y(-1.2)], [X(1), Y(1.2)]); line([X(-0.6), Y(0.3)], [X(0.6), Y(0.3)]); break;
                case 'B': vLeft(); arc(X(-1), Y(-0.9), X(0.6), Y(0.1), -90, 180); arc(X(-1), Y(-0.1), X(0.8), Y(1.2), -90, 180); break;
                case 'C': arc(X(-1), Y(-1.2), X(1), Y(1.2), 30, 300); break;
                case 'D': vLeft(); arc(X(-1), Y(-1.2), X(0.8), Y(1.2), -90, 180); break;
                case 'E': vLeft(); line([X(-1), Y(-1.2)], [X(1), Y(-1.2)]); line([X(-1), Y(0)], [X(0.6), Y(0)]); line([X(-1), Y(1.2)], [X(1), Y(1.2)]); break;
                case 'F': vLeft(); line([X(-1), Y(-1.2)], [X(1), Y(-1.2)]); line([X(-1), Y(0)], [X(0.6), Y(0)]); break;
                case 'G': arc(X(-1), Y(-1.2), X(1), Y(1.2), 30, 300); line([X(0), Y(0.3)], [X(0.6), Y(0.3)]); break;
                case 'H': vLeft(); line([X(1), Y(-1.2)], [X(1), Y(1.2)]); line([X(-1), Y(0)], [X(1), Y(0)]); break;
                case 'I': line([X(-0.8), Y(-1.2)], [X(0.8), Y(-1.2)]); line([X(0), Y(-1.2)], [X(0), Y(1.2)]); line([X(-0.8), Y(1.2)], [X(0.8), Y(1.2)]); break;
                case 'J': line([X(0.8), Y(-1.2)], [X(0.8), Y(0.6)]); arc(X(-0.5), Y(0.4), X(0.8), Y(1.2), 0, 180); break;
                case 'K': vLeft(); line([X(-1), Y(-0.4)], [X(1), Y(-1.2)]); line([X(-1), Y(0.4)], [X(1), Y(1.2)]); break;
                case 'L': line([X(-1), Y(-1.2)], [X(-1), Y(1.2)], [X(1), Y(1.2)]); break;
                case 'M': line([X(-1), Y(1.2)], [X(-1), Y(-1.2)], [X(0), Y(0.4)], [X(1), Y(-1.2)], [X(1), Y(1.2)]); break;
                case 'N': line([X(-1), Y(1.2)], [X(-1), Y(-1.2)], [X(1), Y(1.2)], [X(1), Y(-1.2)]); break;
                case 'O': circle(t * 0.9); break;
                case 'P': vLeft(); arc(X(-1), Y(-1.2), X(0.8), Y(0.2), -90, 180); break;
                case 'Q': circle(t * 0.9); line([X(0.4), Y(0.4)], [X(0.9), Y(0.9)]); break;
                case 'R': vLeft(); arc(X(-1), Y(-1.2), X(0.8), Y(0.2), -90, 180); line([X(-1), Y(0.4)], [X(1), Y(1.2)]); break;
                case 'S': {
                    const px = v => cx + v * t, py = v => cy + v * t * 0.9;
                    const cubics = [
                        [[0.80, -0.75], [0.50, -1.25], [-0.85, -1.35], [-0.85, -0.60]],
                        [[-0.85, -0.60], [-0.85, -0.15], [-0.45, -0.12], [0.00, 0.00]],
                        [[0.00, 0.00], [0.45, 0.12], [0.85, 0.15], [0.85, 0.60]],
                        [[0.85, 0.60], [0.85, 1.35], [-0.50, 1.25], [-0.80, 0.75]]
                    ];
                    const pts = [];
                    cubics.forEach(([p0, p1, p2, p3]) => {
                        for (let i = 0; i <= 24; i++) {
                            const s = i / 24, u = 1 - s;
                            const bx = u * u * u * p0[0] + 3 * u * u * s * p1[0] + 3 * u * s * s * p2[0] + s * s * s * p3[0];
                            const by = u * u * u * p0[1] + 3 * u * u * s * p1[1] + 3 * u * s * s * p2[1] + s * s * s * p3[1];
                            pts.push([px(bx), py(by)]);
                        }
                    });
                    out.push(pts);
                    break;
                }
                case 'T': line([X(-0.8), Y(-1.2)], [X(0.8), Y(-1.2)]); line([X(0), Y(-1.2)], [X(0), Y(1.2)]); break;
                case 'U': line([X(-1), Y(-1.2)], [X(-1), Y(0.6)]); arc(X(-1), Y(0.4), X(1), Y(1.2), 0, 180); line([X(1), Y(-1.2)], [X(1), Y(0.6)]); break;
                case 'V': line([X(-1), Y(-1.2)], [X(0), Y(1.2)], [X(1), Y(-1.2)]); break;
                case 'W': line([X(-1), Y(-1.2)], [X(-0.5), Y(1.2)], [X(0), Y(-0.4)], [X(0.5), Y(1.2)], [X(1), Y(-1.2)]); break;
                case 'X': line([X(-1), Y(-1.2)], [X(1), Y(1.2)]); line([X(1), Y(-1.2)], [X(-1), Y(1.2)]); break;
                case 'Y': line([X(-1), Y(-1.2)], [X(0), Y(0)], [X(1), Y(-1.2)]); line([X(0), Y(0)], [X(0), Y(1.2)]); break;
                case 'Z': line([X(-1), Y(-1.2)], [X(1), Y(-1.2)], [X(-1), Y(1.2)], [X(1), Y(1.2)]); break;
            }
            return { contours: out, scale: t };
        }

        // Equivale ao PathMeasure do Android: pontos a cada "step" px ao longo de cada contorno
        function sampleContours(contours, step) {
            const pts = [];
            let total = 0;
            for (const c of contours) {
                const segs = [];
                let len = 0;
                for (let i = 1; i < c.length; i++) {
                    const l = Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]);
                    if (l > 0) { segs.push({ a: c[i - 1], b: c[i], l, start: len }); len += l; }
                }
                if (len <= 0) continue;
                total += len;
                let si = 0;
                const at = dist => {
                    while (si < segs.length - 1 && segs[si].start + segs[si].l < dist) si++;
                    const s = segs[si];
                    const k = Math.min(1, Math.max(0, (dist - s.start) / s.l));
                    return [s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k];
                };
                for (let d = 0; d < len; d += step) pts.push(at(d));
                pts.push(at(len));
            }
            return { pts, total };
        }

        function scoreDrawing(userContours, model, strokeWidth) {
            const result = { score: 0, precision: 0, coverage: 0, tooShort: false };
            const step = 4;
            const u = sampleContours(userContours, step);
            const m = sampleContours(model.contours, step);
            if (!u.pts.length || !m.pts.length || m.total <= 0) return result;
            if (u.total < m.total * 0.25) { result.tooShort = true; return result; }

            const tol = Math.max(model.scale * 0.30, strokeWidth * 2);
            const dU = new Float64Array(u.pts.length).fill(Infinity);
            const dM = new Float64Array(m.pts.length).fill(Infinity);
            for (let i = 0; i < u.pts.length; i++) {
                const ux = u.pts[i][0], uy = u.pts[i][1];
                for (let j = 0; j < m.pts.length; j++) {
                    const dx = ux - m.pts[j][0], dy = uy - m.pts[j][1];
                    const d2 = dx * dx + dy * dy;
                    if (d2 < dU[i]) dU[i] = d2;
                    if (d2 < dM[j]) dM[j] = d2;
                }
            }
            let okU = 0, okM = 0, sumU = 0, sumM = 0;
            for (let i = 0; i < dU.length; i++) { const d = Math.sqrt(dU[i]); sumU += d; if (d <= tol) okU++; }
            for (let j = 0; j < dM.length; j++) { const d = Math.sqrt(dM[j]); sumM += d; if (d <= tol) okM++; }
            const precision = okU / dU.length, coverage = okM / dM.length;
            result.precision = precision; result.coverage = coverage;
            if (precision + coverage <= 0) return result;
            const f1 = 2 * precision * coverage / (precision + coverage);
            const meanDist = (sumU / dU.length + sumM / dM.length) / 2;
            const closeness = Math.min(1, Math.max(0, 1 - meanDist / tol));
            const inkRatio = u.total / m.total;
            const inkPenalty = inkRatio > 2 ? Math.min(1, Math.max(0.3, 2 / inkRatio)) : 1;
            result.score = Math.min(100, Math.max(0, Math.floor(f1 * (0.7 + 0.3 * closeness) * inkPenalty * 100)));
            return result;
        }

        function tip(r) {
            if (r.tooShort) return 'Seu traço ficou curto demais. Siga todo o modelo cinza.';
            if (r.score >= 90) return 'Excelente! Seu traço ficou quase igual ao modelo.';
            if (r.score >= 70) return 'Muito bem! Só falta um pouquinho de capricho.';
            if (r.coverage < 0.6) return 'Faltou passar por cima de partes da letra. Siga todo o modelo.';
            if (r.precision < 0.6) return 'Seu traço saiu do caminho. Fique mais perto do modelo cinza.';
            return 'Quase lá! Tente de novo seguindo o modelo com calma.';
        }

        // ---- Interface ----
        const canvas = document.getElementById('caligraphyCanvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
        let letter = 'A';
        let strokes = [];            // pontos normalizados (0..1), assim o desenho acompanha o redimensionamento
        let current = null;
        let cssW = 0, cssH = 0, model = null, strokeWidth = 16;

        function redraw() {
            if (!cssW) return;
            ctx.clearRect(0, 0, cssW, cssH);
            ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = strokeWidth;
            ctx.strokeStyle = TRACO_MODELO;
            model.contours.forEach(c => { ctx.beginPath(); c.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); });
            ctx.strokeStyle = TRACO_USUARIO; ctx.fillStyle = TRACO_USUARIO;
            strokes.forEach(s => {
                if (s.length === 1) { ctx.beginPath(); ctx.arc(s[0][0] * cssW, s[0][1] * cssH, strokeWidth / 2, 0, Math.PI * 2); ctx.fill(); return; }
                ctx.beginPath(); s.forEach(([x, y], i) => i ? ctx.lineTo(x * cssW, y * cssH) : ctx.moveTo(x * cssW, y * cssH)); ctx.stroke();
            });
        }

        function resize() {
            const box = canvas.parentElement.getBoundingClientRect();
            const w = Math.max(50, Math.floor(box.width)), h = Math.max(50, Math.floor(box.height));
            if (w === cssW && h === cssH) return;
            cssW = w; cssH = h;
            const dpr = window.devicePixelRatio || 1;
            canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            strokeWidth = Math.min(22, Math.max(10, Math.min(w, h) * 0.05));
            model = buildModel(letter, w, h);
            redraw();
        }

        function reset() {
            strokes = []; current = null;
            document.getElementById('resultScore').textContent = 'Nota: --';
            document.getElementById('resultScore').style.color = '';
            const fb = document.getElementById('resultFeedback');
            fb.textContent = 'Siga o modelo cinza e clique em "Verificar".'; fb.style.color = '';
            redraw();
        }

        function setLetter(l) {
            letter = l;
            model = buildModel(letter, cssW || 400, cssH || 300);
            document.querySelectorAll('.letter-btn').forEach(b => b.classList.toggle('active', b.dataset.letter === l));
            reset();
        }

        function pos(e) {
            const r = canvas.getBoundingClientRect();
            return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
        }

        function check() {
            const fbEl = document.getElementById('resultFeedback'), scoreEl = document.getElementById('resultScore');
            if (!strokes.length) { fbEl.textContent = '⚠️ Desenhe algo primeiro!'; fbEl.style.color = 'var(--error)'; return; }
            const user = strokes.map(s => s.map(([x, y]) => [x * cssW, y * cssH]));
            const r = scoreDrawing(user, model, strokeWidth);
            scoreEl.textContent = `Nota: ${r.score}/100`;
            scoreEl.style.color = r.score >= 70 ? 'var(--success)' : r.score >= 40 ? 'var(--warning)' : 'var(--error)';
            fbEl.textContent = tip(r);
            fbEl.style.color = 'var(--text-muted)';
            api('/api/caligraphy/results', { method: 'POST', body: { letter, score: r.score } })
                .catch(err => { if (!err.handled) console.warn('Resultado de caligrafia não salvo:', err.message); });
        }

        document.addEventListener('DOMContentLoaded', function () {
            if (!document.querySelector('.caligraphy-card') || !Session.get('token')) return;
            canvas.addEventListener('pointerdown', e => {
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                canvas.setPointerCapture(e.pointerId);
                current = [pos(e)]; strokes.push(current); redraw();
            });
            canvas.addEventListener('pointermove', e => {
                if (!current) return;
                const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
                (events.length ? events : [e]).forEach(ev => current.push(pos(ev)));
                redraw();
            });
            const end = () => { current = null; };
            canvas.addEventListener('pointerup', end);
            canvas.addEventListener('pointercancel', end);

            document.getElementById('letterSelector').addEventListener('click', e => { const b = e.target.closest('.letter-btn'); if (b) setLetter(b.dataset.letter); });
            document.getElementById('clearBtn').addEventListener('click', reset);
            document.getElementById('checkBtn').addEventListener('click', check);
            document.getElementById('nextLetterBtn').addEventListener('click', () => setLetter(LETTERS[(LETTERS.indexOf(letter) + 1) % 26]));

            new ResizeObserver(resize).observe(canvas.parentElement);
            resize();
            setLetter('A');
        });
    })();

    // ======================================================================
    // 8. ANOTAÇÕES (+ botão Corrigir, mesmo serviço do app: LanguageTool pt-BR)
    // ======================================================================
    (function () {
        const LT_URL = 'https://api.languagetool.org/v2/check';
        let notes = [];
        const $ = id => document.getElementById(id);

        async function corrigirOnline(texto) {
            const resp = await fetch(LT_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
                body: new URLSearchParams({ language: 'pt-BR', text: texto })
            });
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            const json = await resp.json();
            const trocas = [];
            (json.matches || []).forEach(m => {
                if (m.rule && m.rule.issueType === 'style') return;      // só erros de verdade
                if (!m.replacements || !m.replacements.length) return;
                const novo = m.replacements[0].value;
                const ini = m.offset, fim = m.offset + m.length;
                if (ini < 0 || fim > texto.length || ini > fim) return;
                if (texto.slice(ini, fim) === novo) return;
                trocas.push({ ini, fim, novo });
            });
            let out = texto, limite = Infinity, aplicadas = 0;
            trocas.sort((a, b) => b.ini - a.ini).forEach(t => {
                if (t.fim > limite) return;                              // evita trocas sobrepostas
                out = out.slice(0, t.ini) + t.novo + out.slice(t.fim);
                if (t.novo === '' && t.ini > 0 && out[t.ini - 1] === ' ' && out[t.ini] === ' ') out = out.slice(0, t.ini) + out.slice(t.ini + 1);
                limite = t.ini; aplicadas++;
            });
            return { texto: out, correcoes: aplicadas };
        }

        function corrigirOffline(texto) {   // correção básica quando não há internet
            let n = 0;
            let out = texto.replace(/[ \t]{2,}/g, () => { n++; return ' '; })
                .replace(/\s+([,.!?;:])/g, (_, p) => { n++; return p; })
                .replace(/(^|[.!?]\s+)([a-zà-ú])/g, (_, a, b) => { n++; return a + b.toUpperCase(); });
            return { texto: out, correcoes: n };
        }

        function formatDate(iso) { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('pt-BR'); }

        function render() {
            const list = $('notesList');
            if (!notes.length) { list.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><span class="big">📭</span>Nenhuma anotação ainda. Clique em “Nova” para começar.</div>'; return; }
            list.innerHTML = notes.map(n => `
                <div class="note-item" data-id="${n.id}">
                    <div class="note-top"><div class="note-title">${esc(n.title)}</div>
                        <button class="btn-danger-ghost" data-del="${n.id}" aria-label="Excluir anotação">🗑️</button></div>
                    <div class="note-preview">${esc(n.content)}</div>
                    <div class="note-date">${esc(formatDate(n.updated_at || n.created_at))}</div>
                </div>`).join('');
        }

        async function load() {
            try { notes = await api('/api/notes'); } catch (error) { notes = []; reportError(error); }
            render();
        }

        function openModal(note) {
            $('modalTitle').textContent = note ? '✏️ Editar anotação' : '📝 Nova anotação';
            $('noteTitle').value = note ? note.title : '';
            $('noteContent').value = note ? note.content : '';
            $('editNoteId').value = note ? note.id : '';
            $('noteModal').classList.add('active');
            setTimeout(() => $('noteTitle').focus(), 30);
        }
        function closeModal() { $('noteModal').classList.remove('active'); }

        async function save(event) {
            event.preventDefault();
            const title = $('noteTitle').value.trim();
            const content = $('noteContent').value.trim();
            const id = $('editNoteId').value;
            if (!title || !content) { toast('Preencha o título e o conteúdo.', 'error'); return; }
            const btn = $('saveNoteBtn'); btn.disabled = true;
            try {
                if (id) await api('/api/notes/' + id, { method: 'PUT', body: { title, content } });
                else await api('/api/notes', { method: 'POST', body: { title, content } });
                closeModal();
                toast('Anotação salva!', 'success');
                await load();
            } catch (error) { reportError(error, 'Não foi possível salvar a anotação.'); }
            btn.disabled = false;
        }

        async function remove(id) {
            if (!confirm('Excluir esta anotação?')) return;
            try { await api('/api/notes/' + id, { method: 'DELETE' }); toast('Anotação excluída.'); await load(); }
            catch (error) { reportError(error, 'Não foi possível excluir.'); }
        }

        async function fix() {
            const area = $('noteContent');
            const texto = area.value;
            if (!texto.trim()) { toast('Escreva algo para corrigir!'); return; }
            const btn = $('fixBtn'); const label = btn.textContent;
            btn.disabled = true; btn.textContent = 'Corrigindo…';
            let result;
            try { result = await corrigirOnline(texto); } catch (e) { result = corrigirOffline(texto); }
            btn.disabled = false; btn.textContent = label;
            if (area.value !== texto) { toast('O texto mudou. Clique em Corrigir de novo.'); return; }
            area.value = result.texto;
            toast(result.correcoes === 0 ? 'Nenhuma correção necessária!' : result.correcoes === 1 ? 'Texto corrigido! (1 correção)' : `Texto corrigido! (${result.correcoes} correções)`, 'success');
        }

        document.addEventListener('DOMContentLoaded', function () {
            if (!$('notesList') || !Session.get('token')) return;
            $('newNoteBtn').addEventListener('click', () => openModal(null));
            $('closeModalBtn').addEventListener('click', closeModal);
            $('cancelBtn').addEventListener('click', closeModal);
            $('noteModal').addEventListener('click', e => { if (e.target === $('noteModal')) closeModal(); });
            document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
            $('noteForm').addEventListener('submit', save);
            $('fixBtn').addEventListener('click', fix);
            $('notesList').addEventListener('click', e => {
                const del = e.target.closest('[data-del]');
                if (del) { e.stopPropagation(); remove(parseInt(del.dataset.del, 10)); return; }
                const item = e.target.closest('.note-item');
                if (item) { const n = notes.find(x => x.id === parseInt(item.dataset.id, 10)); if (n) openModal(n); }
            });
            load();
        });
    })();
})();
