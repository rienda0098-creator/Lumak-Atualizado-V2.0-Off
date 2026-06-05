import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
    getFirestore,
    collection,
    addDoc,
    serverTimestamp,
    query,
    orderBy,
    getDocs,
    limit,
    doc,
    setDoc,
    deleteDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCKht1DJm9wgzUmSOqR4E1vegsMKmBipR0",
  authDomain: "lumake-e70d7.firebaseapp.com",
  projectId: "lumake-e70d7",
  storageBucket: "lumake-e70d7.firebasestorage.app",
  messagingSenderId: "698082106260",
  appId: "1:698082106260:web:50e2fc2b92901790164d81"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

let musicas = [];
let cacheAtivo = true;

// Teste de localStorage
try {
    localStorage.setItem("teste_offline", "funcionando");
    console.log("✅ localStorage funcionando!");
} catch(e) {
    console.log("❌ localStorage com problema:", e);
}

// Forçar modo offline no AppMint
const isAppMint = navigator.userAgent.includes("AppMint") || 
                  navigator.userAgent.includes("Android WebView");

if (isAppMint) {
    console.log("📱 AppMint detectado - ativando modo offline forçado");
}

function mostrarModoOffline() {
    const indicator = document.getElementById("offline-indicator");
    if (indicator) {
        indicator.style.display = "block";
        setTimeout(() => {
            indicator.style.opacity = "0";
            setTimeout(() => {
                indicator.style.display = "none";
                indicator.style.opacity = "1";
            }, 3000);
        }, 4000);
    }
}

const DADOS_EMBUTIDOS = [
    { id: 1, artista: "ANA CASTELA", nome: "NOSSO QUADRO", codigo: "21223", favorita: false },
    { id: 2, artista: "JORGE E MATEUS", nome: "200 POR HORA", codigo: "1761", favorita: false },
    { id: 3, artista: "CLÉBER E CAUAN", nome: "200 REAIS", codigo: "11669", favorita: false },
    { id: 4, artista: "TAYLOR SWIFT", nome: "22 TWENTY TWO", codigo: "20244", favorita: false },
    { id: 5, artista: "MATO GROSSO E MATHIAS", nome: "24 HORAS DE AMOR", codigo: "15601", favorita: false },
    { id: 6, artista: "AMADO BATISTA", nome: "24 HORAS NO AR", codigo: "4060", favorita: false },
    { id: 7, artista: "LUDMILLA", nome: "24 HORAS POR DIA", codigo: "10318", favorita: false },
    { id: 8, artista: "JASON MRAZ", nome: "93 MILLION MILES", codigo: "19081", favorita: false },
    { id: 9, artista: "THALLES ROBERTO", nome: "A ALEGRIA ESTÁ NO CORAÇÃO", codigo: "20397", favorita: false },
    { id: 10, artista: "FUNDO DE QUINTAL", nome: "A AMIZADE", codigo: "3861", favorita: false },
    { id: 11, artista: "6L6", nome: "DECLARAÇÃO", codigo: "10004", favorita: false },
    { id: 12, artista: "A BANDA MAIS BONITA DA CIDADE", nome: "ORAÇÃO", codigo: "2748", favorita: false },
    { id: 13, artista: "A BANDA MAIS BONITA DA CIDADE", nome: "CANÇÃO PRA NÃO VOLTAR", codigo: "15450", favorita: false },
    { id: 14, artista: "A COR DO SOM", nome: "ABRI A PORTA", codigo: "6402", favorita: false },
    { id: 15, artista: "A COR DO SOM", nome: "MENINO DEUS", codigo: "7175", favorita: false }
];// ========== GERENCIAMENTO DE CACHE OFFLINE ==========
function salvarCacheMusicas() {
    if (musicas.length > 0) {
        const cache = {
            data: musicas,
            timestamp: new Date().getTime(),
            total: musicas.length
        };
        localStorage.setItem("lumake_cache", JSON.stringify(cache));
        console.log(`✅ Cache salvo com ${musicas.length} músicas`);
        
        // Backup de emergência
        localStorage.setItem("lumake_backup_emergencia", JSON.stringify({
            musicas: musicas,
            timestamp: Date.now()
        }));
    }
}

function carregarCacheMusicas() {
    try {
        let cacheSalvo = localStorage.getItem("lumake_cache");
        
        if (!cacheSalvo) {
            cacheSalvo = localStorage.getItem("lumake_backup_emergencia");
            console.log("📀 Usando backup de emergência");
        }
        
        if (cacheSalvo) {
            const cache = JSON.parse(cacheSalvo);
            if (cache.data && Array.isArray(cache.data) && cache.data.length > 0) {
                const cacheAge = Date.now() - (cache.timestamp || 0);
                const maxAge = 30 * 24 * 60 * 60 * 1000;
                
                if (cacheAge < maxAge) {
                    const validMusicas = cache.data.filter(m => 
                        m.nome && m.artista && 
                        m.nome.length > 1 && 
                        m.artista.length > 1
                    );
                    if (validMusicas.length > 0) {
                        musicas = validMusicas;
                        console.log(`📀 Cache carregado: ${musicas.length} músicas`);
                        return true;
                    }
                } else {
                    console.log("📀 Cache expirado (mais de 30 dias)");
                }
            }
        }
    } catch(e) {
        console.error("Erro ao carregar cache:", e);
    }
    return false;
}

function carregarDadosEmbutidos() {
    musicas = JSON.parse(JSON.stringify(DADOS_EMBUTIDOS));
    console.log(`📦 Dados embutidos carregados: ${musicas.length} músicas`);
    salvarCacheMusicas();
}

function temInternet() {
    return navigator.onLine;
}

async function carregarMusicasDaPlanilha() {
    const cacheCarregado = carregarCacheMusicas();
    
    if (cacheCarregado) {
        console.log("📀 Cache local carregado com sucesso!");
        atualizarEstatisticas();
        renderizarCatalogo();
        renderizarFavoritas();
        renderizarResultadosBusca(document.getElementById("search-input")?.value || "");
        renderizarBarraLetras();
        
        if (temInternet()) {
            console.log("🌐 Internet detectada, atualizando dados...");
            atualizarDadosOnline();
        } else {
            console.log("📴 Modo offline - usando dados do cache");
            mostrarModoOffline();
        }
        return;
    }
    
    console.log("📦 Nenhum cache encontrado - usando dados embutidos");
    carregarDadosEmbutidos();
    atualizarEstatisticas();
    renderizarCatalogo();
    renderizarFavoritas();
    renderizarResultadosBusca(document.getElementById("search-input")?.value || "");
    renderizarBarraLetras();
    
    if (temInternet()) {
        atualizarDadosOnline();
    } else {
        mostrarModoOffline();
    }
}

