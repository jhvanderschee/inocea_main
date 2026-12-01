// Programma's: staat --programs-pin in de stijl aan, dan blijft de slider midden in beeld, met de secties ervoor en erna of de footer (samen in .programs-block, dat sticky staat),
// en schuift de scroll de kaarten door tot de laatste. Wat niet in beeld past steekt boven en onder uit. Een lege ruimte onder het blok,
// zo hoog als de verschuiving plus de twee remmen, maakt daar plaats voor; daarna scrolt de pagina verder. Het blok is slow-sticky (js/slow-sticky.js):
// het remt zacht af bij aankomst en trekt zacht op bij vertrek, en de kaarten schuiven alleen daartussen, als het blok helemaal stilstaat.
function setupProgramsPin() {
    document.querySelectorAll("div.programs").forEach(div => {
        const
            items = [...div.querySelectorAll("li[data-for]")],
            row = div.querySelector(".tabbable-items"),
            buttons = [...div.querySelectorAll("button[data-for]")],
            section = div.closest("section"),
            main = section.parentElement,
            buren = [section.previousElementSibling, section, section.nextElementSibling].filter(el => el?.tagName == "SECTION"),
            // Zonder sectie erna is de footer de buur eronder: bestaat main alleen uit deze secties, dan gaan main en de footer samen in het blok
            // (zo blijft de footer buiten main) en staat de footer tijdens het doorschuiven onder de slider; wat niet past steekt onder het scherm uit.
            footer = !section.nextElementSibling && main.tagName == "MAIN" && main.nextElementSibling?.tagName == "FOOTER" && [...main.children].every(el => buren.includes(el)) ? main.nextElementSibling : null,
            parts = footer ? [main, footer] : buren,
            stage = document.createElement("div"),
            block = document.createElement("div"),
            room = document.createElement("div"),
            zacht = typeof slowSticky == "function";

        let on = false, top = 0, step = 0, shift = 0, voor = 0, ruimte = 0, stageTop = 0, height = 0, aanloop = 0, uitloop = 0, active = -1, x = null;

        stage.className = "programs-stage";
        block.className = "programs-block slow-sticky";
        room.setAttribute("aria-hidden", "true");

        const
            // Het blok en de lege ruimte staan in een eigen stage: het blok staat sticky zolang de stage duurt.
            wrap = () => {
                parts[0].before(stage);
                block.append(...parts);
                stage.append(block, room);
            },
            unwrap = () => {
                stage.before(...parts);
                stage.remove();
            },
            show = i => {
                if (i == active) return;
                active = i;
                [items, buttons].forEach(array => array.forEach(el => el.classList.toggle("active", el.dataset.for == i)));
                buttons[i].closest("ul").scrollTo(buttons[i].offsetLeft, 0);
            },
            // Alleen rekenen met de scrollpositie: hoever het blok (afgeremd) achterblijft bij waar het zonder sticky zou staan.
            // Tijdens de rem bij aankomst groeit die achterstand tot voor; pas daarna, als het blok stilstaat, schuiven de kaarten.
            place = () => {
                if (!on) return;
                const
                    natural = stageTop - window.scrollY,
                    pinned = zacht ? stickyPositie(natural, natural + height + ruimte, aanloop, uitloop, top, height) : Math.min(Math.max(top, natural), natural + ruimte),
                    next = Math.round(Math.min(shift, Math.max(0, pinned - natural - voor)) * 10) / 10;
                if (next === x) return;
                x = next;
                // Direct op de rij, niet als custom property op de slider: dan hoeft alleen de rij opnieuw gestijld.
                row.style.translate = `${-x}px 0`;
                show(Math.round(x / step));
            },
            measure = () => {
                const pin = getComputedStyle(div).getPropertyValue("--programs-pin").trim() == "1" && items.length > 1;
                if (pin != on) (on = pin) ? wrap() : unwrap();
                active = -1;
                x = null;
                step = on ? items[1].offsetLeft - items[0].offsetLeft : 0;
                shift = step * (items.length - 1);
                if (!on) {
                    room.style.height = "";
                    return row.style.translate = "";
                }
                // De slider midden in beeld (de header is weg tijdens het naar beneden scrollen); het blok mag boven het scherm beginnen,
                // maar schuift op als er anders boven of onder een lege rand in beeld komt die het blok had kunnen vullen.
                // Past de slider ook helemaal in beeld met het blok vanaf de bovenkant, dan blijft de sectie ervoor heel (een paginatitel).
                block.style.removeProperty("--aanloop");
                block.style.removeProperty("--uitloop");
                const
                    stijl = getComputedStyle(block),
                    above = div.getBoundingClientRect().top - block.getBoundingClientRect().top,
                    over = innerHeight - block.offsetHeight;
                height = block.offsetHeight;
                stageTop = stage.getBoundingClientRect().top + window.scrollY;
                aanloop = zacht ? parseFloat(stijl.getPropertyValue("--aanloop")) || 0 : 0;
                uitloop = zacht ? parseFloat(stijl.getPropertyValue("--uitloop")) || 0 : 0;
                top = Math.min(Math.max(0, over), Math.max(Math.min(0, over), (innerHeight - div.offsetHeight) / 2 - above));
                if (top < 0 && above + div.offsetHeight <= innerHeight) top = 0;
                block.style.setProperty("--top", `${top}px`);
                // De rem bij aankomst begint niet boven de bovenkant van de pagina, anders staat de rij bij het laden al verschoven.
                if (aanloop * innerHeight / 2 > stageTop - top) {
                    aanloop = Math.max(0, 2 * (stageTop - top) / innerHeight);
                    block.style.setProperty("--aanloop", aanloop);
                }
                // Met de footer eindigt het blok op de bodem van de pagina: de rem aan het eind reikt niet tot daar, anders blijft onder de footer een strook leeg.
                if (footer && uitloop * innerHeight / 2 > top - over) {
                    uitloop = Math.max(0, 2 * (top - over) / innerHeight);
                    block.style.setProperty("--uitloop", uitloop);
                }
                // De rem bij aankomst loopt tot een halve zone voorbij het vastzetpunt, die bij vertrek begint een halve zone ervoor:
                // de lege ruimte groeit met beide, zodat de kaarten even ver schuiven terwijl het blok stilstaat.
                voor = aanloop * innerHeight / 2;
                ruimte = voor + shift + uitloop * innerHeight / 2;
                room.style.height = `${ruimte}px`;
                if (zacht) slowSticky(block);
                place();
            },
            // Een nummer of pijl scrolt naar de plek van die kaart.
            go = i => {
                const y = stageTop - top + voor + Math.max(0, Math.min(items.length - 1, i)) * step;
                window.lenis ? window.lenis.scrollTo(y) : window.scrollTo({ top: y, behavior: "smooth" });
            };

        // Vast in beeld sturen nummers en pijlen de scroll, niet de switcher.
        div.addEventListener("click", e => {
            const button = on && e.target.closest("button[data-for], button[data-dir]");
            if (!button) return;
            e.stopPropagation();
            go(button.dataset.for ? +button.dataset.for : active + +button.dataset.dir);
        }, true);

        // Staat het blok vast zonder boven het scherm uit te steken, dan beweegt er verticaal niets en blijft de header staan (js/hasscrolled.js).
        window.headerBlijft = () => {
            if (!on || top < 0) return false;
            const natural = stageTop - window.scrollY;
            return natural <= top && natural + height + ruimte >= top + height;
        };

        if (window.lenis) window.lenis.on("scroll", place);
        else window.addEventListener("scroll", place, { passive: true });
        window.addEventListener("resize", measure);
        new ResizeObserver(() => on && measure()).observe(block);
        measure();
    });
}

