// Scroll-snap over een reeks [data-snap]-elementen (de bedrijven op home; scroll_snap in de frontmatter). Rustpunt: de onderkant van het element tegen de
// onderkant van het scherm, zodat de tekst net helemaal in beeld is; is het element hoger dan het scherm, dan overal waar het het scherm vult.
// Vóór de sectie van het eerste element en na die van het laatste scrolt de pagina vrij; daartussen komt hij alleen op een rustpunt tot stilstand.
// Met Lenis (brede schermen) scrolt de pagina vrij; valt de scroll tussen twee rustpunten (bijna) stil, dan glijdt hij rustig naar het volgende
// in de scrollrichting. Zonder Lenis doet de browser het met CSS scroll-snap (html.scroll-snap);
// het script legt dan twee onzichtbare vlakken over de vrije stukken, die hoger zijn dan het scherm en dus overal mogen stoppen.
// De secties sluiten op elkaar aan; hun plek wordt vanaf de eerste opgeteld, omdat de laatste in het sticky blok van js/programs.js kan staan.
function setupSnap() {
    const elementen = [...document.querySelectorAll("[data-snap]")];
    if (!elementen.length) return;

    const
        secties = [...new Set(elementen.map(el => el.closest("section")))],
        lenis = window.lenis,
        vlakken = lenis ? [] : ["voor", "na"].map(() => {
            const vlak = document.createElement("div");
            vlak.className = "snap-vrij";
            vlak.setAttribute("aria-hidden", "true");
            document.body.append(vlak);
            return vlak;
        });

    // stukken: [van, tot] in scrollposities waar de pagina mag stilstaan, op volgorde; het eerste en laatste zijn de vrije stukken.
    let stukken = [], bezig = false, richting = 1, vorige = 0, wachter = 0, laatsteInvoer = 0;

    const
        positie = () => lenis ? lenis.animatedScroll : window.scrollY,
        // Het stuk waar p in staat, of -1 tussen twee rustpunten.
        stukBij = p => stukken.findIndex(([van, tot]) => p >= van - 2 && p <= tot + 2),
        // Het eerstvolgende rustpunt vanaf p in richting d.
        doel = (p, d) => d > 0
            ? stukken.find(([van]) => van > p + 2)?.[0]
            : stukken.findLast(([, tot]) => tot < p - 2)?.[1],
        // Rustig glijden: zacht op gang en zacht tot stilstand, langer naarmate de afstand groter is.
        glij = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2,
        ga = y => {
            const afstand = Math.abs(y - positie());
            bezig = true;
            lenis.scrollTo(y, { duration: .9 + .9 * Math.min(1, afstand / innerHeight), easing: glij, onComplete: () => bezig = false });
        },
        meet = () => {
            const V = innerHeight;
            const tops = new Map();
            let y = secties[0].getBoundingClientRect().top + window.scrollY;
            secties.forEach(sectie => { tops.set(sectie, y); y += sectie.offsetHeight; });
            stukken = [[-Infinity, tops.get(secties[0]) - V]];
            elementen.forEach(el => {
                const
                    sectie = el.closest("section"),
                    top = tops.get(sectie) + el.getBoundingClientRect().top - sectie.getBoundingClientRect().top,
                    bodem = top + el.offsetHeight - V;
                stukken.push([Math.min(top, bodem), bodem]);
            });
            stukken.push([y, Infinity]);
            if (lenis) return;
            // De vlakken mogen de pagina niet langer maken: eerst plat, dan de hoogte van de pagina meten.
            vlakken[1].style.height = "0";
            const paginaHoogte = document.documentElement.scrollHeight;
            Object.assign(vlakken[0].style, { top: "0", height: `${tops.get(secties[0])}px` });
            Object.assign(vlakken[1].style, { top: `${y}px`, height: `${Math.max(0, paginaHoogte - y)}px` });
            document.documentElement.classList.add("scroll-snap");
        },
        // Staat de scroll (bijna) stil tussen twee rustpunten, dan rustig door naar het volgende in de scrollrichting.
        naRust = () => {
            if (bezig || lenis.isTouching) return;
            const p = positie();
            if (stukBij(p) < 0) {
                const y = doel(p, richting);
                if (y != null) ga(y);
            }
        };

    meet();
    window.addEventListener("resize", meet);
    new ResizeObserver(meet).observe(document.body);
    if (!lenis) return;

    // Met Lenis scrolt de pagina vrij, met de gewone naloop. Pas als die bijna is uitgelopen (een tijdje geen wiel of touch meer en weinig snelheid),
    // glijdt hij naar het volgende rustpunt. Nieuwe invoer onderbreekt dat glijden: Lenis neemt het dan gewoon weer over.
    lenis.on("virtual-scroll", () => {
        laatsteInvoer = performance.now();
        bezig = false;
    });
    vorige = positie();
    lenis.on("scroll", () => {
        const p = positie();
        if (p != vorige) richting = Math.sign(p - vorige);
        vorige = p;
        clearTimeout(wachter);
        wachter = setTimeout(naRust, 150);
        if (performance.now() - laatsteInvoer > 120 && Math.abs(lenis.velocity) < 2) naRust();
    });
    window.addEventListener("touchend", () => { clearTimeout(wachter); wachter = setTimeout(naRust, 150); }, { passive: true });
}

// Na js/programs.js, dat de laatste sectie in zijn blok kan zetten.
document.addEventListener("DOMContentLoaded", setupSnap);