async function atualizarDadosOnline() {
    try {
        const url = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTlpvfS6wXp-xJ66K2kp4AJXJ0oK0aZWWKmGt72iLCQav5Dxx56_BzoqznCPi11YA/pub?output=csv";
        console.log("🌐 Atualizando dados da planilha...");
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const csvText = await response.text();
        const linhas = csvText.split(/\r?\n/).filter(l => l.trim());
        if (linhas.length === 0) throw new Error("Planilha vazia");
        
        const novasMusicas = [];
        let idCounter = 1;
        
        for (let i = 0; i < linhas.length; i++) {
            const colunas = linhas[i].split(",");
            if (colunas.length < 10) continue;
            
            const artistaRaw = [colunas[1], colunas[2], colunas[3]].filter(v => v && v.trim()).join(" ").trim();
            const codigoRaw = [colunas[4], colunas[5], colunas[6], colunas[7]].filter(v => v && v.trim()).join(" ").trim();
            const nomeRaw = [colunas[9], colunas[10], colunas[11], colunas[12]].filter(v => v && v.trim()).join(" ").trim();
            
            const artista = artistaRaw.replace(/^["']|["']$/g, '');
            const codigo = codigoRaw.replace(/^["']|["']$/g, '');
            const nome = nomeRaw.replace(/^["']|["']$/g, '');
            
            const isValid = nome && nome.length > 1 && artista && artista.length > 1;
            const isHeader = nome.toLowerCase().includes("música") && artista.toLowerCase().includes("artista");
            
            if (isValid && !isHeader) {
                novasMusicas.push({
                    id: idCounter++,
                    artista: artista,
                    nome: nome,
                    codigo: codigo || "---",
                    favorita: false
                });
            }
        }
        
        if (novasMusicas.length > 0) {
            const favoritosAntigos = new Map();
            musicas.forEach(m => {
                if (m.favorita) favoritosAntigos.set(m.codigo, true);
            });
            novasMusicas.forEach(m => {
                if (favoritosAntigos.has(m.codigo)) {
                    m.favorita = true;
                }
            });
            musicas = novasMusicas;
            console.log(`✅ Planilha atualizada: ${musicas.length} músicas`);
            salvarCacheMusicas();
            atualizarEstatisticas();
            renderizarCatalogo();
            renderizarFavoritas();
            renderizarResultadosBusca(document.getElementById("search-input")?.value || "");
            renderizarBarraLetras();
        } else {
            console.log("⚠️ Nenhuma música encontrada na planilha");
        }
    } catch (erro) {
        console.error("❌ Erro ao atualizar dados online:", erro);
        mostrarModoOffline();
    }
}

function mostrarIndicadorCache(online) {
    const header = document.querySelector(".header");
    if (!header) return;
    const indicadorAntigo = document.getElementById("cache-indicator");
    if (indicadorAntigo) indicadorAntigo.remove();
    const indicador = document.createElement("div");
    indicador.id = "cache-indicator";
    indicador.style.cssText = `
        font-size: 10px;
        text-align: center;
        padding: 4px 10px;
        margin-top: 8px;
        border-radius: 20px;
        display: inline-block;
        width: auto;
        margin-left: auto;
        margin-right: auto;
    `;
    if (online) {
        indicador.innerHTML = "🟢 Dados atualizados";
        indicador.style.background = "#0a3d2a";
        indicador.style.color = "#4ade80";
    } else {
        indicador.innerHTML = "💾 Modo offline - usando dados salvos";
        indicador.style.background = "#3d2a0a";
        indicador.style.color = "#fbbf24";
    }
    const logoSub = document.querySelector(".logo-sub");
    if (logoSub && logoSub.parentElement) {
        logoSub.parentElement.style.position = "relative";
        logoSub.parentElement.appendChild(indicador);
    }
    setTimeout(() => {
        if (indicador) indicador.style.opacity = "0";
        setTimeout(() => {
            if (indicador && indicador.remove) indicador.remove();
        }, 1000);
    }, 4000);
}

function initMonitorConexao() {
    window.addEventListener("online", () => {
        console.log("🟢 Internet conectada - atualizando dados...");
        mostrarIndicadorCache(true);
        atualizarDadosOnline();
    });
    window.addEventListener("offline", () => {
        console.log("🔴 Internet desconectada - modo offline");
        mostrarIndicadorCache(false);
    });
}

function atualizarEstatisticas() {
    const artistasUnicos = [...new Set(musicas.map(m => m.artista))];
    const elMusicas = document.getElementById("sobre-musicas");
    const elArtistas = document.getElementById("sobre-artistas");
    if (elMusicas) elMusicas.textContent = musicas.length;
    if (elArtistas) elArtistas.textContent = artistasUnicos.length;
}

function preCarregarCache() {
    const cacheSalvo = localStorage.getItem("lumake_cache");
    if (cacheSalvo) {
        try {
            const cache = JSON.parse(cacheSalvo);
            if (cache.data && cache.data.length > 0) {
                musicas = cache.data;
                console.log("✅ Pré-carga do cache concluída!");
                return true;
            }
        } catch(e) {}
    }
    return false;
}// ========== FAVORITOS ==========
function salvarFavoritos() {
    const favoritas = musicas.filter(m => m.favorita).map(m => ({ id: m.id, codigo: m.codigo }));
    localStorage.setItem("lumake_favoritas", JSON.stringify(favoritas));
    salvarCacheMusicas();
}

function carregarFavoritos() {
    const salvas = localStorage.getItem("lumake_favoritas");
    if (salvas) {
        const idsFavoritos = JSON.parse(salvas);
        musicas.forEach(m => {
            m.favorita = idsFavoritos.some(f => f.id === m.id || f.codigo === m.codigo);
        });
    }
}

function toggleFavorito(id) {
    const musica = musicas.find(m => m.id === id);
    if (musica) {
        musica.favorita = !musica.favorita;
        salvarFavoritos();
        renderizarCatalogo();
        renderizarFavoritas();
        renderizarResultadosBusca(document.getElementById("search-input")?.value || "");
    }
}

function ordenarPorArtista(lista) {
    return [...lista].sort((a, b) => a.artista.localeCompare(b.artista, 'pt'));
}

function agruparPorLetraArtista(lista) {
    const grupos = {};
    lista.forEach(musica => {
        const letra = musica.artista.charAt(0).toUpperCase();
        if (!grupos[letra]) grupos[letra] = [];
        grupos[letra].push(musica);
    });
    return grupos;
}

// ========== RENDERIZAR CATÁLOGO ==========
function renderizarCatalogo() {
    const container = document.getElementById("catalogo-container");
    if (!container) return;
    const ordenadas = ordenarPorArtista(musicas);
    const grupos = agruparPorLetraArtista(ordenadas);
    const letrasOrdenadas = Object.keys(grupos).sort();
    if (letrasOrdenadas.length === 0) {
        container.innerHTML = '<div class="sem-resultados">Nenhuma música encontrada</div>';
        return;
    }
    container.innerHTML = "";
    letrasOrdenadas.forEach(letra => {
        const section = document.createElement("div");
        section.innerHTML = `<div class="category-letter">${letra}</div>`;
        grupos[letra].forEach(musica => {
            const item = document.createElement("div");
            item.className = "musica-item";
            item.innerHTML = `
                <div class="musica-info">
                    <div class="musica-artista">${musica.artista}</div>
                    <div class="musica-nome">${musica.nome}</div>
                    <div class="musica-codigo">Código: ${musica.codigo}</div>
                </div>
                <button class="favoritar-btn" data-id="${musica.id}">${musica.favorita ? '❤️' : '🤍'}</button>
            `;
            const btn = item.querySelector(".favoritar-btn");
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                toggleFavorito(musica.id);
            });
            section.appendChild(item);
        });
        container.appendChild(section);
    });
}

function renderizarResultadosBusca(termo) {
    const container = document.getElementById("resultados-area");
    if (!container) return;
    if (!termo || termo.trim() === "") {
        container.innerHTML = `
            <div class="result-header">
                <div class="result-title">RESULTADOS DA BUSCA</div>
                <div class="result-count">Digite algo para pesquisar</div>
            </div>
        `;
        return;
    }
    function normalizarTexto(texto) {
        return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }
    const termoNormalizado = normalizarTexto(termo);
    const resultados = musicas.filter(m => {
        const artistaNorm = normalizarTexto(m.artista);
        const nomeNorm = normalizarTexto(m.nome);
        const codigoNorm = m.codigo.toLowerCase();
        return artistaNorm.includes(termoNormalizado) ||
               nomeNorm.includes(termoNormalizado) ||
               codigoNorm.includes(termoNormalizado);
    });
    const ordenados = ordenarPorArtista(resultados);
    container.innerHTML = `
        <div class="result-header">
            <div class="result-title">RESULTADOS DA BUSCA</div>
            <div class="result-count">${ordenados.length} música${ordenados.length !== 1 ? 's' : ''} encontrada${ordenados.length !== 1 ? 's' : ''}</div>
        </div>
        <div id="resultados-lista"></div>
    `;
    const listaContainer = document.getElementById("resultados-lista");
    if (ordenados.length === 0) {
        listaContainer.innerHTML = '<div class="sem-resultados">Nenhuma música encontrada</div>';
        return;
    }
    ordenados.forEach(musica => {
        const item = document.createElement("div");
        item.className = "musica-item";
        item.innerHTML = `
            <div class="musica-info">
                <div class="musica-artista">${musica.artista}</div>
                <div class="musica-nome">${musica.nome}</div>
                <div class="musica-codigo">Código: ${musica.codigo}</div>
            </div>
            <button class="favoritar-btn" data-id="${musica.id}">${musica.favorita ? '❤️' : '🤍'}</button>
        `;
        const btn = item.querySelector(".favoritar-btn");
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            toggleFavorito(musica.id);
        });
        listaContainer.appendChild(item);
    });
}

function renderizarFavoritas() {
    const container = document.getElementById("favoritas-container");
    if (!container) return;
    const favoritas = musicas.filter(m => m.favorita);
    if (favoritas.length === 0) {
        container.innerHTML = '<div class="empty-state">❤️ Nenhuma música favoritada ainda</div>';
        return;
    }
    const ordenadas = ordenarPorArtista(favoritas);
    const grupos = agruparPorLetraArtista(ordenadas);
    const letrasOrdenadas = Object.keys(grupos).sort();
    container.innerHTML = "";
    letrasOrdenadas.forEach(letra => {
        const section = document.createElement("div");
        section.innerHTML = `<div class="category-letter">${letra}</div>`;
        grupos[letra].forEach(musica => {
            const item = document.createElement("div");
            item.className = "musica-item";
            item.innerHTML = `
                <div class="musica-info">
                    <div class="musica-artista">${musica.artista}</div>
                    <div class="musica-nome">${musica.nome}</div>
                    <div class="musica-codigo">Código: ${musica.codigo}</div>
                </div>
                <button class="favoritar-btn" data-id="${musica.id}">❤️</button>
            `;
            const btn = item.querySelector(".favoritar-btn");
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                toggleFavorito(musica.id);
            });
            section.appendChild(item);
        });
        container.appendChild(section);
    });
}

