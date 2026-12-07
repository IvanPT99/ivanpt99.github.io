import { ui, links, projects, current, stack, stackGroups, stackApart } from "./content.js";
import { createCarousel } from "./carousel.js";

/* ---------- Estado e i18n ---------- */

const LANGS = ["es", "en"];
let lang = pickLanguage();
let openProjectId = null;

function pickLanguage() {
    try {
        const saved = localStorage.getItem("lang");
        if (LANGS.includes(saved)) return saved;
    } catch { /* sin storage */ }
    return (navigator.language || "es").toLowerCase().startsWith("es") ? "es" : "en";
}

const t = (key) => ui[lang][key] ?? ui.es[key] ?? key;
const loc = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v[lang] ?? v.es : v);
const svg = (id, cls = "icon") => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (sel, root = document) => root.querySelector(sel);

const projectIndex = (id) => projects.findIndex((p) => p.id === id);
const flatStack = (p) => Object.values(p.stack).flat();

/* ---------- Texto estático ---------- */

function applyStatic() {
    document.documentElement.lang = lang;
    document.title = t("meta-title");
    document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
    document.querySelectorAll("[data-i18n-html]").forEach((el) => (el.innerHTML = t(el.dataset.i18nHtml)));
    document.querySelectorAll("[data-i18n-aria]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
    document.querySelectorAll("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
}

function applyLinks() {
    document.querySelectorAll("[data-link]").forEach((a) => (a.href = links[a.dataset.link]));
    $("#contact-form").action = links.formspree;
    $("#year").textContent = new Date().getFullYear();
}

/* ---------- Secciones ---------- */

function projectLink(p) {
    return `<button type="button" class="text-link" data-open="${p.id}">${esc(loc(p.title))}</button>`;
}

function renderCurrent() {
    const related = current.projects
        .map((id) => projects.find((p) => p.id === id))
        .filter(Boolean)
        .map(projectLink);

    $("#current").innerHTML = `
        <dl class="now-facts">
            <div><dt>${t("current-role")}</dt><dd>${esc(loc(current.role))}</dd></div>
            <div><dt>${t("current-sector")}</dt><dd>${esc(loc(current.sector))}</dd></div>
            <div><dt>${t("current-since")}</dt><dd>${esc(current.since)}</dd></div>
        </dl>
        ${current.summary ? `<p class="now-summary">${esc(loc(current.summary))}</p>` : ""}
        <ul class="now-areas" aria-label="${t("current-areas")}">
            ${current.areas
                .map((a) => `
                <li class="now-area">
                    <h4>${esc(loc(a.title))}</h4>
                    <p>${esc(loc(a.text))}</p>
                </li>`)
                .join("")}
        </ul>
        ${related.length ? `
        <div class="now-projects">
            <p class="meta">${t("experience-projects")}</p>
            <ul>${related.map((l) => `<li>${l}</li>`).join("")}</ul>
        </div>` : ""}`;
}

/* ---------- Stack: tabla periódica ---------- */

let stackFilter = "all";
let stackSelected = stack[0].sym;

const norm = (s) => s.toLowerCase().trim();
const usesTech = (project, tech) =>
    flatStack(project).some((n) => tech.match.some((m) => norm(n) === norm(m) || norm(n).startsWith(`${norm(m)} `)));
const projectsUsing = (tech) => projects.filter((p) => usesTech(p, tech));

// La ficha se guarda aquí porque en móvil vive dentro de la tabla, que se vuelve a pintar al cambiar de idioma
const stackDetail = $("#stack-detail");
const stackLayout = stackDetail.parentElement;
const stackNarrow = matchMedia("(max-width: 960px)");

/** En pantallas estrechas la ficha se abre bajo la fila de la casilla pulsada; en el resto, en su columna */
function placeStackDetail() {
    const tile = $('#stack-grid .pt-tile[aria-pressed="true"]');
    if (!stackNarrow.matches) stackLayout.append(stackDetail);
    else if (tile.nextElementSibling !== stackDetail) tile.after(stackDetail);
}

function renderStack() {
    // La entrada escalonada solo se anima la primera vez (no al cambiar de idioma)
    const box = $("#stack-list");
    if (box.classList.contains("is-visible")) box.classList.add("is-settled");
    const counts = Object.fromEntries(stackGroups.map((g) => [g, stack.filter((s) => s.group === g).length]));
    $("#stack-filters").innerHTML = [["all", stack.length], ...stackGroups.map((g) => [g, counts[g]])]
        .map(([g, n]) => `
            <button type="button" class="pt-filter${g === "all" ? "" : ` g-${g}`}" data-filter="${g}">
                ${g === "all" ? "" : '<i class="pt-dot" aria-hidden="true"></i>'}
                <span>${g === "all" ? t("stack-all") : t(`stack-group-${g}`)}</span>
                <span class="pt-filter-count">${n}</span>
            </button>`)
        .join("");

    stackLayout.append(stackDetail);
    const tile = (tech) => {
        const i = stack.indexOf(tech);
        const used = projectsUsing(tech).length;
        return `
        <button type="button" class="pt-tile g-${tech.group}${tech.core ? " is-core" : ""}" data-sym="${esc(tech.sym)}" style="--i:${i}">
            <span class="pt-num">${String(i + 1).padStart(2, "0")}</span>
            ${used ? `<span class="pt-pips" title="${used} ${t(used === 1 ? "stack-projects-one" : "stack-projects-many")}">${"<i></i>".repeat(used)}</span>` : ""}
            <span class="pt-sym">${esc(tech.sym)}</span>
            <span class="pt-name">${esc(loc(tech.name))}</span>
            ${tech.core ? `<span class="pt-text">${esc(loc(tech.text))}</span><span class="pt-core">${t("stack-core")}</span>` : ""}
        </button>`;
    };
    // La tabla principal y, debajo, una fila aparte por grupo (como lantánidos y actínidos)
    const row = (techs, extra = "") => `<div class="ptable-grid${extra}">${techs.map(tile).join("")}</div>`;
    $("#stack-grid").innerHTML =
        row(stack.filter((s) => !stackApart.includes(s.group))) +
        stackApart.map((g) => row(stack.filter((s) => s.group === g), " is-apart")).join("");

    updateStack();
}

function updateStack() {
    document.querySelectorAll("#stack-filters [data-filter]").forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.filter === stackFilter))
    );
    document.querySelectorAll("#stack-grid .pt-tile").forEach((tile) => {
        const tech = stack.find((s) => s.sym === tile.dataset.sym);
        tile.classList.toggle("is-dim", stackFilter !== "all" && tech.group !== stackFilter);
        tile.setAttribute("aria-pressed", String(tech.sym === stackSelected));
    });

    const tech = stack.find((s) => s.sym === stackSelected);
    const used = projectsUsing(tech);
    stackDetail.className = `ptable-detail g-${tech.group}`;
    stackDetail.innerHTML = `
        <div class="pt-detail-head">
            <span class="pt-detail-sym">${esc(tech.sym)}</span>
            <div>
                <span class="pt-detail-group">${t(`stack-group-${tech.group}`)}${tech.core ? `<span class="pt-core">${t("stack-core")}</span>` : ""}</span>
                <h3>${esc(loc(tech.name))}</h3>
            </div>
        </div>
        <p class="pt-detail-text">${esc(loc(tech.text))}</p>
        <div class="pt-detail-used">
            <span class="meta">${t("stack-used-in")}</span>
            ${used.length
                ? `<div class="pt-detail-projects">${used.map(projectLink).join("")}</div>`
                : `<p>${t(stackApart.includes(tech.group) ? "stack-used-offcode" : "stack-used-none")}</p>`}
        </div>`;
    placeStackDetail();
}

