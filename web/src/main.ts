import "./styles.css";
import { ToolApp } from "./ui/app.ts";

const mount = document.getElementById("tool-mount")!;
const ma2App = new ToolApp();
ma2App.mount(mount);
ma2App.setActive(false);
let ma3App: ToolApp | undefined;
let app = ma2App;
(window as unknown as { tool: ToolApp }).tool = app;

// GA4 virtual pageviews for in-page overlays (#tool, #t/ma2, #t/cuemon)
type Gtag = (...args: unknown[]) => void;
function track(title: string, path: string): void {
  (window as unknown as { gtag?: Gtag }).gtag?.("event", "page_view", {
    page_title: title,
    page_location: location.origin + location.pathname + path,
  });
}

// ---- full-window tool view -------------------------------------------------
const appView = document.getElementById("app-view")!;

// Load the bundled demo (show + audio) lazily, the first time the tool opens —
// so the landing never pays for the ~1.6 MB demo track.
const demoLoaded = new Set<string>();
function loadDemoOnce(format: "ma2" | "ma3"): void {
  if (demoLoaded.has(format)) return;
  demoLoaded.add(format);
  const target = app;
  void target.loadDemo(format === "ma3" ? "./demo/demo_ma3.xml" : "./demo/demo_show.xml", 140)
    .then(() => target.loadAudioUrl("./demo/demo_audio.mp3"));
}

/** True on phones and tablets — the canvas tool doesn't work well on touch-only
 *  devices (Web Audio gesture restrictions, no file-save, cramped layout). */
function isMobile(): boolean {
  return window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;
}

function openTool(format: "ma2" | "ma3" = "ma2"): void {
  if (isMobile()) {
    // show the desktop-only notice instead of a broken tool
    document.getElementById("mobile-notice")?.removeAttribute("hidden");
    return;
  }
  app.setActive(false);
  app.el.hidden = true;
  if (format === "ma3" && !ma3App) {
    ma3App = new ToolApp();
    ma3App.mount(mount);
  }
  app = format === "ma3" ? ma3App! : ma2App;
  app.el.hidden = false;
  app.setActive(true);
  (window as unknown as { tool: ToolApp }).tool = app;
  loadDemoOnce(format);
  const hash = format === "ma3" ? "#tool/ma3" : "#tool";
  appView.querySelector(".app-bar-tool")!.textContent = `${format.toUpperCase()} Timecode Tools`;
  history.replaceState(null, "", hash);
  track(`${format.toUpperCase()} Timecode Tools`, hash);
  document.body.classList.add("tool-open");
  appView.setAttribute("aria-hidden", "false");
  void appView.offsetWidth; // force a synchronous reflow so fit() reads the real width
  app.fit();
  requestAnimationFrame(() => app.fit()); // backup once layout fully settles
}
function closeTool(): void {
  app.setActive(false);
  document.body.classList.remove("tool-open");
  appView.setAttribute("aria-hidden", "true");
  if (location.hash === "#tool" || location.hash === "#tool/ma3") history.replaceState(null, "", location.pathname + location.search);
}

// ---- LTC Generator (lazy mount on first open) ----
// No isMobile() gate here — unlike the canvas-heavy MA2 tool, the generator
// works fine on phones (that's the point: play LTC + track straight off one).
const ltcView = document.getElementById("app-view-ltc")!;
let ltcMounted = false;
async function openLtc(): Promise<void> {
  track("LTC Generator", "#tool/ltc");
  if (!ltcMounted) {
    const { LtcApp } = await import("./ui/ltcApp.ts");
    document.getElementById("ltc-mount")!.append(new LtcApp().el);
    ltcMounted = true;
  }
  document.body.classList.add("tool-open");
  ltcView.setAttribute("aria-hidden", "false");
  history.replaceState(null, "", "#tool/ltc");
}
function closeLtc(): void {
  document.body.classList.remove("tool-open");
  ltcView.setAttribute("aria-hidden", "true");
  if (location.hash === "#tool/ltc") history.replaceState(null, "", location.pathname + location.search);
}
document.querySelectorAll<HTMLElement>("[data-open-tool-ltc]").forEach((el) =>
  el.addEventListener("click", (e) => { e.preventDefault(); void openLtc(); }),
);
ltcView.querySelector("[data-close-ltc]")?.addEventListener("click", () => closeLtc());