function renderizarBarraLetras() {
    const numeros = ["0","1","2","3","4","5","6","7","8","9"];
    const letras = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    const itens = [...numeros, ...letras];
    const container = document.getElementById("alphabet-bar");
    if (!container) return;
    const itensExistentes = new Set();
    musicas.forEach(musica => {
        const primeiroChar = musica.artista.charAt(0).toUpperCase();
        if (primeiroChar.match(/[0-9]/)) {
            itensExistentes.add(primeiroChar);
        } else if (primeiroChar.match(/[A-Z]/)) {
            itensExistentes.add(primeiroChar);
        }
    });
    container.innerHTML = itens.map(item => {
        const existe = itensExistentes.has(item);
        return `<div class="letter ${existe ? 'active' : 'inactive'}" data-letter="${item}">${item}</div>`;
    }).join("");
    document.querySelectorAll(".letter.active").forEach(letterDiv => {
        letterDiv.addEventListener("click", () => {
            const letra = letterDiv.dataset.letter;
            const target = Array.from(document.querySelectorAll(".category-letter")).find(el => el.textContent === letra);
            if (target) {
                target.scrollIntoView({ behavior: "smooth", block: "start" });
            }
        });
    });
}// ========== NAVEGAÇÃO ==========
function initNavegacao() {
    const navItems = document.querySelectorAll(".nav-item");
    const screens = {
        search: document.getElementById("screen-search"),
        catalogo: document.getElementById("screen-catalogo"),
        favoritas: document.getElementById("screen-favoritas"),
        sugestoes: document.getElementById("screen-sugestoes"),
        reservas: document.getElementById("screen-reservas"),
        sobre: document.getElementById("screen-sobre")
    };
    const alphabetBar = document.getElementById("alphabet-bar");

    function showScreen(screenName) {
        Object.keys(screens).forEach(key => {
            if (screens[key]) screens[key].classList.remove("active");
        });
        if (screens[screenName]) screens[screenName].classList.add("active");
        navItems.forEach(item => {
            item.classList.remove("active");
            if (item.dataset.screen === screenName) {
                item.classList.add("active");
            }
        });
        if (screenName === "catalogo") {
            if (alphabetBar) alphabetBar.style.display = "flex";
            renderizarCatalogo();
        } else if (screenName === "favoritas") {
            if (alphabetBar) alphabetBar.style.display = "none";
            renderizarFavoritas();
        } else if (screenName === "search") {
            if (alphabetBar) alphabetBar.style.display = "none";
            const input = document.getElementById("search-input");
            if (input) renderizarResultadosBusca(input.value);
        } else {
            if (alphabetBar) alphabetBar.style.display = "none";
        }
    }

    navItems.forEach(item => {
        item.addEventListener("click", () => {
            showScreen(item.dataset.screen);
        });
    });

    const verTodasBtn = document.getElementById("ver-todas-btn");
    if (verTodasBtn) {
        verTodasBtn.addEventListener("click", () => {
            showScreen("catalogo");
        });
    }
}

function initPesquisa() {
    const input = document.getElementById("search-input");
    if (!input) return;
    function pesquisar() {
        renderizarResultadosBusca(input.value);
    }
    input.addEventListener("input", pesquisar);
    input.addEventListener("keyup", (e) => {
        if (e.key === "Enter") pesquisar();
    });
}

function initWhatsApp() {
    const btn = document.getElementById("fale-conosco");
    if (!btn) return;
    const numero = "5519991954968";
    const mensagem = "Olá! Gostaria de mais informações sobre o Lumakê.";
    btn.addEventListener("click", () => {
        window.open(`https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`, "_blank");
    });
}

function initInstagram() {
    const btn = document.getElementById("instagram-btn");
    if (!btn) return;
    const instagramUrl = "https://www.instagram.com/lumake.limeira";
    btn.addEventListener("click", () => {
        window.open(instagramUrl, "_blank");
    });
}

// ========== SUGESTÕES ==========
window.enviarNovaSugestao = async function() {
    const nomeInput = document.getElementById("sugestao-nome");
    const comentarioInput = document.getElementById("sugestao-comentario");
    
    if (!nomeInput || !comentarioInput) {
        alert("❌ Campos não encontrados!");
        return false;
    }
    
    const nome = nomeInput.value.trim();
    const comentario = comentarioInput.value.trim();
    
    if (!nome || !comentario) {
        alert("❌ Por favor, preencha seu nome e a sugestão!");
        return false;
    }
    
    if (nome.length < 2) {
        alert("❌ Nome deve ter pelo menos 2 caracteres");
        return false;
    }
    
    const idUnico = Date.now() + "_" + Math.random().toString(36).substring(2, 10);
    
    try {
        const docRef = doc(db, "sugestoes", idUnico);
        await setDoc(docRef, {
            idUnico: idUnico,
            nome: nome,
            comentario: comentario,
            dataEnvio: new Date().toISOString(),
            timestamp: Date.now()
        });
        
        nomeInput.value = "";
        comentarioInput.value = "";
        
        alert(`✅ OBRIGADO, ${nome.toUpperCase()}!\n\nSua sugestão foi enviada com sucesso!\n\n"${comentario.substring(0, 60)}${comentario.length > 60 ? '...' : ''}"\n\nAgradecemos sua contribuição! 🎤🎶`);
        
        return true;
    } catch (erro) {
        console.error("❌ ERRO:", erro);
        alert("❌ Erro ao enviar: " + erro.message);
        return false;
    }
};// ========== ADMINISTRAÇÃO ==========
const SENHA_ADMIN = "Lumake2024";

let modoAdminAtivo = false;

function verificarAdminSalvo() {
    const adminSalvo = localStorage.getItem("lumake_admin_ativado");
    if (adminSalvo === "true") {
        modoAdminAtivo = true;
        ativarFuncoesAdmin();
        console.log("👑 Modo Admin ativado automaticamente!");
    }
}

function ativarFuncoesAdmin() {
    if (document.getElementById("admin-container-completo")) return;
    adicionarBotaoAdmin();
    iniciarMonitoramentoReservas();
    localStorage.setItem("lumake_admin_ativado", "true");
}

function desativarFuncoesAdmin() {
    if (confirm("⚠️ DESATIVAR MODO ADMIN?\n\nVocê precisará digitar a senha novamente para reativar.")) {
        localStorage.removeItem("lumake_admin_ativado");
        modoAdminAtivo = false;
        alert("✅ Modo Admin desativado!\n\nO app será recarregado.");
        location.reload();
    }
}

function ativarModoAdmin() {
    if (modoAdminAtivo) {
        alert("👑 Modo Admin já está ativo!");
        return;
    }
    
    const senha = prompt("🔐 DIGITE A SENHA DE ADMINISTRADOR:");
    
    if (senha === SENHA_ADMIN) {
        modoAdminAtivo = true;
        ativarFuncoesAdmin();
        alert("✅ MODO ADMINISTRADOR ATIVADO!\n\nO app será recarregado.");
        location.reload();
    } else {
        alert("❌ Senha incorreta!");
    }
}

function iniciarGestoSecreto() {
    let cliqueCount = 0;
    let timeoutId = null;
    
    const logo = document.querySelector(".logo");
    if (!logo) return;
    
    logo.addEventListener("click", () => {
        if (modoAdminAtivo) return;
        
        cliqueCount++;
        
        if (timeoutId) clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
            cliqueCount = 0;
        }, 1000);
        
        if (cliqueCount === 5) {
            ativarModoAdmin();
            cliqueCount = 0;
        }
    });
}

function iniciarGestoSecretoAlternativo() {
    const navSobre = document.querySelector('.nav-item[data-screen="sobre"]');
    if (!navSobre) return;
    
    let pressTimer;
    
    navSobre.addEventListener("touchstart", () => {
        if (modoAdminAtivo) return;
        pressTimer = setTimeout(() => {
            ativarModoAdmin();
        }, 3000);
    });
    
    navSobre.addEventListener("touchend", () => {
        clearTimeout(pressTimer);
    });
}

async function excluirSugestaoEspecifica() {
    const senhaDigitada = prompt("🔐 ÁREA RESTRITA - EXCLUSÃO\n\nDigite a senha de administrador:");
    if (senhaDigitada !== SENHA_ADMIN) {
        alert("❌ Senha incorreta!");
        return;
    }
    
    try {
        const snapshot = await getDocs(collection(db, "sugestoes"));
        if (snapshot.empty) {
            alert("📭 Nenhuma sugestão para excluir.");
            return;
        }
        
        let lista = "🗑️ SELECIONE A SUGESTÃO PARA EXCLUIR:\n\n";
        let sugestoes = [];
        let numero = 1;
        
        snapshot.forEach((document) => {
            const data = document.data();
            sugestoes.push({ id: document.id, ...data });
            lista += `${numero}. 👤 ${data.nome || "Anônimo"}\n`;
            lista += `   💡 ${(data.comentario || "Sem comentário").substring(0, 40)}${(data.comentario || "").length > 40 ? '...' : ''}\n\n`;
            numero++;
        });
        
        lista += "Digite o número da sugestão que deseja excluir:";
        const escolha = prompt(lista);
        if (!escolha) return;
        
        const indice = parseInt(escolha) - 1;
        if (indice >= 0 && indice < sugestoes.length) {
            const sugestaoEscolhida = sugestoes[indice];
            const confirmar = confirm(`⚠️ Tem certeza que deseja EXCLUIR esta sugestão?\n\n👤 ${sugestaoEscolhida.nome}\n💡 ${sugestaoEscolhida.comentario}`);
            if (confirmar) {
                await deleteDoc(doc(db, "sugestoes", sugestaoEscolhida.id));
                alert(`✅ Sugestão de ${sugestaoEscolhida.nome} foi excluída!`);
            }
        } else {
            alert("❌ Número inválido!");
        }
    } catch (erro) {
        alert("❌ Erro ao excluir: " + erro.message);
    }
}