stackNarrow.addEventListener("change", placeStackDetail);

$("#stack-filters").addEventListener("click", (e) => {
    const b = e.target.closest("[data-filter]");
    if (!b) return;
    stackFilter = b.dataset.filter;
    const sel = stack.find((s) => s.sym === stackSelected);
    if (stackFilter !== "all" && sel.group !== stackFilter) {
        stackSelected = stack.find((s) => s.group === stackFilter).sym;
    }
    updateStack();
});

$("#stack-grid").addEventListener("click", (e) => {
    const tile = e.target.closest(".pt-tile");
    if (!tile) return;
    stackSelected = tile.dataset.sym;
    const before = tile.getBoundingClientRect().top;
    updateStack();
    if (!stackNarrow.matches) return;
    // Al mudarse la ficha, la tabla se recoloca: que la casilla pulsada no se mueva bajo el dedo
    window.scrollBy({ top: tile.getBoundingClientRect().top - before, behavior: "instant" });
    stackDetail.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

/* ---------- Proyectos ---------- */

function mediaFor(project, variant, onOpen) {
    if (project.gallery.length) {
        const c = createCarousel({ images: project.gallery, label: loc(project.title), t, variant, onOpen });
        return c;
    }
    const cover = document.createElement("div");
    cover.className = `cover cover--${project.cover?.tone || "neutral"}`;
    const lines = project.cover?.lines;
    const art = project.cover?.logo
        ? `<img src="${project.cover.logo}" alt="" loading="lazy">`
        : lines
            ? `<ul class="cover-lines">${lines
                .map((l) => `<li><span class="cover-line-main">${esc(l.main)}</span>${l.sub ? `<span class="cover-line-sub">${esc(loc(l.sub))}</span>` : ""}</li>`)
                .join("")}</ul>`
            : `<span class="cover-text${(project.cover?.text || "").length > 5 ? " cover-text--sm" : ""}">${esc(project.cover?.text || loc(project.title))}</span>`;
    cover.innerHTML = `
        ${art}
        <span class="cover-note">${t("project-no-images")}</span>`;
    if (onOpen) {
        cover.classList.add("is-openable");
        cover.addEventListener("click", () => onOpen(0));
    }
    return { el: cover, goTo() { } };
}

function projectMeta(project) {
    const date = project.date ? `<span class="project-date">${esc(loc(project.date))}</span>` : "";
    return `<p class="meta project-meta">${date}<span>${esc(loc(project.role))}</span></p>`;
}

function accessNote(project) {
    if (project.access === "private") return `<p class="access-note">${svg("i-lock", "icon icon-sm")}${t("project-private")}</p>`;
    if (project.access === "confidential") return `<p class="access-note">${svg("i-lock", "icon icon-sm")}${t("project-confidential")}</p>`;
    return "";
}

function linkButtons(project, cls = "btn btn-ghost btn-sm") {
    const label = { frontend: "link-frontend", backend: "link-backend", github: "link-github", website: "link-website" };
    const icon = { frontend: "i-github", backend: "i-github", github: "i-github", website: "i-arrow-up-right" };
    return project.links
        .map((l) => `<a class="${cls}" href="${l.url}" target="_blank" rel="noopener">${svg(icon[l.kind])}<span>${t(label[l.kind])}</span></a>`)
        .join("");
}

function renderProjectCard(project, variant) {
    const card = document.createElement("article");
    card.className = variant;
    card.id = `project-${project.id}`;

    const media = document.createElement("div");
    media.className = `${variant}-media`;
    media.appendChild(mediaFor(project, "card", () => openProject(project.id)).el);

    const tags = flatStack(project);
    const shown = tags.slice(0, variant === "feature" ? 7 : 8);
    const rest = tags.length - shown.length;

    const info = document.createElement("div");
    info.className = `${variant}-info`;
    info.innerHTML = `
        ${projectMeta(project)}
        <h4>${esc(loc(project.title))}</h4>
        <p>${esc(loc(project.short))}</p>
        <ul class="tags">${shown.map((s) => `<li>${esc(s)}</li>`).join("")}${rest > 0 ? `<li class="tag-more">+${rest}</li>` : ""}</ul>
        <div class="card-actions">
            <button type="button" class="btn ${variant === "feature" ? "btn-primary" : "btn-ghost"} btn-sm" data-open="${project.id}">${t("project-open")}</button>
            ${linkButtons(project)}
        </div>
        ${accessNote(project)}`;

    card.append(media, info);
    return card;
}

function renderProjects() {
    const personal = projects.filter((p) => p.type === "personal");
    const work = projects.filter((p) => p.type === "work");
    const pWrap = $("#projects-personal");
    const wWrap = $("#projects-work");
    pWrap.replaceChildren(...personal.map((p) => renderProjectCard(p, "feature")));
    wWrap.replaceChildren(...work.map((p) => renderProjectCard(p, "row")));
    $("#count-personal").textContent = personal.length;
    $("#count-work").textContent = work.length;
}

/* ---------- Diálogo de proyecto ---------- */

const dialog = $("#project-dialog");

function openProject(id, imageIndex = 0) {
    const i = projectIndex(id);
    if (i < 0) return;
    const project = projects[i];
    openProjectId = id;

    $("#dialog-kicker").textContent = t(`project-type-${project.type}`);
    $("#dialog-count").textContent = `${i + 1} ${t("of")} ${projects.length}`;

    const body = $("#dialog-body");
    body.innerHTML = "";

    // Galería + miniaturas
    const gallery = document.createElement("div");
    gallery.className = "dialog-gallery";
    let thumbs = [];
    const carousel = project.gallery.length
        ? createCarousel({
            images: project.gallery,
            label: loc(project.title),
            t,
            variant: "dialog",
            onOpen: (k) => openLightbox(project, k),
            onChange: (k) => {
                thumbs.forEach((b, n) => b.setAttribute("aria-current", n === k ? "true" : "false"));
                thumbs[k]?.scrollIntoView({ block: "nearest", inline: "nearest" });
            },
        })
        : mediaFor(project, "dialog");
    gallery.appendChild(carousel.el);

    if (project.gallery.length > 1) {
        const strip = document.createElement("div");
        strip.className = "thumbs";
        thumbs = project.gallery.map((src, k) => {
            const b = document.createElement("button");
            b.type = "button";
            b.setAttribute("aria-label", `${t("carousel-goto")} ${k + 1}`);
            b.innerHTML = `<img src="${src}" alt="" loading="lazy">`;
            b.addEventListener("click", () => carousel.goTo(k));
            strip.appendChild(b);
            return b;
        });
        thumbs[0].setAttribute("aria-current", "true");
        gallery.appendChild(strip);
    }

    const groups = Object.entries(project.stack)
        .map(([g, items]) => `
            <div class="stack-group">
                <span class="stack-group-label">${t(`stack-group-${g}`)}</span>
                <ul class="tags">${items.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
            </div>`)
        .join("");

    const solves = project.solves
        ? `<h3>${t("project-solves")}</h3>
            <dl class="solves">${loc(project.solves).map((s) => `<div><dt>${esc(s.problem)}</dt><dd>${esc(s.answer)}</dd></div>`).join("")}</dl>`
        : "";

    const content = document.createElement("div");
    content.className = "dialog-content";
    content.innerHTML = `
        <div class="dialog-main">
            ${projectMeta(project)}
            <h2 id="dialog-title">${esc(loc(project.title))}</h2>
            <p class="dialog-lead">${esc(loc(project.long))}</p>
            ${solves}
            ${project.highlights ? `<h3>${t("project-highlights")}</h3>
            <ul class="checklist">${loc(project.highlights).map((h) => `<li>${esc(h)}</li>`).join("")}</ul>` : ""}
        </div>
        <aside class="dialog-side">
            <h3>${t("project-stack")}</h3>
            ${groups}
            <h3>${t("project-links")}</h3>
            <div class="dialog-links">${linkButtons(project, "btn btn-ghost btn-block")}</div>
            ${accessNote(project)}
        </aside>`;

    body.append(gallery, content);
    body.scrollTop = 0;

    if (!dialog.open) {
        dialog.showModal();
        document.documentElement.classList.add("no-scroll");
    }
    requestAnimationFrame(() => carousel.goTo(imageIndex, false));
    history.replaceState(null, "", `#project-${id}`);
}

function stepProject(dir) {
    const i = projectIndex(openProjectId);
    const n = projects.length;
    openProject(projects[(i + dir + n) % n].id);
}

function closeDialog() {
    dialog.close();
}

dialog.addEventListener("close", () => {
    openProjectId = null;
    document.documentElement.classList.remove("no-scroll");
    history.replaceState(null, "", location.pathname + location.search);
});
dialog.addEventListener("click", (e) => {
    if (e.target === dialog) closeDialog();
});
dialog.addEventListener("keydown", (e) => {
    if (e.target.closest(".carousel-track, input, textarea")) return;
    if (e.key === "ArrowRight") stepProject(1);
    if (e.key === "ArrowLeft") stepProject(-1);
});
$("#dialog-close").addEventListener("click", closeDialog);
$("#dialog-prev").addEventListener("click", () => stepProject(-1));
$("#dialog-next").addEventListener("click", () => stepProject(1));

/* ---------- Visor a pantalla completa ---------- */

const lightbox = $("#lightbox");

function openLightbox(project, index) {
    const c = createCarousel({ images: project.gallery, label: loc(project.title), t, variant: "lightbox" });
    $("#lightbox-stage").replaceChildren(c.el);
    lightbox.showModal();
    requestAnimationFrame(() => {
        c.goTo(index, false);
        c.el.querySelector(".carousel-track").focus({ preventScroll: true });
    });
}
$("#lightbox-close").addEventListener("click", () => lightbox.close());
lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox || e.target.classList.contains("carousel-slide")) lightbox.close();
});

