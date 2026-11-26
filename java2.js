// Variables globales
let isPlaying = false;          // la música está sonando
let musicStarted = false;       // ya pasó el segundo 5 del video
let musicUnlocked = false;      // el audio quedó habilitado con el toque (iOS)
let currentSlide = 0;
const totalSlides = 6;
let carouselTimer = null;

// La música arranca al tocar el sello, junto con el video.
// (Se le quitaron los 8 s de silencio del inicio a musica.mp3)

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    initializeCountdown();
    initializeCarousel();
    initializeIntro();
    initializeMusicControls();
    initializeParallax();
    initializeGuestGreeting();
    initializeRsvp();
    initializeLayers(); // después del saludo: depende de si la sección de invitados se muestra
});

// Sección de saludo personalizado por invitado/familia, leída desde la URL.
// Formatos soportados:
//   ?invitados=Juan Arias,Yerianny Arias,Valery Arias
//   ?familia=Arias
// Muestra un badge con el total, título "Invitados", el número de
// acompañantes (si aplica) y cada nombre como fila con colores intercalados
// de la paleta dorada del sitio, ciclando si hay más de 4 nombres.
function initializeGuestGreeting() {
    const params = new URLSearchParams(window.location.search);
    const invitadosParam = params.get('invitados');
    const familiaParam = params.get('familia');
    // ?acomp=N : acompañantes sin nombre (ej. ?invitados=José&acomp=1)
    const acomp = Math.max(0, Math.min(20, parseInt(params.get('acomp'), 10) || 0));

    const section = document.getElementById('guestSection');
    const badge = document.getElementById('guestBadge');
    const subtitle = document.getElementById('guestSubtitle');
    const greeting = document.getElementById('guestGreeting');
    if (!section || !badge || !subtitle || !greeting) return;

    let names = [];

    if (invitadosParam) {
        // URLSearchParams ya decodifica: un segundo decodeURIComponent rompía
        // la página si un nombre traía el signo %
        names = invitadosParam.split(',').map(n => n.trim()).filter(Boolean);
    } else if (familiaParam) {
        names = [`Familia ${familiaParam.trim()}`];
    }

    // Modo formal: ?para=Cor. Pil. Juan Pérez, FARD, & esposa
    // Se muestra tal cual (no se divide por comas) y se calcula cuántas
    // personas incluye la invitación (o se fuerza con &n=).
    const para = (params.get('para') || '').trim();
    if (para) {
        const n = guestCount(para, params.get('n'));
        badge.textContent = n;
        // "Cor. Pil. Juan Pérez, FARD, & esposa" -> "Cor. Pil. Juan Pérez, FARD" + "+ esposa"
        const m = para.match(/^(.*?)[\s,]*(?:&|\by\b)\s*(esposa|esposo|acompañante)\s*$/i);
        const main = m ? m[1] : para;
        const extra = m ? m[2].toLowerCase() : '';
        let sub = '';
        if (extra === 'acompañante') sub = '(1 acompañante)';
        else if (extra) sub = `(con su ${extra})`;
        else if (n > 1) sub = `(${n} personas)`;
        subtitle.textContent = sub;
        subtitle.style.display = sub ? 'block' : 'none';
        greeting.innerHTML = '';
        // Cada persona en su recuadro: "Sres. Ana & Luis Pérez" -> "Ana" | "Luis Pérez"
        let people = [main];
        if (!extra) {
            const parts = main.split(/\s+(?:&|y)\s+/);
            if (parts.length > 1) {
                people = parts.map(t => t.trim()).filter(Boolean);
                // "Sres." es de la pareja: se quita del primer nombre
                people[0] = people[0].replace(/^Sres\.?\s+/i, '');
            }
        }
        people.forEach((name, idx) => {
            const nameSpan = document.createElement('span');
            nameSpan.className = `guest-name guest-formal color-${(idx % 4) + 1}`;
            nameSpan.textContent = name;
            greeting.appendChild(nameSpan);
        });
        if (extra) {
            const plus = document.createElement('span');
            plus.className = 'guest-name guest-plus color-2';
            plus.textContent = extra === 'acompañante' ? '+ 1 acompañante' : `+ ${extra}`;
            greeting.appendChild(plus);
        }
        section.style.display = 'block';
        return;
    }

    if (names.length === 0) return;

    // Badge con el total de invitados
    badge.textContent = names.length + acomp;

    // Subtítulo de acompañantes: solo tiene sentido cuando hay más de un
    // nombre individual (no aplica al formato "Familia X")
    const companions = (invitadosParam ? names.length - 1 : 0) + acomp;
    if (companions > 0) {
        subtitle.textContent = `(${companions} acompañante${companions > 1 ? 's' : ''})`;
        subtitle.style.display = 'block';
    } else {
        subtitle.style.display = 'none';
    }

    // Limpiar contenido previo
    greeting.innerHTML = '';

    names.forEach((name, index) => {
        const nameSpan = document.createElement('span');
        const colorIndex = (index % 4) + 1;
        nameSpan.className = `guest-name color-${colorIndex}`;
        nameSpan.textContent = name;
        greeting.appendChild(nameSpan);
    });

    if (acomp > 0) {
        const extra = document.createElement('span');
        extra.className = `guest-name guest-plus color-${(names.length % 4) + 1}`;
        extra.textContent = `+ ${acomp} acompañante${acomp > 1 ? 's' : ''}`;
        greeting.appendChild(extra);
    }

    section.style.display = 'block';
}