async function limparTodasSugestoes() {
    const senhaDigitada = prompt("🔐 ÁREA RESTRITA - LIMPEZA TOTAL\n\nDigite a senha de administrador:");
    if (senhaDigitada !== SENHA_ADMIN) {
        alert("❌ Senha incorreta!");
        return;
    }
    
    const confirmar = confirm("⚠️ ATENÇÃO! Isso vai apagar TODAS as sugestões permanentemente. Tem certeza?");
    if (!confirmar) return;
    
    const confirmarNovamente = prompt("Digite 'APAGAR' para confirmar:");
    if (confirmarNovamente !== "APAGAR") {
        alert("❌ Operação cancelada.");
        return;
    }
    
    try {
        const snapshot = await getDocs(collection(db, "sugestoes"));
        let deletadas = 0;
        for (const document of snapshot.docs) {
            await deleteDoc(doc(db, "sugestoes", document.id));
            deletadas++;
        }
        alert(`✅ ${deletadas} sugestão(ões) apagada(s)!`);
    } catch (erro) {
        alert("❌ Erro ao limpar: " + erro.message);
    }
}

async function verTodasSugestoes() {
    const senhaDigitada = prompt("🔐 ÁREA RESTRITA\n\nDigite a senha de administrador:");
    if (senhaDigitada !== SENHA_ADMIN) {
        alert("❌ Senha incorreta!");
        return;
    }
    
    notificacoesNaoLidas = 0;
    const badgeSugestoes = document.getElementById("badge-notificacao");
    if (badgeSugestoes) {
        badgeSugestoes.style.display = "none";
    }
    
    try {
        const q = query(collection(db, "sugestoes"), orderBy("timestamp", "desc"));
        const snapshot = await getDocs(q);
        
        if (snapshot.empty) {
            alert("📭 Nenhuma sugestão encontrada.");
            return;
        }
        
        let lista = "📋 SUGESTÕES RECEBIDAS\n══════════════════════════\n";
        lista += `📊 Total: ${snapshot.size} sugestão(ões)\n══════════════════════════\n\n`;
        
        let numero = 1;
        snapshot.forEach((doc) => {
            const data = doc.data();
            const dataFormatada = data.timestamp ? new Date(data.timestamp).toLocaleString('pt-BR') : "Data não disponível";
            lista += `${numero}. 👤 ${data.nome || "Anônimo"}\n`;
            lista += `   💡 ${data.comentario || "Sem comentário"}\n`;
            lista += `   📅 ${dataFormatada}\n──────────────────────────\n`;
            numero++;
        });
        
        alert(lista);
    } catch (erro) {
        alert("❌ Erro ao carregar: " + erro.message);
    }
}

async function limparTodasReservas() {
    const senha = prompt("🔐 ÁREA ADMIN - LIMPAR RESERVAS\n\nDigite a senha de administrador para apagar TODAS as reservas:");
    if (senha !== SENHA_ADMIN) {
        alert("❌ Senha incorreta!");
        return;
    }
    
    const confirmar = confirm("⚠️ ATENÇÃO! ⚠️\n\nIsso vai apagar TODAS as reservas permanentemente.\n\nEsta ação NÃO pode ser desfeita!\n\nTem certeza?");
    if (!confirmar) return;
    
    const confirmarNovamente = prompt("Digite 'APAGAR RESERVAS' para confirmar:");
    if (confirmarNovamente !== "APAGAR RESERVAS") {
        alert("❌ Operação cancelada.");
        return;
    }
    
    try {
        const snapshot = await getDocs(collection(db, "reservas"));
        let deletadas = 0;
        
        for (const document of snapshot.docs) {
            await deleteDoc(doc(db, "reservas", document.id));
            deletadas++;
        }
        
        alert(`✅ ${deletadas} reserva(s) apagada(s) com sucesso!\n\nAs datas agora estão disponíveis novamente.`);
        
        if (typeof renderizarCalendario === 'function') {
            renderizarCalendario();
        }
        
    } catch (erro) {
        console.error("Erro:", erro);
        alert("❌ Erro ao limpar reservas: " + erro.message);
    }
}

function carregarPrecoSalvo() {
    const salvo = localStorage.getItem("lumake_preco_diaria");
    if (salvo && !isNaN(parseInt(salvo))) {
        window.PRECO_POR_DIA = parseInt(salvo);
    } else {
        window.PRECO_POR_DIA = 230;
    }
}

async function editarValorDiaria() {
    const senha = prompt("🔐 ÁREA ADMIN - EDITAR VALOR\n\nDigite a senha de administrador:");
    if (senha !== SENHA_ADMIN) {
        alert("❌ Senha incorreta!");
        return;
    }
    
    const novoValor = prompt(`💰 VALOR ATUAL: R$ ${PRECO_POR_DIA},00\n\nDigite o novo valor da diária (apenas números):\n\nExemplo: 250`);
    
    if (!novoValor) return;
    
    const novoValorNum = parseInt(novoValor);
    if (isNaN(novoValorNum) || novoValorNum < 10) {
        alert("❌ Valor inválido! Digite um número maior que 10.");
        return;
    }
    
    const confirmar = confirm(`⚠️ ALTERAR VALOR DA DIÁRIA\n\nValor atual: R$ ${PRECO_POR_DIA},00\nNovo valor: R$ ${novoValorNum},00\n\nTem certeza que deseja alterar?\n\nEsta alteração afetará todas as reservas futuras.`);
    
    if (confirmar) {
        window.PRECO_POR_DIA = novoValorNum;
        localStorage.setItem("lumake_preco_diaria", novoValorNum);
        
        const btnEditar = document.querySelector("#admin-container-completo .btn-editar-valor");
        if (btnEditar) {
            btnEditar.innerHTML = `💰 EDITAR VALOR (R$ ${novoValorNum},00)`;
        }
        
        if (typeof renderizarCalendario === 'function') {
            renderizarCalendario();
        }
        
        alert(`✅ Valor da diária alterado com sucesso!\n\nNovo valor: R$ ${novoValorNum},00`);
        
        const recarregar = confirm("Deseja recarregar o app para aplicar todas as alterações?");
        if (recarregar) {
            location.reload();
        }
    }
}// ========== NOTIFICAÇÕES ==========
let totalSugestoesAnterior = 0;
let notificacoesNaoLidas = 0;
let audioContext = null;

async function tocarSomNotificacao() {
    try {
        if (!audioContext) {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioContext.state === 'suspended') {
            await audioContext.resume();
        }
        const now = audioContext.currentTime;
        const osc1 = audioContext.createOscillator();
        const gain1 = audioContext.createGain();
        osc1.connect(gain1);
        gain1.connect(audioContext.destination);
        osc1.frequency.value = 880;
        gain1.gain.value = 0.25;
        osc1.start();
        gain1.gain.exponentialRampToValueAtTime(0.00001, now + 0.3);
        osc1.stop(now + 0.3);
        
        const osc2 = audioContext.createOscillator();
        const gain2 = audioContext.createGain();
        osc2.connect(gain2);
        gain2.connect(audioContext.destination);
        osc2.frequency.value = 660;
        gain2.gain.value = 0.2;
        osc2.start(now + 0.15);
        gain2.gain.exponentialRampToValueAtTime(0.00001, now + 0.45);
        osc2.stop(now + 0.45);
    } catch (erro) {
        console.log("Som não suportado:", erro);
    }
}

function criarIconeNotificacao() {
    const adminContainer = document.getElementById("admin-container-completo");
    if (!adminContainer) return;
    const iconeAntigo = document.getElementById("badge-notificacao");
    if (iconeAntigo) iconeAntigo.remove();
    const badge = document.createElement("div");
    badge.id = "badge-notificacao";
    badge.style.position = "absolute";
    badge.style.top = "10px";
    badge.style.right = "15px";
    badge.style.backgroundColor = "#ff0000";
    badge.style.color = "white";
    badge.style.borderRadius = "50%";
    badge.style.width = "24px";
    badge.style.height = "24px";
    badge.style.display = "none";
    badge.style.alignItems = "center";
    badge.style.justifyContent = "center";
    badge.style.fontSize = "12px";
    badge.style.fontWeight = "bold";
    badge.style.boxShadow = "0 0 10px rgba(255,0,0,0.5)";
    adminContainer.style.position = "relative";
    adminContainer.appendChild(badge);
    return badge;
}

function atualizarBadge(badge) {
    if (!badge) return;
    if (notificacoesNaoLidas > 0) {
        badge.style.display = "flex";
        badge.textContent = notificacoesNaoLidas > 99 ? "99+" : notificacoesNaoLidas;
    } else {
        badge.style.display = "none";
    }
}

