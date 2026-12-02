document.addEventListener('DOMContentLoaded', () => {
    let page = 1;

    // function auxiliar para mudar a URL no navegador sem recarregar e sem usar spa/#
    function irPara(url) {
        window.history.pushState({}, '', url);
        navegar();
    }

    // alternando a tela e carregando os dados conforme a rota da URL (/users/1 ou /reviews)
    async function navegar() {
        const path = window.location.pathname;
        const search = window.location.search;
        const params = new URLSearchParams(search);

        const reviewsView = document.getElementById('reviewsView');
        const userView = document.getElementById('userView');

        // checa se a URL for /users/ID ou ?user=ID, carregando o perfil do usuário
        const userId = params.get('user') || (path.startsWith('/users/') ? path.replace('/users/', '') : null);
        if (userId) {
            reviewsView.style.display = 'none';
            userView.style.display = 'block';

            const res = await fetch(`/users/${userId}`, { headers: { 'Accept': 'application/json' } });            
            
            if (!res.ok) {
                document.getElementById('userContainer').innerHTML = '<p style="color: #e91e63;">Usuário não encontrado.</p>';
                return;
            }

            const user = await res.json();

            document.getElementById('userContainer').innerHTML = `
                <div class="profile-card">
                    <img src="${user.avatar_url || 'https://via.placeholder.com/150'}" class="profile-avatar">
                    <div>
                        <h2>${user.name} (@${user.username})</h2>
                        <p style="color: #8a99ad;">${user.bio || 'Sem biografia.'}</p>
                    </div>
                </div>
                <h3 style="margin: 30px 0 15px 0;">Avaliações de ${user.name} (${user.reviews.length})</h3>
                <div class="grid">
                    ${user.reviews.map(r => `
                        <div class="card">
                            <img src="${r.poster_url || 'https://via.placeholder.com/220x300'}">
                            <div class="card-body">
                                <div class="card-title">${r.movie_title}</div>
                                <div class="rating">★ ${r.rating}/10</div>
                                <div class="content">${r.content}</div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;

        } else if (path === '/users') {
            // TELA DE LISTAGEM DE USUÁRIOS PAGINADA : recup
            reviewsView.style.display = 'none';
            userView.style.display = 'none';
            usersListView.style.display = 'block';

            const pageUsers = parseInt(params.get('page')) || 1;
            document.getElementById('pageUserInfo').textContent = `Página ${pageUsers}`;

            const res = await fetch(`/users?page=${pageUsers}&limit=3`, { headers: { 'Accept': 'application/json' } });
            const data = await res.json();

            const grid = document.getElementById('usersGrid');
            grid.innerHTML = data.results.length ? '' : '<p style="color: #8a99ad; grid-column: 1/-1; text-align: center;">Nenhum usuário encontrado.</p>';

            data.results.forEach(u => {
                const card = document.createElement('div');
                card.className = 'card';
                card.style.padding = '20px';
                card.style.textAlign = 'center';
                card.style.cursor = 'pointer';
                card.innerHTML = `
                    <img src="${u.avatar_url || 'https://via.placeholder.com/150'}" class="profile-avatar" style="width: 80px; height: 80px; border-radius: 50%; margin: 0 auto 10px auto; object-fit: cover;">
                    <div class="card-title">${u.name}</div>
                    <div class="card-author" style="color: #00bcd4; margin-bottom: 5px;">@${u.username}</div>
                    <div class="content">${u.bio || 'Sem bio.'}</div>
                `;
                card.onclick = () => irPara(`/users/${u.id}`);
                grid.appendChild(card);
            });
        } else {
            // mas se for a tela inicial ou de busca, exibe as reviews com paginação
            userView.style.display = 'none';
            reviewsView.style.display = 'block';

            // agr pega o termo e a página direto dos parâmetros da URL se existirem
            const buscaInput = document.getElementById('searchInput').value.trim();
            const termo = params.get('termo') || params.get('q') || buscaInput;
            page = parseInt(params.get('page')) || page;

            document.getElementById('searchInput').value = termo;
            document.getElementById('pageInfo').textContent = `Página ${page}`;

            const res = await fetch(`/reviews?termo=${encodeURIComponent(termo)}&page=${page}&limit=6`);
            const data = await res.json();

            const grid = document.getElementById('reviewsGrid');
            grid.innerHTML = data.results.length ? '' : '<p style="color: #8a99ad; grid-column: 1/-1; text-align: center;">Nenhum filme encontrado.</p>';

            const currentUser = localStorage.getItem('userName');
            data.results.forEach(r => {
                const card = document.createElement('div');
                card.className = 'card';
                const isOwner = currentUser && r.user_username === currentUser;
                card.innerHTML = `
                    <img src="${r.poster_url || 'https://via.placeholder.com/220x300'}">
                    <div class="card-body">
                        <div class="card-title">${r.movie_title}</div>
                        <div class="card-author">
                            Por <a href="/users/${r.user_id}" class="user-link">@${r.user_username}</a>
                        </div>
                        <div class="rating">★ ${r.rating}/10</div>
                        <div class="content">${r.content}</div>
                        ${isOwner ? `<button class="btn-delete-review" data-id="${r.id}" style="margin-top: 10px; background: transparent; color: #ff4081; border: 1px solid #ff4081; padding: 4px 10px; border-radius: 6px; cursor: pointer; font-size: 0.75rem;">Excluir</button>` : ''}
                    </div>
                `;

                // clicando no autor p atualizar a URL para /users/ID sem recarregar a tela
                card.querySelector('.user-link').onclick = (e) => {
                    e.preventDefault();
                    irPara(`/users/${r.user_id}`);
                };

                if (isOwner) {
                    card.querySelector('.btn-delete-review').onclick = async () => {
                        const token = localStorage.getItem('token');
                        const delRes = await fetch(`/reviews/${r.id}`, {
                            method: 'DELETE',
                            headers: { 'Authorization': `Bearer ${token}` }
                        });
                        if (delRes.ok) {
                            navegar();
                        }
                    };
                }

                grid.appendChild(card);
            });
        }
    }

    // aqui temos os eventos de clique e busca atualizando a URL certinha (/reviews?termo=...&page=...)
    function dispararBusca() {
        const busca = document.getElementById('searchInput').value.trim();
        page = 1;
        irPara(`/reviews?termo=${encodeURIComponent(busca)}&page=${page}&limit=6`);
    }

    document.getElementById('searchBtn').onclick = dispararBusca;
    document.getElementById('searchInput').onkeypress = (e) => { 
        if (e.key === 'Enter') dispararBusca(); 
    };

    document.getElementById('prevBtn').onclick = () => { 
        if (page > 1) { 
            page--; 
            const busca = document.getElementById('searchInput').value.trim();
            irPara(`/reviews?termo=${encodeURIComponent(busca)}&page=${page}&limit=6`);
        } 
    };

    document.getElementById('nextBtn').onclick = () => { 
        page++; 
        const busca = document.getElementById('searchInput').value.trim();
        irPara(`/reviews?termo=${encodeURIComponent(busca)}&page=${page}&limit=6`);
    };

    // botões de voltar para a página inicial
    document.getElementById('backBtn').onclick = () => irPara('/');
    document.getElementById('navHome').onclick = () => irPara('/');

    // navegação de membros e paginação de usuários
    document.getElementById('navUsuarios').onclick = () => irPara('/users?page=1');
    document.getElementById('navFilmes').onclick = () => irPara('/');
    
    document.getElementById('prevUserBtn').onclick = () => {
        const p = parseInt(new URLSearchParams(window.location.search).get('page')) || 1;
        if (p > 1) irPara(`/users?page=${p - 1}`);
    };
    document.getElementById('nextUserBtn').onclick = () => {
        const p = parseInt(new URLSearchParams(window.location.search).get('page')) || 1;
        irPara(`/users?page=${p + 1}`);
    };

    // PROJETO 2 -> LOGIN JWT, CADASTRO E INSERT REVIEW
    const btnToggleRegister = document.getElementById('btnToggleRegister');
    const btnToggleLogin = document.getElementById('btnToggleLogin');
    const btnToggleReview = document.getElementById('btnToggleReview');
    const registerBox = document.getElementById('registerBox');
    const loginBox = document.getElementById('loginBox');
    const reviewBox = document.getElementById('reviewBox');

    // atualizando texto do botão e título de boas-vindas conforme o usuário estiver logado ou não
    function atualizarEstadoLogin() {
        const token = localStorage.getItem('token');
        const userName = localStorage.getItem('userName');
        const welcomeTitle = document.getElementById('welcomeTitle');
        if (token) {
            btnToggleLogin.textContent = `Sair (@${userName})`;
            btnToggleRegister.style.display = 'none';
            if (welcomeTitle) welcomeTitle.textContent = `Olá, @${userName}!`;
        } else {
            btnToggleLogin.textContent = 'Entrar';
            btnToggleRegister.style.display = 'inline-block';
            if (welcomeTitle) welcomeTitle.textContent = 'Bem-vindo ao GV Reviews!';
        }
    }
    atualizarEstadoLogin();

    // botão criar conta no topo da page
    btnToggleRegister.onclick = () => {
        document.getElementById('registerMsg').textContent = '';
        loginBox.style.display = 'none';
        reviewBox.style.display = 'none';
        registerBox.style.display = registerBox.style.display === 'none' ? 'block' : 'none';
    };

    // enviar cadastro (POST /users)
    document.getElementById('btnFazerCadastro').onclick = async () => {
        const name = document.getElementById('regName').value.trim();
        const username = document.getElementById('regUser').value.trim();
        const password = document.getElementById('regPass').value.trim();
        const bio = document.getElementById('regBio').value.trim();
        const msg = document.getElementById('registerMsg');

        const res = await fetch('/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, username, password, bio })
        });
        const data = await res.json();

        if (res.status === 201) {
            msg.style.color = '#4caf50';
            msg.textContent = '✓ Conta criada com sucesso! Agora faça login.';
            document.getElementById('regName').value = '';
            document.getElementById('regUser').value = '';
            document.getElementById('regPass').value = '';
            document.getElementById('regBio').value = '';
            setTimeout(() => { registerBox.style.display = 'none'; loginBox.style.display = 'block'; msg.textContent = ''; }, 1200);
        } else {
            msg.style.color = '#ff4081';
            msg.textContent = '⚠️ ' + (data.error || data.validation_error?.body_params?.[0]?.msg || 'Erro ao cadastrar usuário.');
        }
    };

    // botão entrar / sair no topo da page (sem alert do navegador!)
    btnToggleLogin.onclick = () => {
        const msg = document.getElementById('loginMsg');
        registerBox.style.display = 'none';
        if (localStorage.getItem('token')) {
            // se tiver token, faz logout apagando do localStorage
            localStorage.removeItem('token');
            localStorage.removeItem('userName');
            atualizarEstadoLogin();
            reviewBox.style.display = 'none';
            loginBox.style.display = 'block';
            msg.style.color = '#00bcd4';
            msg.textContent = '✓ Você saiu da sua conta com sucesso!';
            navegar();
            setTimeout(() => { loginBox.style.display = 'none'; msg.textContent = ''; }, 1500);
        } else {
            // abre/fecha a tela de login
            msg.textContent = '';
            reviewBox.style.display = 'none';
            loginBox.style.display = loginBox.style.display === 'none' ? 'block' : 'none';
        }
    };

    // botão + registrar no topo da page (abre/fecha a tela de review)
    btnToggleReview.onclick = () => {
        registerBox.style.display = 'none';
        loginBox.style.display = 'none';
        reviewBox.style.display = reviewBox.style.display === 'none' ? 'block' : 'none';
    };

    // enviar login (POST /login) 
    document.getElementById('btnFazerLogin').onclick = async () => {
        const username = document.getElementById('loginUser').value.trim();
        const password = document.getElementById('loginPass').value.trim();
        const msg = document.getElementById('loginMsg');

        const res = await fetch('/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();

        if (res.ok) {
            // se login ok, salva token e nome do usuário no localStorage
            localStorage.setItem('token', data.token);
            localStorage.setItem('userName', data.user.username);
            atualizarEstadoLogin();
            navegar();
            msg.style.color = '#4caf50';
            msg.textContent = 'Login realizado com sucesso!';
            setTimeout(() => { loginBox.style.display = 'none'; msg.textContent = ''; }, 1000);
        } else {
            msg.style.color = '#e91e63';
            if (res.status === 429) {
                msg.textContent = '⚠️ Muitas tentativas de login. Aguarde 1 minuto (Rate Limiter).';
            } else {
                msg.textContent = data.error || 'Erro ao fazer login.';
            }
        }
    }; 

    // enviar nova review (POST /reviews) c/ Authorization Bearer token
    document.getElementById('btnSalvarReview').onclick = async () => {
        const token = localStorage.getItem('token');
        const msg = document.getElementById('reviewMsg');

        const movie_title = document.getElementById('revTitle').value.trim();
        const rating = parseInt(document.getElementById('revRating').value);
        const poster_url = document.getElementById('revPoster').value.trim();
        const content = document.getElementById('revContent').value.trim();

        const headers = { 'Content-Type': 'application/json' };
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        const res = await fetch('/reviews', {
            method: 'POST',
            headers,
            body: JSON.stringify({ movie_title, rating, content, poster_url })
        });
        const data = await res.json();

        if (res.status === 201) {
            msg.style.color = '#4caf50';
            msg.textContent = 'Review cadastrada com sucesso!';
            document.getElementById('revTitle').value = '';
            document.getElementById('revRating').value = '';
            document.getElementById('revPoster').value = '';
            document.getElementById('revContent').value = '';
            navegar();
            setTimeout(() => { reviewBox.style.display = 'none'; msg.textContent = ''; }, 1200);
        } else {
            msg.style.color = '#ff4081';
            msg.style.fontWeight = '700';
            if (res.status === 401) {
                msg.textContent = '⚠️ Acesso negado (401): Você precisa fazer Login antes de publicar uma avaliação!';
            } else {
                msg.textContent = '⚠️ ' + (data.msg || data.error || JSON.stringify(data.validation_error?.body_params?.[0]?.msg || data));
            }
        }
    };

    // botões de voltar/avançar do navegador
    window.onpopstate = navegar;
    navegar();
});