// Personas que incluye una invitación formal: 2 si es pareja
// ("& esposa", "& acompañante", "Sres.", "Ana & Luis", "Ana y Luis"), si no 1.
function guestCount(text, forced) {
    const f = parseInt(forced, 10);
    if (f > 0 && f < 50) return f;
    return /(&|\by\b|\besposa\b|\besposo\b|acompañante|^sres\.)/i.test(text) ? 2 : 1;
}

// Capas alternadas: a las secciones visibles (sin contar el footer) les
// asigna arriba / abajo / arriba... La primera siempre va arriba para
// montarse sobre la portada.
function initializeLayers() {
    const layers = Array.from(document.querySelectorAll('.layers > .layer:not(.footer)'))
        .filter(el => getComputedStyle(el).display !== 'none');
    layers.forEach((el, i) => {
        el.classList.remove('layer--up', 'layer--down', 'layer--last');
        el.classList.add(i % 2 === 0 ? 'layer--up' : 'layer--down');
        if (i === layers.length - 1) el.classList.add('layer--last');
    });
    const footer = document.querySelector('.layers > .footer');
    if (footer) {
        const lastIsUp = layers.length % 2 === 1;
        footer.classList.toggle('layer--after-up', lastIsUp);
        // Si la última es hundida, el footer se eleva con ola propia y
        // esa última sección conserva su sombra inferior
        footer.classList.toggle('footer--raised', !lastIsUp);
        if (!lastIsUp && layers.length) layers[layers.length - 1].classList.remove('layer--last');
    }
}

// =========================================================
// Intro: sobre animado
// - Se toca para abrir (el toque es el gesto que permite sonido en iOS/Android)
// - En el segundo 5 del video arranca la música
// - Al terminar el video entra directo a la invitación con una transición
// =========================================================
function initializeIntro() {
    const intro = document.getElementById('intro');
    const video = document.getElementById('introVideo');
    if (!intro || !video) return;

    let started = false;
    let finished = false;

    const start = () => {
        if (started) return;
        started = true;
        intro.classList.add('is-playing');
        intro.setAttribute('aria-label', 'Abriendo la invitación');

        // La música arranca con el toque, junto con el video
        // (dentro del gesto, requisito de iOS Safari). El video va sin
        // sonido propio para que no se mezcle con la canción.
        startMusic();

        video.muted = true;
        const p = video.play();
        if (p && p.catch) p.catch(() => finish());
    };

    const finish = () => {
        if (finished) return;
        finished = true;
        startMusic(); // por si el navegador no la dejó sonar al tocar
        revealInvitation();
    };

    intro.addEventListener('click', start);
    intro.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); start(); }
    });

    video.addEventListener('ended', finish);
    video.addEventListener('error', () => { if (started) finish(); });

    // Seguro: si el video se queda trabado, entrar igual
    video.addEventListener('playing', () => {
        const ms = ((video.duration || 8) - video.currentTime + 2.5) * 1000;
        clearTimeout(video._safety);
        video._safety = setTimeout(finish, ms);
    });
}