async function verificarNovasSugestoesNotificacao() {
    try {
        const snapshot = await getDocs(collection(db, "sugestoes"));
        const totalAtual = snapshot.size;
        if (totalAtual > totalSugestoesAnterior && totalSugestoesAnterior !== 0) {
            const novas = totalAtual - totalSugestoesAnterior;
            notificacoesNaoLidas += novas;
            
            const badgeSugestoes = document.getElementById("badge-notificacao");
            if (badgeSugestoes) {
                if (notificacoesNaoLidas > 0) {
                    badgeSugestoes.style.display = "flex";
                    badgeSugestoes.textContent = notificacoesNaoLidas > 99 ? "99+" : notificacoesNaoLidas;
                } else {
                    badgeSugestoes.style.display = "none";
                }
            }
            
            tocarSomPersonalizado();
            mostrarToastNotificacao(novas);
        }
        totalSugestoesAnterior = totalAtual;
    } catch (erro) {
        console.error("Erro ao verificar:", erro);
    }
}

function mostrarToastNotificacao(novas) {
    const toast = document.createElement("div");
    toast.innerHTML = `
        <div style="display: flex; align-items: center; gap: 12px;">
            <div style="font-size: 28px;">💡</div>
            <div style="flex: 1;">
                <div style="font-weight: bold; font-size: 15px; color: #ffd700;">Nova Sugestão!</div>
                <div style="font-size: 12px; color: #aaa;">${novas} nova(s) sugestão(ões) recebida(s)</div>
            </div>
            <div style="font-size: 20px;">🔔</div>
        </div>
    `;
    toast.style.position = "fixed";
    toast.style.bottom = "80px";
    toast.style.left = "15px";
    toast.style.right = "15px";
    toast.style.backgroundColor = "#1a1a2e";
    toast.style.color = "#fff";
    toast.style.padding = "15px";
    toast.style.borderRadius = "12px";
    toast.style.zIndex = "10000";
    toast.style.borderLeft = "4px solid #ffd700";
    toast.style.boxShadow = "0 4px 15px rgba(0,0,0,0.4)";
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.transition = "opacity 0.5s";
        toast.style.opacity = "0";
        setTimeout(() => toast.remove(), 500);
    }, 4000);
}

function resetarNotificacoes() {
    notificacoesNaoLidas = 0;
    const badge = document.getElementById("badge-notificacao");
    if (badge) {
        badge.style.display = "none";
    }
}

if (typeof verTodasSugestoes !== 'undefined') {
    const verTodasSugestoesOriginal = verTodasSugestoes;
    window.verTodasSugestoes = async function() {
        resetarNotificacoes();
        return verTodasSugestoesOriginal();
    };
}

function iniciarMonitoramentoSugestoes() {
    setInterval(() => { verificarNovasSugestoesNotificacao(); }, 5000);
    setTimeout(() => { verificarNovasSugestoesNotificacao(); }, 2000);
}

const observerAdminNotif = setInterval(() => {
    const adminContainer = document.getElementById("admin-container-completo");
    if (adminContainer && !document.getElementById("badge-notificacao")) {
        criarIconeNotificacao();
        clearInterval(observerAdminNotif);
    }
}, 1000);// ========== SONS ==========
const SONS_DISPONIVEIS = {
    whatsapp: { nome: "WhatsApp Classic", iconePremium: "📱", descricao: "Som clássico do WhatsApp", frequencias: [880, 660, 1046], duracao: 0.5 },
    ding: { nome: "Bell Ding", iconePremium: "🔔", descricao: "Som curto e alegre", frequencias: [1568], duracao: 0.3 },
    correio: { nome: "Mail Chime", iconePremium: "✉️", descricao: "Som suave", frequencias: [880], duracao: 0.4, tipo: 'sine' },
    musical: { nome: "Melody", iconePremium: "🎼", descricao: "Melodia curta", frequencias: [523, 659, 784, 1046], duracao: 0.6 },
    bip: { nome: "Digital Bip", iconePremium: "💠", descricao: "Bip eletrônico", frequencias: [1200], duracao: 0.2 },
    triumph: { nome: "Victory", iconePremium: "👑", descricao: "Som de vitória", frequencias: [523, 659, 784], duracao: 0.5 }
};

function salvarSomEscolhido(somId) { localStorage.setItem("lumake_som_notificacao", somId); }
function carregarSomEscolhido() { return localStorage.getItem("lumake_som_notificacao") || "whatsapp"; }

let audioContextSom = null;
async function tocarSomPersonalizado() {
    const config = SONS_DISPONIVEIS[carregarSomEscolhido()];
    if (!config) return;
    try {
        if (!audioContextSom) audioContextSom = new (window.AudioContext || window.webkitAudioContext)();
        if (audioContextSom.state === 'suspended') await audioContextSom.resume();
        const now = audioContextSom.currentTime;
        config.frequencias.forEach((freq, index) => {
            const osc = audioContextSom.createOscillator();
            const gain = audioContextSom.createGain();
            osc.connect(gain);
            gain.connect(audioContextSom.destination);
            osc.frequency.value = freq;
            osc.type = config.tipo || 'sine';
            gain.gain.value = 0.2;
            const startTime = now + (index * 0.12);
            osc.start(startTime);
            gain.gain.exponentialRampToValueAtTime(0.00001, startTime + config.duracao);
            osc.stop(startTime + config.duracao);
        });
    } catch (erro) { console.log("Erro no som:", erro); }
}

async function mostrarPainelSons() {
    const senha = prompt("🔐 Senha do Admin:");
    if (senha !== SENHA_ADMIN) { alert("Senha incorreta!"); return; }
    let lista = "🎵 ESCOLHA O SOM:\n\n";
    let opcoes = [];
    let num = 1;
    for (const [id, som] of Object.entries(SONS_DISPONIVEIS)) {
        lista += `${num}. ${som.iconePremium} ${som.nome}\n`;
        opcoes.push(id);
        num++;
    }
    const escolha = prompt(lista);
    const idx = parseInt(escolha) - 1;
    if (idx >= 0 && idx < opcoes.length) {
        salvarSomEscolhido(opcoes[idx]);
        alert(`✅ Som alterado para ${SONS_DISPONIVEIS[opcoes[idx]].nome}`);
        tocarSomPersonalizado();
    }
}

async function testarSomAtual() {
    const senha = prompt("🔐 Senha do Admin:");
    if (senha !== SENHA_ADMIN) { alert("Senha incorreta!"); return; }
    tocarSomPersonalizado();
    alert("🔊 Testando som...");
}

function melhorarVisualAdmin() {
    const intervalo = setInterval(() => {
        const adminContainer = document.getElementById("admin-container-completo");
        if (adminContainer) {
            adminContainer.style.background = "linear-gradient(135deg, #0a1a12 0%, #0d2b1f 100%)";
            adminContainer.style.border = "1px solid #ffd700";
            adminContainer.style.borderRadius = "15px";
            const titulo = adminContainer.querySelector("div");
            if (titulo && titulo.textContent.includes("ADMINISTRAÇÃO")) {
                titulo.innerHTML = "👑 ADMINISTRAÇÃO";
                titulo.style.fontSize = "16px";
                titulo.style.color = "#ffd700";
            }
            clearInterval(intervalo);
        }
    }, 1000);
}// ========== SISTEMA DE RESERVAS ==========
let PRECO_POR_DIA = 230;

const precoSalvo = localStorage.getItem("lumake_preco_diaria");
if (precoSalvo && !isNaN(parseInt(precoSalvo))) {
    PRECO_POR_DIA = parseInt(precoSalvo);
}

const HORARIOS = [];
for (let h = 8; h <= 22; h++) {
    HORARIOS.push(`${h.toString().padStart(2, '0')}:00`);
    HORARIOS.push(`${h.toString().padStart(2, '0')}:30`);
}

let reservaDiasSelecionados = [];
let reservaHorarioSelecionado = null;
let diasReservadosCache = [];
let anoAtual = new Date().getFullYear();
let mesAtual = new Date().getMonth();

async function carregarDiasReservadosCache() {
    try {
        const snapshot = await getDocs(collection(db, "reservas"));
        diasReservadosCache = [];
        snapshot.forEach((doc) => {
            const data = doc.data();
            if (data.datas) diasReservadosCache.push(...data.datas);
            if (data.dataSelecionada) diasReservadosCache.push(data.dataSelecionada);
        });
        return diasReservadosCache;
    } catch (error) { return []; }
}