// Na alle scripts, zodat js/slow-sticky.js er is.
document.addEventListener("DOMContentLoaded", setupProgramsPin);

// Smalle schermen: staat --programs-swipe in de stijl aan, dan is de rij kaarten native horizontaal scrollbaar met scroll-snap.
// Dit script laat alleen de nummers meelopen met de kaart in beeld en laat een tik op een nummer (of pijl) naar die kaart scrollen.
function setupProgramsSwipe() {
    document.querySelectorAll("div.programs").forEach(div => {
        const
            items = [...div.querySelectorAll("li[data-for]")],
            row = div.querySelector(".tabbable-items"),
            buttons = [...div.querySelectorAll("button[data-for]")],
            swipe = () => getComputedStyle(div).getPropertyValue("--programs-swipe").trim() == "1" && items.length > 1,
            show = i => {
                if (items[i].classList.contains("active")) return;
                [items, buttons].forEach(array => array.forEach(el => el.classList.toggle("active", el.dataset.for == i)));
                buttons[i].closest("ul").scrollTo(buttons[i].offsetLeft, 0);
            },
            index = () => Math.round(row.scrollLeft / (items[1].offsetLeft - items[0].offsetLeft));

        row.addEventListener("scroll", () => swipe() && show(Math.max(0, Math.min(items.length - 1, index()))), { passive: true });
        buttons.forEach(button => button.addEventListener("click", () => {
            if (!swipe() || !button.dataset.for) return;
            row.scrollTo({ left: items[button.dataset.for].offsetLeft - items[0].offsetLeft, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        }));
        window.addEventListener("resize", () => { if (!swipe()) row.scrollLeft = 0; });
    });
}

document.addEventListener("DOMContentLoaded", setupProgramsSwipe);