/* ---------- Interacciones globales ---------- */

document.addEventListener("click", (e) => {
    const opener = e.target.closest("[data-open]");
    if (opener) openProject(opener.dataset.open);
});

/*
 * Cambios de tema e idioma con un fundido en vez de un salto brusco.
 * Usa View Transitions si el navegador las tiene; si no, una transición de color
 * (tema) o un fundido corto del contenido (idioma). Nada si se pide menos movimiento.
 */
function swap(kind, update) {
    const root = document.documentElement;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        update();
        return;
    }
    if (document.startViewTransition) {
        root.dataset.vt = kind;
        const vt = document.startViewTransition(update);
        // Si otro cambio interrumpe este, la transición se salta: no es un error
        vt.ready.catch(() => { });
        vt.finished.finally(() => {
            if (root.dataset.vt === kind) delete root.dataset.vt;
        });
        return;
    }
    root.classList.add(`swap-${kind}`);
    update();
    setTimeout(() => root.classList.remove(`swap-${kind}`), 450);
}

document.querySelectorAll("[data-lang]").forEach((b) =>
    b.addEventListener("click", () => {
        if (b.dataset.lang === lang) return;
        lang = b.dataset.lang;
        try { localStorage.setItem("lang", lang); } catch { /* sin storage */ }
        swap("lang", () => {
            renderAll();
            if (openProjectId) openProject(openProjectId);
        });
    })
);