async function renderizarCalendario() {
    const container = document.getElementById("calendario-container");
    if (!container) return;
    
    const meses = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
    const diasSemana = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SAB"];
    
    const primeiroDia = new Date(anoAtual, mesAtual, 1);
    const diasNoMes = new Date(anoAtual, mesAtual + 1, 0).getDate();
    const diaSemanaInicio = primeiroDia.getDay();
    
    const mesTitulo = document.getElementById("mes-titulo");
    if (mesTitulo) mesTitulo.innerHTML = `${meses[mesAtual]} ${anoAtual}`;
    
    await carregarDiasReservadosCache();
    
    let html = `<div style="text-align: center; margin-bottom: 15px;">
                    <div style="font-size: 12px; color: #aaa;">💰 R$ ${PRECO_POR_DIA},00 por dia</div>
                </div>`;
    
    html += `<div style="display: grid; grid-template-columns: repeat(7, 1fr); gap: 5px; text-align: center; margin-bottom: 10px;">`;
    diasSemana.forEach(dia => {
        html += `<div style="color: #a855f7; font-size: 11px; font-weight: bold;">${dia}</div>`;
    });
    html += `</div>`;
    
    html += `<div style="display: grid; grid-template-columns: repeat(7, 1fr); gap: 5px;">`;
    
    for (let i = 0; i < diaSemanaInicio; i++) {
        html += `<div style="padding: 10px;"></div>`;
    }
    
    for (let dia = 1; dia <= diasNoMes; dia++) {
        const dataAtual = new Date(anoAtual, mesAtual, dia);
        const dataStr = `${anoAtual}-${(mesAtual+1).toString().padStart(2,'0')}-${dia.toString().padStart(2,'0')}`;
        const dataHoje = new Date();
        dataHoje.setHours(0, 0, 0, 0);
        
        let isPassado = dataAtual < dataHoje;
        let isReservado = diasReservadosCache.includes(dataStr);
        let isSelecionado = reservaDiasSelecionados.includes(dataStr);
        
        let corBg = "#1a1a2e";
        let corTexto = "#fff";
        let cursor = "pointer";
        let onClick = `selecionarDia('${dataStr}')`;
        
        if (isPassado) {
            corBg = "#2a2a2a";
            corTexto = "#555";
            cursor = "not-allowed";
            onClick = "";
        } else if (isReservado) {
            corBg = "#8b0000";
            corTexto = "#ffcccc";
            cursor = "not-allowed";
            onClick = "";
        } else if (isSelecionado) {
            corBg = "#0d2b1f";
            corTexto = "#4ade80";
        }
        
        html += `<div onclick="${onClick}" style="background: ${corBg}; padding: 10px; border-radius: 8px; text-align: center; cursor: ${cursor}; border: 1px solid ${isSelecionado ? '#4ade80' : '#333'};">`;
        html += `<div style="color: ${corTexto}; font-weight: bold;">${dia}</div>`;
        html += `</div>`;
    }
    
    html += `</div>`;
    container.innerHTML = html;
    atualizarResumo();
}

function mesAnterior() {
    mesAtual--;
    if (mesAtual < 0) {
        mesAtual = 11;
        anoAtual--;
    }
    renderizarCalendario();
}

function mesProximo() {
    mesAtual++;
    if (mesAtual > 11) {
        mesAtual = 0;
        anoAtual++;
    }
    renderizarCalendario();
}

window.selecionarDia = function(dataStr) {
    const index = reservaDiasSelecionados.indexOf(dataStr);
    if (index === -1) {
        reservaDiasSelecionados.push(dataStr);
    } else {
        reservaDiasSelecionados.splice(index, 1);
    }
    renderizarCalendario();
    renderizarHorarios();
}

function renderizarHorarios() {
    const container = document.getElementById("lista-horarios");
    if (!container) return;
    
    let html = "";
    HORARIOS.forEach(horario => {
        let isSelected = (reservaHorarioSelecionado === horario);
        html += `<button onclick="selecionarHorario('${horario}')" style="padding: 10px 15px; margin: 4px; background: ${isSelected ? '#4ade80' : '#1a1a2e'}; color: ${isSelected ? '#000' : '#fff'}; border: 1px solid ${isSelected ? '#4ade80' : '#333'}; border-radius: 8px; cursor: pointer; font-size: 13px;">${horario}</button>`;
    });
    container.innerHTML = html;
}

window.selecionarHorario = function(horario) {
    reservaHorarioSelecionado = horario;
    renderizarHorarios();
}

function atualizarResumo() {
    const total = reservaDiasSelecionados.length * PRECO_POR_DIA;
    const diasFormatados = reservaDiasSelecionados.map(data => {
        const partes = data.split("-");
        return `${partes[2]}/${partes[1]}`;
    }).join(", ");
    
    const resumoDatas = document.getElementById("resumo-datas");
    const resumoTotal = document.getElementById("resumo-total");
    
    if (resumoDatas) resumoDatas.innerHTML = diasFormatados || "Nenhuma data selecionada";
    if (resumoTotal) resumoTotal.innerHTML = `R$ ${total},00`;
}

async function confirmarReserva() {
    if (reservaDiasSelecionados.length === 0) {
        alert("❌ Selecione pelo menos uma data!");
        return;
    }
    
    if (!reservaHorarioSelecionado) {
        alert("❌ Selecione um horário!");
        return;
    }
    
    const total = reservaDiasSelecionados.length * PRECO_POR_DIA;
    const diasFormatados = reservaDiasSelecionados.map(data => {
        const partes = data.split("-");
        return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }).join(", ");
    
    const nome = prompt("👤 Digite seu nome completo:");
    if (!nome) return;
    
    const telefone = prompt("📱 Digite seu telefone (com DDD):");
    if (!telefone) return;
    
    const cidade = prompt("📍 Digite sua cidade:");
    if (!cidade) return;
    
    const endereco = prompt("🏠 Digite seu endereço completo:");
    if (!endereco) return;
    
    const confirmado = confirm(`✅ CONFIRMAR RESERVA?\n\n👤 ${nome}\n📱 ${telefone}\n📍 ${cidade}\n📅 ${diasFormatados}\n🕐 ${reservaHorarioSelecionado}\n💰 R$ ${total},00\n\nPagamento no local.`);
    
    if (confirmado) {
        await salvarReservaFinal(nome, telefone, cidade, endereco, total, diasFormatados);
    }
}

async function salvarReservaFinal(nome, telefone, cidade, endereco, total, diasFormatados) {
    try {
        const id = Date.now().toString();
        
        await setDoc(doc(db, "reservas", id), {
            id: id,
            nome: nome,
            telefone: telefone,
            cidade: cidade,
            endereco: endereco,
            datas: reservaDiasSelecionados,
            datasFormatadas: diasFormatados,
            horario: reservaHorarioSelecionado,
            quantidadeDias: reservaDiasSelecionados.length,
            valorTotal: total,
            precoPorDia: PRECO_POR_DIA,
            status: "confirmada",
            criadoEm: new Date().toISOString()
        });
        
        alert(`✅ RESERVA CONFIRMADA!\n\n👤 ${nome}\n📅 ${diasFormatados}\n🕐 ${reservaHorarioSelecionado}\n💰 R$ ${total},00\n\nPagamento no local.\n\nObrigado! 🎤`);
        
        if (typeof tocarSomPersonalizado === 'function') {
            tocarSomPersonalizado();
        }
        
        reservaDiasSelecionados = [];
        reservaHorarioSelecionado = null;
        
        renderizarCalendario();
        renderizarHorarios();
        
    } catch (erro) {
        console.error("Erro:", erro);
        alert("❌ Erro ao salvar reserva: " + erro.message);
    }
}

function initTelaReservas() {
    renderizarCalendario();
    renderizarHorarios();
    
    const btnAnterior = document.getElementById("btn-mes-anterior");
    const btnProximo = document.getElementById("btn-mes-proximo");
    const btnConfirmar = document.getElementById("btn-confirmar-reserva");
    
    if (btnAnterior) {
        const novoBtnAnterior = btnAnterior.cloneNode(true);
        btnAnterior.parentNode.replaceChild(novoBtnAnterior, btnAnterior);
        novoBtnAnterior.onclick = mesAnterior;
    }
    
    if (btnProximo) {
        const novoBtnProximo = btnProximo.cloneNode(true);
        btnProximo.parentNode.replaceChild(novoBtnProximo, btnProximo);
        novoBtnProximo.onclick = mesProximo;
    }
    
    if (btnConfirmar) {
        const novoBtnConfirmar = btnConfirmar.cloneNode(true);
        btnConfirmar.parentNode.replaceChild(novoBtnConfirmar, btnConfirmar);
        novoBtnConfirmar.onclick = confirmarReserva;
    }
}

setInterval(() => {
    const telaReservas = document.getElementById("screen-reservas");
    if (telaReservas && telaReservas.classList.contains("active")) {
        initTelaReservas();
    }
}, 1000);// ========== NOTIFICAÇÕES PARA RESERVAS ==========
let totalReservasAnterior = 0;
let notificacoesReservasNaoLidas = 0;

function atualizarBadgeReservas() {
    const badge = document.getElementById("badge-reservas-notificacao");
    if (badge) {
        if (notificacoesReservasNaoLidas > 0) {
            badge.style.display = "flex";
            badge.textContent = notificacoesReservasNaoLidas > 99 ? "99+" : notificacoesReservasNaoLidas;
        } else {
            badge.style.display = "none";
        }
    }
}

async function verificarNovasReservas() {
    if (!modoAdminAtivo) return;
    
    try {
        const snapshot = await getDocs(collection(db, "reservas"));
        const totalAtual = snapshot.size;
        
        if (totalAtual > totalReservasAnterior && totalReservasAnterior !== 0) {
            const novas = totalAtual - totalReservasAnterior;
            notificacoesReservasNaoLidas += novas;
            
            const badgeReservas = document.getElementById("badge-reservas-notificacao");
            if (badgeReservas) {
                if (notificacoesReservasNaoLidas > 0) {
                    badgeReservas.style.display = "flex";
                    badgeReservas.textContent = notificacoesReservasNaoLidas > 99 ? "99+" : notificacoesReservasNaoLidas;
                } else {
                    badgeReservas.style.display = "none";
                }
            }
            
            tocarSomPersonalizado();
            mostrarToastNotificacaoReserva(novas);
        }
        
        totalReservasAnterior = totalAtual;
        
    } catch (erro) {
        console.error("Erro ao verificar reservas:", erro);
    }
}

