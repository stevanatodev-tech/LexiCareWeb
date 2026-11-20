document.addEventListener('DOMContentLoaded', () => {
    
    // 1. Ano dinâmico no Footer
    const yearSpan = document.getElementById('year');
    if (yearSpan) {
        yearSpan.textContent = new Date().getFullYear();
    }

    // 2. Lógica de Alternância de Tema (Dark/Light)
    const themeToggle = document.getElementById('theme-toggle');
    const iconSun = document.getElementById('icon-sun');
    const iconMoon = document.getElementById('icon-moon');
    const htmlElement = document.documentElement;

    // Verifica se o usuário já tinha uma preferência salva
    const savedTheme = localStorage.getItem('theme');
    
    if (savedTheme === 'light') {
        htmlElement.setAttribute('data-theme', 'light');
        iconSun.classList.remove('hidden');
        iconMoon.classList.add('hidden');
    } else {
        // Padrão: Dark mode
        htmlElement.setAttribute('data-theme', 'dark');
        iconSun.classList.add('hidden');
        iconMoon.classList.remove('hidden');
    }

    // Evento de clique para trocar o tema
    themeToggle.addEventListener('click', () => {
        const currentTheme = htmlElement.getAttribute('data-theme');
        
        if (currentTheme === 'dark') {
            htmlElement.setAttribute('data-theme', 'light');
            localStorage.setItem('theme', 'light');
            iconSun.classList.remove('hidden');
            iconMoon.classList.add('hidden');
        } else {
            htmlElement.setAttribute('data-theme', 'dark');
            localStorage.setItem('theme', 'dark');
            iconSun.classList.add('hidden');
            iconMoon.classList.remove('hidden');
        }
    });

    // ==========================================
    // 3. Lógica do FAQ (Acordeão)
    // ==========================================
    const faqQuestions = document.querySelectorAll('.faq-question');

    faqQuestions.forEach(question => {
        question.addEventListener('click', () => {
            const answer = question.nextElementSibling;
            const icon = question.querySelector('.icon');
            const isExpanded = question.getAttribute('aria-expanded') === 'true';

            // Fecha todos os outros (para ficar tipo sanfona)
            document.querySelectorAll('.faq-answer').forEach(item => {
                item.style.maxHeight = null;
            });
            document.querySelectorAll('.faq-question').forEach(q => {
                q.setAttribute('aria-expanded', 'false');
                q.querySelector('.icon').textContent = '+';
            });

            // Abre o clicado se ele estava fechado
            if (!isExpanded) {
                answer.style.maxHeight = answer.scrollHeight + "px";
                question.setAttribute('aria-expanded', 'true');
                icon.textContent = '-';
            }
        });
    });

        // ==========================================
    // 4. Carrossel da Equipe (Sobre)
    // ==========================================
    const photoStack = document.getElementById('photoStack');
    
    if (photoStack) {
        // ==========================================
        // SUBSTITUA AS URLs ABAIXO POR FOTOS REAIS
        // dos integrantes (quando tiverem)
        // ==========================================
        const teamMembers = [
            {
                name: "Luccas Stevanato Lopes",
                role: "Líder de Projeto & Full-Stack",
                bio: "Coordenação geral, gestão de prazos, arquitetura do Back-end (Node.js/PostgreSQL) e desenvolvimento do Front-end web.",
                image: "https://api.dicebear.com/7.x/lorelei-neutral/svg?seed=Luccas&backgroundColor=b6e3f4"
            },
            {
                name: "Caio Marques Manoel",
                role: "Desenvolvedor Mobile",
                bio: "Desenvolvimento do aplicativo nativo em Kotlin, integração com a API unificada e regras de negócio no mobile.",
                image: "https://api.dicebear.com/7.x/lorelei-neutral/svg?seed=Caio&backgroundColor=c0aede"
            },
            {
                name: "Pedro Luiz Carvalho dos Santos",
                role: "Designer de Interface (UI/UX)",
                bio: "Prototipação de alta fidelidade no Figma, guia de estilos, paleta de cores e foco na experiência acessível.",
                image: "https://api.dicebear.com/7.x/lorelei-neutral/svg?seed=Pedro&backgroundColor=ffd5dc"
            },
            {
                name: "David Mendes Silva",
                role: "Pesquisador e Revisor Técnico",
                bio: "Levantamento bibliográfico, revisão do texto acadêmico, adequação às normas ABNT e alinhamento teórico.",
                image: "https://api.dicebear.com/7.x/lorelei-neutral/svg?seed=David&backgroundColor=d1d4f9"
            },
            {
                name: "Renata Maria da Silva",
                role: "Pesquisadora e Analista de Dados",
                bio: "Condução da pesquisa de campo, aplicação de questionários, coleta de feedback e análise de dados.",
                image: "https://api.dicebear.com/7.x/lorelei-neutral/svg?seed=Renata&backgroundColor=c1e1c1"
            },
            {
                name: "Rafaela Moura Santana",
                role: "Especialista em Inclusão",
                bio: "Validação pedagógica das atividades, testes de acessibilidade e revisão do conteúdo focado na inclusão.",
                image: "https://api.dicebear.com/7.x/lorelei-neutral/svg?seed=Rafaela&backgroundColor=ffdfbf"
            }
        ];
        
        let activeIndex = 0;
        let isAnimating = false;
        
        const infoContent = document.getElementById('infoContent');
        const counter = document.getElementById('counter');
        
        // Renderiza a pilha de fotos com as posições corretas
        function renderPhotos() {
            photoStack.innerHTML = '';
            teamMembers.forEach((member, index) => {
                const card = document.createElement('div');
                card.className = 'photo-card';
                
                // Calcula a posição relativa (0 = topo, 1 = meio, 2 = fundo, -1 = oculto)
                let position = (index - activeIndex + teamMembers.length) % teamMembers.length;
                if (position > 2) position = -1;
                
                card.dataset.position = position;
                card.innerHTML = `<img src="${member.image}" alt="Foto de ${member.name}" draggable="false">`;
                photoStack.appendChild(card);
            });
        }
        
        // Atualiza o painel de informações com fade suave
        function renderInfo() {
            if (!infoContent) return;
            
            infoContent.classList.add('fading');
            
            setTimeout(() => {
                const member = teamMembers[activeIndex];
                infoContent.innerHTML = `
                    <h3>${member.name}</h3>
                    <span class="role">${member.role}</span>
                    <p>${member.bio}</p>
                `;
                infoContent.classList.remove('fading');
            }, 200);
            
            if (counter) {
                const num = String(activeIndex + 1).padStart(2, '0');
                const total = String(teamMembers.length).padStart(2, '0');
                counter.textContent = `${num} / ${total}`;
            }
        }
        
        // Avança o slide com animação de "passar a foto"
        function advanceSlide(direction) {
            if (isAnimating) return;
            isAnimating = true;
            
            // Pega a foto do topo (que está "ativa" agora)
            const activeCard = photoStack.querySelector('.photo-card[data-position="0"]');
            
            // Adiciona a classe de animação de saída
            if (activeCard) {
                activeCard.classList.add(direction === 'next' ? 'exiting-next' : 'exiting-prev');
            }
            
            // Após a animação, re-renderiza com o novo índice
            setTimeout(() => {
                if (direction === 'next') {
                    activeIndex = (activeIndex + 1) % teamMembers.length;
                } else {
                    activeIndex = (activeIndex - 1 + teamMembers.length) % teamMembers.length;
                }
                
                renderPhotos();
                renderInfo();
                isAnimating = false;
            }, 400);
        }
        
        // Inicialização
        renderPhotos();
        renderInfo();
        
        // Eventos dos botões
        document.getElementById('nextBtn')?.addEventListener('click', () => advanceSlide('next'));
        document.getElementById('prevBtn')?.addEventListener('click', () => advanceSlide('prev'));
    }
});