// El tema se guarda aquí al momento: el DOM se actualiza con retraso durante el fundido
let theme = document.documentElement.dataset.theme;
$("#theme-toggle").addEventListener("click", () => {
    theme = theme === "light" ? "dark" : "light";
    const next = theme;
    swap("theme", () => {
        document.documentElement.dataset.theme = next;
    });
    try { localStorage.setItem("theme", next); } catch { /* sin storage */ }
});

// Cabecera con borde al hacer scroll
const header = $(".site-header");
const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

// Enlace activo en la navegación
const navLinks = [...document.querySelectorAll(".nav a")];
const spy = new IntersectionObserver(
    (entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            navLinks.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === `#${entry.target.id}`));
        });
    },
    { rootMargin: "-45% 0px -50% 0px" }
);
document.querySelectorAll("main section[id]").forEach((s) => spy.observe(s));

// La tabla periódica se compone una sola vez al entrar en pantalla
const stackBox = $("#stack-list");
if ("IntersectionObserver" in window) {
    const revealer = new IntersectionObserver(
        (entries) => {
            if (entries.some((e) => e.isIntersecting)) {
                stackBox.classList.add("is-visible");
                revealer.disconnect();
            }
        },
        { rootMargin: "0px 0px -10% 0px" }
    );
    revealer.observe(stackBox);
} else {
    stackBox.classList.add("is-visible");
}

/* ---------- Formulario ---------- */

const form = $("#contact-form");
form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const status = $("#form-status");
    const submit = form.querySelector("button[type=submit]");
    submit.disabled = true;
    status.className = "form-status";
    status.textContent = t("form-sending");
    try {
        const res = await fetch(form.action, {
            method: "POST",
            body: new FormData(form),
            headers: { Accept: "application/json" },
        });
        if (!res.ok) throw new Error(String(res.status));
        form.reset();
        status.classList.add("is-ok");
        status.textContent = t("form-ok");
    } catch {
        status.classList.add("is-error");
        status.textContent = t("form-error");
    } finally {
        submit.disabled = false;
    }
});

/* ---------- Arranque ---------- */

function renderAll() {
    applyStatic();
    renderCurrent();
    renderProjects();
    renderStack();
}

applyLinks();
renderAll();

// Enlace directo a un proyecto: /#project-erp
const deepLink = location.hash.match(/^#project-(.+)$/);
if (deepLink) openProject(deepLink[1]);