function mostrarToastNotificacaoReserva(novas) {
    const toast = document.createElement("div");
    toast.innerHTML = `
        <div style="display: flex; align-items: center; gap: 12px;">
            <div style="font-size: 28px;">🎤</div>
            <div style="flex: 1;">
                <div style="font-weight: bold; font-size: 15px; color: #4ade80;">Nova Reserva!</div>
                <div style="font-size: 12px; color: #aaa;">${novas} nova(s) reserva(s) recebida(s)</div>
            </div>
            <div style="font-size: 20px;">🔔</div>
        </div>
    `;
    toast.style.position = "fixed";
    toast.style.bottom = "80px";
    toast.style.left = "15px";
    toast.style.right = "15px";
    toast.style.backgroundColor = "#1a1a2e";
    toast.style.color = "#fff";
    toast.style.padding = "15px";
    toast.style.borderRadius = "12px";
    toast.style.zIndex = "10000";
    toast.style.borderLeft = "4px solid #4ade80";
    toast.style.boxShadow = "0 4px 15px rgba(0,0,0,0.4)";
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.transition = "opacity 0.5s";
        toast.style.opacity = "0";
        setTimeout(() => toast.remove(), 500);
    }, 4000);
}

function resetarNotificacoesReservas() {
    notificacoesReservasNaoLidas = 0;
    const badge = document.getElementById("badge-reservas-notificacao");
    if (badge) {
        badge.style.display = "none";
    }
}

function iniciarMonitoramentoReservas() {
    setInterval(() => { verificarNovasReservas(); }, 5000);
    setTimeout(() => { verificarNovasReservas(); }, 2000);
    console.log("✅ Monitoramento de reservas iniciado!");
}

async function verReservasAdmin() {
    const senha = prompt("🔐 Senha do Administrador:");
    if (senha !== SENHA_ADMIN) {
        alert("❌ Senha incorreta!");
        return;
    }
    
    notificacoesReservasNaoLidas = 0;
    const badgeReservas = document.getElementById("badge-reservas-notificacao");
    if (badgeReservas) {
        badgeReservas.style.display = "none";
    }
    
    try {
        const snapshot = await getDocs(collection(db, "reservas"));
        
        if (snapshot.empty) {
            alert("📭 Nenhuma reserva encontrada.");
            return;
        }
        
        let lista = "═══════════════════════════════════\n";
        lista += "        🎤 RESERVAS - LUMAKÊ\n";
        lista += "═══════════════════════════════════\n\n";
        
        let numero = 1;
        snapshot.forEach((doc) => {
            const r = doc.data();
            lista += `${numero}. 👤 ${r.nome}\n`;
            lista += `   📱 ${r.telefone}\n`;
            lista += `   📍 ${r.cidade}\n`;
            lista += `   📅 ${r.datasFormatadas || r.dataSelecionada || r.dataReserva}\n`;
            lista += `   🕐 ${r.horario || "20:00"}\n`;
            lista += `   📆 ${r.quantidadeDias || 1} dia(s)\n`;
            lista += `   💰 R$ ${r.valorTotal},00\n`;
            lista += "   ───────────────────────────\n";
            numero++;
        });
        
        lista += "═══════════════════════════════════";
        alert(lista);
        
    } catch (erro) {
        console.error("Erro:", erro);
        alert("❌ Erro ao carregar reservas: " + erro.message);
    }
}// ========== CARREGAR NOTIFICAÇÕES INICIAIS ==========
async function carregarNotificacoesIniciais() {
    try {
        const snapshotReservas = await getDocs(collection(db, "reservas"));
        totalReservasAnterior = snapshotReservas.size;
        notificacoesReservasNaoLidas = 0;
        
        const snapshotSugestoes = await getDocs(collection(db, "sugestoes"));
        totalSugestoesAnterior = snapshotSugestoes.size;
        notificacoesNaoLidas = 0;
        
        const badgeReservas = document.getElementById("badge-reservas-notificacao");
        if (badgeReservas) badgeReservas.style.display = "none";
        
        const badgeSugestoes = document.getElementById("badge-notificacao");
        if (badgeSugestoes) badgeSugestoes.style.display = "none";
        
    } catch (erro) {
        console.error("Erro ao carregar notificações iniciais:", erro);
    }
}