// Transición elegante: el destello final del video se convierte en un velo de
// luz cálida con destellos dorados, y la portada "se revela" desde la luz.
function revealInvitation() {
    const body = document.body;
    window.scrollTo(0, 0);
    body.classList.remove('intro-active');
    // forzar reflow para que la animación arranque limpia
    void body.offsetWidth;
    body.classList.add('is-revealing');
    playSparkles(3200);

    const musicPlayer = document.getElementById('musicPlayer');
    setTimeout(() => {
        musicPlayer.style.display = 'block';
        musicPlayer.classList.add('is-visible');
    }, 2400);

    setTimeout(() => {
        body.classList.add('intro-done');
        const video = document.getElementById('introVideo');
        if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
    }, 3600);
}

// Destellos dorados que flotan durante la transición (canvas liviano)
function playSparkles(duration) {
    const canvas = document.getElementById('introSparkles');
    if (!canvas || !canvas.getContext) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    const count = Math.round(Math.min(70, Math.max(35, (w * h) / 12000)));
    const parts = Array.from({ length: count }, () => {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.25 + Math.random() * 1.1;
        return {
            x: w / 2 + (Math.random() - 0.5) * w * 0.35,
            y: h * 0.46 + (Math.random() - 0.5) * h * 0.25,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.5,
            r: 0.8 + Math.random() * 2.2,
            delay: Math.random() * 600,
            life: 1400 + Math.random() * 1600,
            hue: 38 + Math.random() * 10
        };
    });

    const t0 = performance.now();
    const frame = (now) => {
        const t = now - t0;
        ctx.clearRect(0, 0, w, h);
        parts.forEach(p => {
            const age = t - p.delay;
            if (age < 0 || age > p.life) return;
            const k = age / p.life;
            const alpha = Math.sin(Math.PI * k) * 0.9;
            const x = p.x + p.vx * age * 0.06;
            const y = p.y + p.vy * age * 0.06;
            const glow = ctx.createRadialGradient(x, y, 0, x, y, p.r * 4);
            glow.addColorStop(0, `hsla(${p.hue}, 80%, 85%, ${alpha})`);
            glow.addColorStop(0.4, `hsla(${p.hue}, 70%, 60%, ${alpha * 0.45})`);
            glow.addColorStop(1, `hsla(${p.hue}, 70%, 55%, 0)`);
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(x, y, p.r * 4, 0, Math.PI * 2);
            ctx.fill();
        });
        if (t < duration) requestAnimationFrame(frame);
        else ctx.clearRect(0, 0, w, h);
    };
    requestAnimationFrame(frame);
}

// =========================================================
// Música (archivo propio, ya no YouTube)
// =========================================================
function getMusic() { return document.getElementById('bgMusic'); }

// Se llama dentro del toque: deja el audio "autorizado" para que luego,
// en el segundo 5, pueda sonar sin otro toque (iOS lo exige).
function unlockMusic() {
    const music = getMusic();
    if (!music || musicUnlocked) return;
    musicUnlocked = true;
    music.muted = true;
    const p = music.play();
    if (p && p.then) {
        p.then(() => { if (!musicStarted) { music.pause(); music.currentTime = 0; } })
         .catch(() => {});
    }
}

function startMusic() {
    const music = getMusic();
    if (!music || musicStarted) return;
    musicStarted = true;
    music.currentTime = 0;
    music.muted = false;
    fadeInVolume(music, 900);
    const p = music.play();
    isPlaying = true;
    updateMusicIcon();
    if (p && p.catch) {
        p.catch(() => {
            // El navegador no dejó sonar: el botón queda en pausa y el
            // invitado la activa con un toque.
            isPlaying = false;
            updateMusicIcon();
        });
    }
}

// Subida de volumen suave (en iPhone el volumen lo maneja el sistema y se ignora)
function fadeInVolume(el, ms) {
    try {
        el.volume = 0;
        const t0 = performance.now();
        const step = (now) => {
            const k = Math.min(1, (now - t0) / ms);
            el.volume = k;
            if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    } catch (e) { /* sin control de volumen */ }
}

function initializeMusicControls() {
    const music = getMusic();
    const toggle = document.getElementById('musicToggle');
    if (!music || !toggle) return;

    toggle.addEventListener('click', toggleMusic);
    music.addEventListener('play', () => { if (!music.muted) { isPlaying = true; updateMusicIcon(); } });
    music.addEventListener('pause', () => { isPlaying = false; updateMusicIcon(); });

    // Pausar si el invitado sale de la página y retomar al volver
    let resumeOnReturn = false;
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            resumeOnReturn = isPlaying;
            if (isPlaying) music.pause();
        } else if (resumeOnReturn) {
            music.play().catch(() => {});
        }
    });
}

