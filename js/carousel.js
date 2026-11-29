/*
 * Carrusel ligero basado en scroll-snap nativo.
 * - Swipe táctil nativo, arrastre con ratón, flechas de teclado, botones y puntos.
 * - Sin autoplay: el usuario decide cuándo avanzar.
 *
 * createCarousel({ images, label, t, variant, onOpen, onChange }) -> { el, goTo, index }
 *   variant: "card" | "dialog" | "lightbox"
 */

const svg = (id) => `<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`;

export function createCarousel({ images, label, t, variant = "card", onOpen, onChange }) {
    const el = document.createElement("div");
    el.className = `carousel carousel--${variant}`;
    el.setAttribute("role", "region");
    el.setAttribute("aria-roledescription", "carousel");
    el.setAttribute("aria-label", label);

    const track = document.createElement("div");
    track.className = "carousel-track";
    track.tabIndex = 0;

    images.forEach((src, i) => {
        const slide = document.createElement("div");
        slide.className = "carousel-slide";
        slide.setAttribute("role", "group");
        slide.setAttribute("aria-roledescription", "slide");
        slide.setAttribute("aria-label", `${i + 1} / ${images.length}`);
        const img = document.createElement("img");
        img.src = src;
        img.alt = `${label} — ${i + 1}`;
        img.decoding = "async";
        img.draggable = false;
        if (variant === "card" || i > 0) img.loading = "lazy";
        slide.appendChild(img);
        track.appendChild(slide);
    });
    el.appendChild(track);

    let current = 0;
    const multiple = images.length > 1;
    let dots = [];
    let counter;

    if (multiple) {
        const prev = button("carousel-btn carousel-prev", t("carousel-prev"), svg("i-chevron-left"));
        const next = button("carousel-btn carousel-next", t("carousel-next"), svg("i-chevron-right"));
        prev.addEventListener("click", (e) => { e.stopPropagation(); goTo(current - 1); });
        next.addEventListener("click", (e) => { e.stopPropagation(); goTo(current + 1); });
        el.append(prev, next);

        const dotsWrap = document.createElement("div");
        dotsWrap.className = "carousel-dots";
        dots = images.map((_, i) => {
            const d = button("carousel-dot", `${t("carousel-goto")} ${i + 1}`, "");
            d.addEventListener("click", (e) => { e.stopPropagation(); goTo(i); });
            dotsWrap.appendChild(d);
            return d;
        });
        el.appendChild(dotsWrap);

        counter = document.createElement("span");
        counter.className = "carousel-counter";
        el.appendChild(counter);
    }

    // Ancho real de una diapositiva (puede ser fraccionario)
    function width() {
        return track.scrollWidth / images.length || 1;
    }

    const indexFromScroll = () =>
        Math.min(images.length - 1, Math.max(0, Math.round(track.scrollLeft / width())));

    // Mientras hay un desplazamiento programado, el scroll intermedio no cambia el índice
    let pending = null;

    function goTo(i, smooth = true) {
        const n = images.length;
        const target = ((i % n) + n) % n;
        pending = smooth ? target : null;
        track.scrollTo({ left: target * width(), behavior: smooth ? "smooth" : "instant" });
        setCurrent(target);
    }

    function setCurrent(i) {
        if (i === current && el.dataset.ready) return;
        current = i;
        el.dataset.ready = "1";
        dots.forEach((d, k) => d.setAttribute("aria-current", k === i ? "true" : "false"));
        if (counter) counter.textContent = `${i + 1} / ${images.length}`;
        onChange?.(i);
    }

    // Sincroniza el índice cuando el usuario hace scroll/swipe
    let settleTimer = 0;
    const settle = () => {
        clearTimeout(settleTimer);
        pending = null;
        setCurrent(indexFromScroll());
    };
    track.addEventListener("scroll", () => {
        if (pending === null) setCurrent(indexFromScroll());
        clearTimeout(settleTimer);
        settleTimer = setTimeout(settle, 150);
    }, { passive: true });
    track.addEventListener("scrollend", settle);

    // Teclado
    track.addEventListener("keydown", (e) => {
        if (!multiple) return;
        if (e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); goTo(current + 1); }
        if (e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); goTo(current - 1); }
    });

    // Arrastre con ratón (el táctil ya lo resuelve el scroll nativo)
    let drag = null;
    let suppressClick = false;
    track.addEventListener("pointerdown", (e) => {
        if (e.pointerType !== "mouse" || e.button !== 0 || !multiple) return;
        drag = { x: e.clientX, left: track.scrollLeft, moved: false };
    });
    track.addEventListener("pointermove", (e) => {
        if (!drag) return;
        const dx = e.clientX - drag.x;
        if (!drag.moved && Math.abs(dx) > 5) {
            drag.moved = true;
            track.setPointerCapture(e.pointerId);
            el.classList.add("is-dragging");
        }
        if (drag.moved) track.scrollLeft = drag.left - dx;
    });
    const endDrag = (e) => {
        if (!drag) return;
        const { moved, x, left } = drag;
        drag = null;
        el.classList.remove("is-dragging");
        if (!moved) return;
        suppressClick = true;
        const dx = e.clientX - x;
        const base = Math.round(left / width());
        const threshold = width() * 0.15;
        goTo(dx < -threshold ? base + 1 : dx > threshold ? base - 1 : base);
    };
    track.addEventListener("pointerup", endDrag);
    track.addEventListener("pointercancel", endDrag);

    // Abrir (detalle o pantalla completa)
    if (onOpen) {
        el.classList.add("is-openable");
        track.addEventListener("click", (e) => {
            if (suppressClick) { suppressClick = false; return; }
            if (e.target.closest(".carousel-slide")) onOpen(current);
        });
        track.addEventListener("keydown", (e) => {
            if (e.key === "Enter") onOpen(current);
        });
    }

    // Mantiene la imagen visible si cambia el tamaño del contenedor
    new ResizeObserver(() => {
        track.scrollTo({ left: current * width(), behavior: "instant" });
    }).observe(track);

    setCurrent(0);

    return {
        el,
        goTo,
        get index() { return current; },
    };
}

function button(className, label, html) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = className;
    b.setAttribute("aria-label", label);
    b.innerHTML = html;
    return b;
}
