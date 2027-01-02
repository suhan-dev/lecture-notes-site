// What was handed in, on a homework page: every PDF is opened in place with pdf.js, page by page as one scrolls, so that it looks
// the same in every browser (Chrome may be set to download PDFs, a phone shows the first page only). Words can be selected.
const en = document.documentElement.lang === "en", at = new URL("/lib/pdfjs/", location.href).href;
let lib = null;
const load = () => (lib ??= (async () => {
  const L = (globalThis.pdfjsLib = await import(`${at}pdf.js`)), W = await import(`${at}pdf_viewer.js`);
  L.GlobalWorkerOptions.workerSrc = `${at}pdf.worker.js`;
  return { L, W };
})());
const l10n = { getLanguage: () => "ko", getDirection: () => "ltr", get: async () => "", translate: async () => {}, translateOnce: async () => {}, pause() {}, resume() {}, destroy: async () => {} };

async function open(fig) {
  const box = fig.querySelector(".pages"), say = (t) => { const p = document.createElement("p"); p.textContent = t; box.replaceChildren(p); };
  say(en ? "Opening" : "여는 중입니다");
  try {
    const { L, W } = await load(), doc = await L.getDocument({ url: new URL(fig.dataset.pdf, location.href).href, wasmUrl: `${at}wasm/`, isEvalSupported: false }).promise;
    const view = document.createElement("div"), vc = document.createElement("div"), bus = new W.EventBus(), links = new W.PDFLinkService({ eventBus: bus, externalLinkTarget: 2 });
    vc.className = "vc"; vc.tabIndex = 0; view.className = "pdfViewer"; vc.append(view); box.replaceChildren(vc);
    const v = new W.PDFViewer({ container: vc, viewer: view, eventBus: bus, linkService: links, textLayerMode: 1, annotationMode: 1, removePageBorders: true, maxCanvasPixels: matchMedia("(pointer:coarse)").matches ? 2 ** 23 : 2 ** 25, l10n });
    links.setViewer(v); v.setDocument(doc); links.setDocument(doc);
    const fit = () => { if (!v.pagesCount || !vc.clientWidth) return; const y = vc.scrollTop / (vc.scrollHeight || 1); v.currentScaleValue = "page-width"; const o = view.querySelector(".page")?.offsetWidth; if (o > 1060) v.currentScale *= 1060 / o; vc.scrollTop = y * vc.scrollHeight; };
    const few = () => { const p = view.querySelector(".page"); if (v.pagesCount === 1 && p) box.style.setProperty("--one", `${p.offsetHeight}px`); };
    let w = 0; bus.on("pagesinit", () => { fit(); few(); }); new ResizeObserver(() => { if (vc.clientWidth !== w) { w = vc.clientWidth; fit(); few(); } }).observe(vc);
    fig.querySelector(".cnt").textContent = en ? `${doc.numPages} pages,` : `${doc.numPages}쪽,`;
  } catch (e) { console.warn(e); say(en ? "This file could not be opened here. Download it instead." : "여기서 열지 못했습니다. 내려받아서 보세요."); }
}
const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); open(e.target); } }, { rootMargin: "300px" });
for (const fig of document.querySelectorAll(".sent[data-pdf]")) io.observe(fig);

// the whole window for one file; Esc and the back button lead out of it
const shut = () => document.querySelector(".sent.big")?.classList.remove("big"), root = document.documentElement;
const set = () => { root.classList.toggle("has-big", !!document.querySelector(".sent.big")); for (const b of document.querySelectorAll(".sent .full")) b.textContent = b.closest(".big") ? (en ? "Close" : "닫기") : (en ? "Enlarge" : "크게 보기"); };
document.addEventListener("click", (e) => { const b = e.target.closest?.(".sent .full"); if (!b) return; const f = b.closest(".sent"); if (f.classList.contains("big")) return history.back(); f.classList.add("big"); history.pushState({ big: 1 }, ""); set(); f.querySelector(".vc")?.focus(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.querySelector(".sent.big")) history.back(); });
addEventListener("popstate", () => { shut(); set(); });