function toggleMusic() {
    const music = getMusic();
    if (!music) return;
    if (isPlaying) {
        music.pause();
    } else {
        musicStarted = true;
        music.muted = false;
        music.volume = 1;
        music.play().catch(() => {});
    }
}

function updateMusicIcon() {
    const volumeIcon = document.getElementById('volumeIcon');
    
    if (isPlaying) {
        volumeIcon.innerHTML = `
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.08"></path>
        `;
    } else {
        volumeIcon.innerHTML = `
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
            <line x1="23" y1="9" x2="17" y2="15"></line>
            <line x1="17" y1="9" x2="23" y2="15"></line>
        `;
    }
}

// Countdown
function initializeCountdown() {
    const targetDate = new Date('2026-12-27T18:00:00-04:00').getTime(); // hora de República Dominicana
    
    function updateCountdown() {
        const now = new Date().getTime();
        const difference = targetDate - now;
        
        if (difference > 0) {
            const days = Math.floor(difference / (1000 * 60 * 60 * 24));
            const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((difference % (1000 * 60)) / 1000);
            
            document.getElementById('days').textContent = days.toString().padStart(2, '0');
            document.getElementById('hours').textContent = hours.toString().padStart(2, '0');
            document.getElementById('minutes').textContent = minutes.toString().padStart(2, '0');
            document.getElementById('seconds').textContent = seconds.toString().padStart(2, '0');
        } else {
            document.getElementById('days').textContent = '00';
            document.getElementById('hours').textContent = '00';
            document.getElementById('minutes').textContent = '00';
            document.getElementById('seconds').textContent = '00';
        }
    }
    
    updateCountdown();
    setInterval(updateCountdown, 1000);
}

// Carrusel
function initializeCarousel() {
    const track = document.getElementById('carouselTrack');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const currentSlideElement = document.getElementById('currentSlide');
    const totalSlidesElement = document.getElementById('totalSlides');
    
    totalSlidesElement.textContent = totalSlides;
    updateSlideCounter();
    
    prevBtn.addEventListener('click', () => {
        if (currentSlide > 0) {
            currentSlide--;
        } else {
            currentSlide = totalSlides - 1;
        }
        updateCarousel();
        startCarouselAutoplay();
    });
    
    nextBtn.addEventListener('click', () => {
        if (currentSlide < totalSlides - 1) {
            currentSlide++;
        } else {
            currentSlide = 0;
        }
        updateCarousel();
        startCarouselAutoplay();
    });
    
    // Deslizar con el dedo en el celular
    const trackContainer = track.parentElement;
    let touchX = null;
    trackContainer.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
    trackContainer.addEventListener('touchend', (e) => {
        if (touchX === null) return;
        const dx = e.changedTouches[0].clientX - touchX;
        touchX = null;
        if (Math.abs(dx) < 40) return;
        (dx < 0 ? nextBtn : prevBtn).click();
    });

    startCarouselAutoplay();
}

// Auto-play del carrusel (se reinicia cuando el invitado cambia de foto,
// para que no salte justo después de tocar una flecha)
function startCarouselAutoplay() {
    clearInterval(carouselTimer);
    carouselTimer = setInterval(() => {
        currentSlide = (currentSlide + 1) % totalSlides;
        updateCarousel();
    }, 4000);
}

function updateCarousel() {
    const track = document.getElementById('carouselTrack');
    const translateX = -currentSlide * 100;
    track.style.transform = `translateX(${translateX}%)`;
    updateSlideCounter();
}

function updateSlideCounter() {
    const currentSlideElement = document.getElementById('currentSlide');
    currentSlideElement.textContent = currentSlide + 1;
}