// ========== ADICIONAR BOTÃO ADMIN ==========
function adicionarBotaoAdmin() {
    const intervalo = setInterval(() => {
        const screenSobre = document.getElementById("screen-sobre");
        if (screenSobre && !document.getElementById("admin-container-completo")) {
            
            const adminContainer = document.createElement("div");
            adminContainer.id = "admin-container-completo";
            adminContainer.style.cssText = `
                background: linear-gradient(135deg, #0a0a1a 0%, #12122a 100%);
                border: none;
                border-radius: 24px;
                padding: 24px 20px;
                margin: 20px auto;
                max-width: 400px;
                box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4);
                position: relative;
                overflow: hidden;
                text-align: center;
            `;
            
            const brilhoTopo = document.createElement("div");
            brilhoTopo.style.cssText = `
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                height: 3px;
                background: linear-gradient(90deg, #9b59b6, #4ade80, #9b59b6);
                background-size: 200% 100%;
                animation: brilhoTopo 3s ease infinite;
            `;
            adminContainer.appendChild(brilhoTopo);
            
            const tituloAdmin = document.createElement("div");
            tituloAdmin.innerHTML = "👑 ADMINISTRAÇÃO";
            tituloAdmin.style.cssText = `
                font-size: 20px;
                font-weight: 800;
                background: linear-gradient(135deg, #ffd700, #ffaa00);
                -webkit-background-clip: text;
                background-clip: text;
                color: transparent;
                margin-bottom: 8px;
                letter-spacing: 2px;
                text-align: center;
            `;
            adminContainer.appendChild(tituloAdmin);
            
            const linhaDecorativa = document.createElement("div");
            linhaDecorativa.style.cssText = `
                width: 80px;
                height: 3px;
                background: linear-gradient(90deg, #9b59b6, #4ade80);
                border-radius: 3px;
                margin: 12px auto 20px auto;
            `;
            adminContainer.appendChild(linhaDecorativa);
            
            const subtitulo = document.createElement("div");
            subtitulo.innerHTML = "Painel de Controle";
            subtitulo.style.cssText = `
                font-size: 12px;
                color: #8888aa;
                text-align: center;
                margin-bottom: 24px;
                letter-spacing: 1px;
            `;
            adminContainer.appendChild(subtitulo);
            
            // SEÇÃO RESERVAS
            const secaoReservas = document.createElement("div");
            secaoReservas.style.marginBottom = "20px";
            
            const tituloReservas = document.createElement("div");
            tituloReservas.innerHTML = "📅 RESERVAS";
            tituloReservas.style.cssText = `
                font-size: 11px;
                font-weight: 600;
                color: #bb86fc;
                text-transform: uppercase;
                letter-spacing: 2px;
                margin-bottom: 12px;
                text-align: left;
            `;
            secaoReservas.appendChild(tituloReservas);
            
            const btnVerReservas = document.createElement("button");
            btnVerReservas.innerHTML = "📋 VER RESERVAS";
            btnVerReservas.style.cssText = `
                width: 100%;
                padding: 14px 18px;
                margin-bottom: 10px;
                border: none;
                border-radius: 14px;
                font-weight: 600;
                font-size: 14px;
                cursor: pointer;
                text-align: left;
                background: linear-gradient(135deg, #2a1a3d, #3a2a5d);
                color: #bb86fc;
                transition: all 0.3s ease;
            `;
            btnVerReservas.onclick = verReservasAdmin;
            secaoReservas.appendChild(btnVerReservas);
            
            const badgeReservas = document.createElement("div");
            badgeReservas.id = "badge-reservas-notificacao";
            badgeReservas.style.cssText = `
                position: absolute;
                top: 10px;
                right: 15px;
                background: linear-gradient(135deg, #ff0000, #ff4444);
                color: white;
                border-radius: 50%;
                width: 24px;
                height: 24px;
                display: none;
                align-items: center;
                justify-content: center;
                font-size: 12px;
                font-weight: bold;
                box-shadow: 0 0 10px rgba(255,0,0,0.5);
                animation: pulse 1.5s ease infinite;
            `;
            btnVerReservas.style.position = "relative";
            btnVerReservas.appendChild(badgeReservas);
            
            const btnLimparReservas = document.createElement("button");
            btnLimparReservas.innerHTML = "🗑️ LIMPAR TODAS RESERVAS";
            btnLimparReservas.style.cssText = `
                width: 100%;
                padding: 14px 18px;
                margin-bottom: 10px;
                border: none;
                border-radius: 14px;
                font-weight: 600;
                font-size: 14px;
                cursor: pointer;
                text-align: left;
                background: linear-gradient(135deg, #4a1a1a, #6a2a2a);
                color: #ff8888;
                transition: all 0.3s ease;
            `;
            btnLimparReservas.onclick = limparTodasReservas;
            secaoReservas.appendChild(btnLimparReservas);
            
            const btnEditarValor = document.createElement("button");
            btnEditarValor.className = "btn-editar-valor";
            btnEditarValor.innerHTML = `💰 EDITAR VALOR (R$ ${PRECO_POR_DIA},00)`;
            btnEditarValor.style.cssText = `
                width: 100%;
                padding: 14px 18px;
                margin-bottom: 10px;
                border: none;
                border-radius: 14px;
                font-weight: 600;
                font-size: 14px;
                cursor: pointer;
                text-align: left;
                background: linear-gradient(135deg, #1a2a3d, #2a3a4d);
                color: #ffd700;
                transition: all 0.3s ease;
            `;
            btnEditarValor.onclick = editarValorDiaria;
            secaoReservas.appendChild(btnEditarValor);
            
            adminContainer.appendChild(secaoReservas);
            
            const btnDesativarAdmin = document.createElement("button");
            btnDesativarAdmin.innerHTML = "🔒 DESATIVAR MODO ADMIN";
            btnDesativarAdmin.style.cssText = `
                width: 100%;
                padding: 14px 18px;
                margin-bottom: 10px;
                border: none;
                border-radius: 14px;
                font-weight: 600;
                font-size: 14px;
                cursor: pointer;
                text-align: left;
                background: linear-gradient(135deg, #4a1a1a, #6a2a2a);
                color: #ff8888;
                transition: all 0.3s ease;
            `;
            btnDesativarAdmin.onclick = desativarFuncoesAdmin;
            adminContainer.appendChild(btnDesativarAdmin);
            
            // SEÇÃO SUGESTÕES
            const secaoSugestoes = document.createElement("div");
            secaoSugestoes.style.marginBottom = "20px";
            
            const tituloSugestoes = document.createElement("div");
            tituloSugestoes.innerHTML = "💡 SUGESTÕES";
            tituloSugestoes.style.cssText = `
                font-size: 11px;
                font-weight: 600;
                color: #4ade80;
                text-transform: uppercase;
                letter-spacing: 2px;
                margin-bottom: 12px;
                text-align: left;
            `;
            secaoSugestoes.appendChild(tituloSugestoes);
            
            const btnVerSugestoes = document.createElement("button");
            btnVerSugestoes.innerHTML = "📋 VER SUGESTÕES";
            btnVerSugestoes.style.cssText = `
                width: 100%;
                padding: 14px 18px;
                margin-bottom: 10px;
                border: none;
                border-radius: 14px;
                font-weight: 600;
                font-size: 14px;
                cursor: pointer;
                text-align: left;
                background: linear-gradient(135deg, #0d2b1f, #1a4a35);
                color: #4ade80;
                transition: all 0.3s ease;
            `;
            btnVerSugestoes.onclick = verTodasSugestoes;
            secaoSugestoes.appendChild(btnVerSugestoes);
            
            const badgeSugestoes = document.createElement("div");
            badgeSugestoes.id = "badge-notificacao";
            badgeSugestoes.style.cssText = `
                position: absolute;
                top: 10px;
                right: 15px;
                background: linear-gradient(135deg, #ff0000, #ff4444);
                color: white;
                border-radius: 50%;
                width: 24px;
                height: 24px;
                display: none;
                align-items: center;
                justify-content: center;
                font-size: 12px;
                font-weight: bold;
                box-shadow: 0 0 10px rgba(255,0,0,0.5);
                animation: pulse 1.5s ease infinite;
            `;
            btnVerSugestoes.style.position = "relative";
            btnVerSugestoes.appendChild(badgeSugestoes);
            
            const btnExcluirSugestao = document.createElement("button");
            btnExcluirSugestao.innerHTML = "🗑️ EXCLUIR SUGESTÃO";
            btnExcluirSugestao.style.cssText = `
                width: 100%;
                padding: 14px 18px;
                margin-bottom: 10px;
                border: none;
                border-radius: 14px;
                font-weight: 600;
                font-size: 14px;
                cursor: pointer;
                text-align: left;
                background: linear-gradient(135deg, #3d1a1a, #5a2a2a);
                color: #ff6b6b;
                transition: all 0.3s ease;
            `;
            btnExcluirSugestao.onclick = excluirSugestaoEspecifica;
            secaoSugestoes.appendChild(btnExcluirSugestao);
            
            const btnLimparTodas = document.createElement("button");
            btnLimparTodas.innerHTML = "⚠️ LIMPAR TODAS";
            btnLimparTodas.style.cssText = `
                width: 100%;
                padding: 14px 18px;
                margin-bottom: 10px;
                border: none;
                border-radius: 14px;
                font-weight: 600;
                font-size: 14px;
                cursor: pointer;
                text-align: left;
                background: linear-gradient(135deg, #1a1a1a, #2a2a2a);
                color: #ffaa00;
                transition: all 0.3s ease;
            `;
            btnLimparTodas.onclick = limparTodasSugestoes;
            secaoSugestoes.appendChild(btnLimparTodas);
            
            adminContainer.appendChild(secaoSugestoes);
            
            // SEÇÃO CONFIGURAÇÃO DE SOM
            const secaoSom = document.createElement("div");
            secaoSom.style.marginTop = "10px";
            
            const tituloSom = document.createElement("div");
            tituloSom.innerHTML = "🎵 CONFIGURAÇÃO DE SOM";
            tituloSom.style.cssText = `
                font-size: 11px;
                font-weight: 600;
                color: #9b59b6;
                text-transform: uppercase;
                letter-spacing: 2px;
                margin-bottom: 12px;
                text-align: left;
            `;
            secaoSom.appendChild(tituloSom);
            
            const btnEscolherSom = document.createElement("button");
            btnEscolherSom.innerHTML = "🎵 ESCOLHER SOM";
            btnEscolherSom.style.cssText = `
                width: 100%;
                padding: 14px 18px;
                margin-bottom: 10px;
                border: none;
                border-radius: 14px;
                font-weight: 600;
                font-size: 14px;
                cursor: pointer;
                text-align: left;
                background: linear-gradient(135deg, #1e3a2f, #2a5a45);
                color: #4ade80;
                transition: all 0.3s ease;
            `;
            btnEscolherSom.onclick = mostrarPainelSons;
            secaoSom.appendChild(btnEscolherSom);
            
            const btnTestarSom = document.createElement("button");
            btnTestarSom.innerHTML = "🔊 TESTAR SOM ATUAL";
            btnTestarSom.style.cssText = `
                width: 100%;
                padding: 14px 18px;
                border: none;
                border-radius: 14px;
                font-weight: 600;
                font-size: 14px;
                cursor: pointer;
                text-align: left;
                background: linear-gradient(135deg, #2a1a3d, #3a2a5d);
                color: #bb86fc;
                transition: all 0.3s ease;
            `;
            btnTestarSom.onclick = testarSomAtual;
            secaoSom.appendChild(btnTestarSom);
            
            adminContainer.appendChild(secaoSom);
            
            if (!document.querySelector('#admin-keyframes')) {
                const style = document.createElement('style');
                style.id = 'admin-keyframes';
                style.textContent = `
                    @keyframes brilhoTopo {
                        0% { background-position: 0% 50%; }
                        50% { background-position: 100% 50%; }
                        100% { background-position: 0% 50%; }
                    }
                    @keyframes pulse {
                        0% { transform: scale(1); opacity: 1; }
                        50% { transform: scale(1.15); opacity: 0.9; }
                        100% { transform: scale(1); opacity: 1; }
                    }
                    @keyframes slideUp {
                        from { transform: translateY(100px); opacity: 0; }
                        to { transform: translateY(0); opacity: 1; }
                    }
                `;
                document.head.appendChild(style);
            }
            
            screenSobre.appendChild(adminContainer);
            clearInterval(intervalo);
        }
    }, 1000);
}

// ========== INICIALIZAR APP ==========
setTimeout(() => { 
    iniciarMonitoramentoSugestoes(); 
    iniciarMonitoramentoReservas();
    melhorarVisualAdmin(); 
}, 3000);

async function iniciarApp() {
    console.log("🚀 Iniciando Lumakê...");
    
    // PRÉ-CARREGAMENTO RÁPIDO
    if (preCarregarCache()) {
        atualizarEstatisticas();
        renderizarCatalogo();
        renderizarFavoritas();
        renderizarBarraLetras();
    }
    
    verificarAdminSalvo();
    carregarPrecoSalvo();
    await carregarNotificacoesIniciais();
    await carregarMusicasDaPlanilha();
    carregarFavoritos();
    renderizarBarraLetras();
    initNavegacao();
    initPesquisa();
    initWhatsApp();
    initInstagram();
    initMonitorConexao();
    
    const btnSugestao = document.getElementById("enviar-sugestao");
    if (btnSugestao) btnSugestao.onclick = window.enviarNovaSugestao;
    
    iniciarMonitoramentoSugestoes();
    
    iniciarGestoSecreto();
    iniciarGestoSecretoAlternativo();
    
    console.log("✅ App iniciado - Modo offline: " + (!temInternet() ? "ATIVO" : "desativado"));
}

iniciarApp();