// ---- per-tool detail overlays ----
const DETAIL_TITLES: Record<string, string> = {
  ma2: "MA2 Timecode Tools — details",
  ma3: "MA3 Timecode Tools — details",
  cuemon: "ØJE Cue Monitor — details",
  ltc: "LTC Generator — details",
  playaudio2d: "PlayAUDIO2D Scenes — details",
  "tune-control": "ØJE Tune Control — details",
  rtp: "ØJE RTP — details",
};
const catalog = document.querySelectorAll<HTMLElement>("body > nav, body > main, body > footer");
let returnCard: HTMLElement | null = null;
function openDetail(slug: string, card: HTMLElement | null = null): void {
  closeDetail();
  track(DETAIL_TITLES[slug] ?? slug, "#t/" + slug);
  const d = document.getElementById("detail-" + slug);
  if (!d) return;
  d.classList.add("open");
  d.setAttribute("aria-hidden", "false");
  d.scrollTop = 0;
  returnCard = card;
  catalog.forEach((el) => { el.inert = true; });
  d.querySelector<HTMLElement>("[data-close-detail]")?.focus({ preventScroll: true });
  document.body.classList.add("detail-open");
  history.replaceState(null, "", "#t/" + slug);
}
function closeDetail(): void {
  catalog.forEach((el) => { el.inert = false; });
  returnCard?.focus({ preventScroll: true });
  returnCard = null;
  document.querySelectorAll(".tool-detail.open").forEach((d) => {
    d.classList.remove("open");
    d.setAttribute("aria-hidden", "true");
  });
  document.body.classList.remove("detail-open");
  if (location.hash.startsWith("#t/")) history.replaceState(null, "", location.pathname + location.search);
}
document.querySelectorAll<HTMLElement>(".tool-card[data-detail]").forEach((card) =>
  card.addEventListener("click", () => openDetail(card.dataset.detail!, card)),
);
document.querySelectorAll<HTMLElement>("[data-close-detail]").forEach((b) =>
  b.addEventListener("click", () => closeDetail()),
);

document.querySelectorAll<HTMLElement>("[data-open-tool]").forEach((el) =>
  el.addEventListener("click", (e) => {
    e.preventDefault();
    openTool(el.dataset.openTool === "ma3" ? "ma3" : "ma2");
  }),
);
appView.querySelector(".app-close")?.addEventListener("click", () => closeTool());
document.querySelector(".mobile-notice-close")?.addEventListener("click", () => {
  document.getElementById("mobile-notice")?.setAttribute("hidden", "");
});

// ---- fullscreen (true edge-to-edge; great on tablet / projector) ----
function toggleFullscreen(): void {
  if (document.fullscreenElement) {
    void document.exitFullscreen?.();
  } else {
    void appView.requestFullscreen?.().then(() => requestAnimationFrame(() => app.fit()));
  }
}
document.querySelector(".app-fs")?.addEventListener("click", () => toggleFullscreen());
document.addEventListener("fullscreenchange", () => requestAnimationFrame(() => app.fit()));

window.addEventListener("keydown", (e) => {
  const typing = document.activeElement && ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName);
  const appOpen = document.body.classList.contains("tool-open");
  if (e.key === "Escape" && !typing) {
    if (appOpen && !document.fullscreenElement) {
      if (ltcView.getAttribute("aria-hidden") === "false") closeLtc();
      else closeTool();
    } else if (document.body.classList.contains("detail-open")) closeDetail();
  }
  if ((e.key === "f" || e.key === "F") && appOpen && !typing && ltcView.getAttribute("aria-hidden") !== "false") toggleFullscreen();
});

// Deep links also work when the URL hash changes without reloading the page.
function route(): void {
  const hash = location.hash;
  if (hash === "#tool" || hash === "#tool/ma3") {
    closeLtc();
    openTool(hash === "#tool/ma3" ? "ma3" : "ma2");
  } else if (hash === "#tool/ltc") {
    closeTool();
    void openLtc();
  } else if (hash.startsWith("#t/") && Object.hasOwn(DETAIL_TITLES, hash.slice(3))) {
    closeTool();
    closeLtc();
    openDetail(hash.slice(3));
  }
}
window.addEventListener("hashchange", route);
route();

// ---- smooth-scroll in-page anchors (e.g. about), skipping the tool opener ----
document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]:not([data-open-tool])').forEach((a) => {
  a.addEventListener("click", (e) => {
    const id = a.getAttribute("href")!.slice(1);
    const target = document.getElementById(id);
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
});

// ---- GDPR consent banner ----
(function initConsent() {
  const KEY = "oje_consent";
  const saved = localStorage.getItem(KEY);
  if (saved) return; // already decided — banner stays hidden
  const banner = document.getElementById("consent-banner");
  if (!banner) return;
  banner.removeAttribute("hidden");
  const grant = (): void => {
    localStorage.setItem(KEY, "granted");
    (window as unknown as { gtag?: Gtag }).gtag?.("consent", "update", { analytics_storage: "granted" });
    banner.setAttribute("hidden", "");
  };
  const deny = (): void => {
    localStorage.setItem(KEY, "denied");
    banner.setAttribute("hidden", "");
  };
  document.getElementById("consent-accept")?.addEventListener("click", grant);
  document.getElementById("consent-decline")?.addEventListener("click", deny);
})();

// ---- logo → back to top ----
document
  .querySelector("[data-to-top]")
  ?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

// ---- scroll-spy: highlight the nav link for the section currently in view ----
const spyLinks = [...document.querySelectorAll<HTMLAnchorElement>('.nav a[href^="#"]')];
const spySections = spyLinks
  .map((a) => document.getElementById(a.getAttribute("href")!.slice(1)))
  .filter((s): s is HTMLElement => s !== null);
if (spySections.length) {
  const spy = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          const id = "#" + e.target.id;
          spyLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === id));
        }
      }
    },
    { rootMargin: "-45% 0px -50% 0px", threshold: 0 },
  );
  spySections.forEach((s) => spy.observe(s));
}