// Parallax en la portada (mueve la capa de fondo al hacer scroll)
function initializeParallax() {
    const heroLayer = document.querySelector('.hero .hero-bg');
    if (!heroLayer) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    let lastScrollY = window.scrollY || window.pageYOffset;
    let ticking = false;

    const computeSpeed = () => (window.innerWidth <= 768 ? 0.65 : 0.5);

    const render = () => {
        if (prefersReducedMotion.matches) {
            heroLayer.style.transform = 'translate3d(0,0,0)';
        } else {
            const speed = computeSpeed();
            // Tope: nunca desplazar más que el colchón real de la capa (60px fijos,
            // igual al valor definido en CSS), para que no se despegue del contenedor
            // y deje un hueco vacío, sin necesidad de sobredimensionar la imagen.
            const BUFFER_PX = 60;
            let translateY = lastScrollY * speed;
            translateY = Math.max(0, Math.min(BUFFER_PX, translateY));
            heroLayer.style.transform = `translate3d(0, ${Math.round(translateY)}px, 0)`;
        }
        ticking = false;
    };

    const onScroll = () => {
        lastScrollY = window.scrollY || window.pageYOffset;
        if (!ticking) {
            window.requestAnimationFrame(render);
            ticking = true;
        }
    };

    render();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', render);
}

// Funciones de los botones
// Nota: esta es una plantilla de ejemplo. Los botones de "¿Cómo llegar?",
// "Subir foto", "Ver más" (regalo) y "Confirmar asistencia" se dejaron sin
// enlace a propósito (sin onclick en el HTML); cuando se use con datos
// reales, cada uno debe apuntar a su Google Maps, carpeta de Drive,
// método de regalo y Google Form correspondientes.

function showDressCode() {
    showToast("Código de vestimenta", "Elegante sport. Colores cálidos, tierra, neutros y champán son bienvenidos.");
}

function showTips() {
    showToast("Tips y notas", "Celebración solo para adultos, no se permiten niños. La ceremonia comienza puntual a las 6:00 p. m.; te recomendamos llegar 15 minutos antes.");
}

// Confirmación por WhatsApp con mensaje listo. Si el link trae
// ?invitados= o ?familia=, el mensaje incluye los nombres.
const RSVP_PHONE = '18099831788';
function initializeRsvp() {
    const btn = document.getElementById('rsvpBtn');
    if (!btn) return;
    const params = new URLSearchParams(window.location.search);
    const inv = (params.get('invitados') || '').split(',').map(n => n.trim()).filter(Boolean);
    const fam = (params.get('familia') || '').trim();
    let quien = '';
    if (inv.length === 1) quien = ` Soy ${inv[0]}.`;
    else if (inv.length > 1) quien = ` Somos ${inv.slice(0, -1).join(', ')} y ${inv[inv.length - 1]}.`;
    else if (fam) quien = ` Somos la familia ${fam}.`;
    const acomp = Math.max(0, Math.min(20, parseInt(params.get('acomp'), 10) || 0));
    if (acomp > 0 && inv.length) quien += ` Asistiré con ${acomp} acompañante${acomp > 1 ? 's' : ''}.`.replace('Asistiré', inv.length > 1 ? 'Asistiremos' : 'Asistiré');
    const para = (params.get('para') || '').trim();
    if (para) {
        const n = guestCount(para, params.get('n'));
        const m = `¡Hola! ${n > 1 ? 'Confirmamos nuestra' : 'Confirmo mi'} asistencia a la boda de Shary Annette y Bernie Rafael el 27 de diciembre. De parte de: ${para}. 💍`;
        btn.href = `https://wa.me/${RSVP_PHONE}?text=${encodeURIComponent(m)}`;
        return;
    }
    const verbo = (inv.length > 1 || fam) ? 'Confirmamos nuestra' : 'Confirmo mi';
    const msg = `¡Hola! ${verbo} asistencia a la boda de Shary Annette y Bernie Rafael el 27 de diciembre.${quien} 💍`;
    btn.href = `https://wa.me/${RSVP_PHONE}?text=${encodeURIComponent(msg)}`;
}

// Sistema de Toast
function showToast(title, message) {
    const toast = document.getElementById('toast');
    const toastContent = document.getElementById('toastContent');
    
    toastContent.innerHTML = `
        <h4 style="color: hsl(var(--brown)); margin-bottom: 0.35rem;">${title}</h4>
        <p style="color: hsl(var(--foreground) / 0.7);">${message}</p>
    `;
    
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 4000);
}
