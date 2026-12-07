import "./scrolly.css";
import { mount, type ChartController } from "../main";
import type { ChartHighlight } from "../chart/CoastiCanvas";

interface StoryStep {
    id: string;
    title: string;
    text: string;
    highlight: ChartHighlight | null;
}

// A story line can carry a link as `[[label|https://…]]`; everything else stays
// plain text so the story content never has to be trusted as markup.
const linkToken = /\[\[([^\]|]+)\|(https?:\/\/[^\]]+)\]\]/g;

function renderStoryLine(line: string): Node[] {
    const nodes: Node[] = [];
    let cursor = 0;
    for (const match of line.matchAll(linkToken)) {
        if (match.index > cursor) {
            nodes.push(document.createTextNode(line.slice(cursor, match.index)));
        }
        const link = document.createElement("a");
        link.href = match[2];
        link.textContent = match[1];
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        nodes.push(link);
        cursor = match.index + match[0].length;
    }
    if (cursor < line.length) nodes.push(document.createTextNode(line.slice(cursor)));
    return nodes;
}

function renderStoryText(element: HTMLParagraphElement, markup: string): void {
    element.replaceChildren();
    markup.split(/<br\s*\/?>/gi).forEach((line, index) => {
        if (index > 0) element.append(document.createElement("br"));
        element.append(...renderStoryLine(line));
    });
}

function isCoastiLogo(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    return target.closest('[data-logo-component="coasti"]') !== null;
}

const logoHighlight: ChartHighlight = { kind: "logo" };

/**
 * The story, authored step by step.
 *
 * - `text`: plain text, with `<br>` line breaks and `[[label|url]]` links.
 * - `highlight`: chart focus while the step is active — an `architecture` or
 *   `component` id, `logo` for the overview, or `null` to leave the chart sharp.
 * - `id`: free-form; only used to identify the step.
 */
const storySteps: StoryStep[] = [
    {
        id: "overview",
        title: "coasti im Detail",
        text: "coasti ist eine Software-Harmonie aus verschiedenen Open-Source-Komponenten. Im Kern definiert coasti einen Standard, um die Bauteile so zu strukturieren, dass sie gut zusammenarbeiten.<br>Im folgenden gehen wir die wichtigsten Bausteine durch.<br>Um zu beginnen, scrolle einfach nach unten.",
        highlight: null,
    },
    // The three servers, top to bottom.
    {
        id: "frontend-server",
        title: "Ein dedizierter Frontend-Server",
        text: "stellt Superset-Dashboards und Diagramme für Endnutzer:innen bereit. Er erhält nur die aufbereiteten Berichtsdaten vom Backend. So kommen nur relevante Details in die BI-Berichte.",
        highlight: { kind: "architecture", id: "frontend-server" },
    },
    {
        id: "backend-server",
        title: "Der Backend-Server",
        text: "führt Datenübernahme, Speicherung, Transformation und Orchestrierung aus. Hier werden die Berichtsdaten aufbereitet, ohne Quellsysteme für das Frontend freizugeben. So bleiben sensible Daten des dem operativen Betrieb stark isoliert und geschützt.",
        highlight: { kind: "architecture", id: "backend-server" },
    },
    {
        id: "source-server",
        title: "Quellserver",
        text: "beherbergen Fachverfahren und die operative Daten, die in der BI-Auswertung genutzt werden. Das Backend kopiert ausgewählte Teile der Daten im Rahmen der Ingestion.",
        highlight: { kind: "architecture", id: "source-server" },
    },
    // The three products, left to right.
    {
        id: "first-product",
        title: "Produkte leben nebeneinander",
        text: "Ein coasti-Produkt kombiniert die Daten und Frontend-Bausteine für einen bestimmten Anwendungsfall und setzt in der Regel auf einem bestehenden Fachverfahren auf.<br>coasti skaliert dabei ganz natürlich in die Breite: Produkte leben problemlos nebeneinander.",
        highlight: { kind: "architecture", id: "first-product" },
    },
    {
        id: "second-product",
        title: "",
        text: "Jedes Produkt besteht aus mehreren Komponenten. Der Aufbau ist immer ähnlich, und die Auswahl der Tools ist den Entwickler:innen des Content-Pakets überlassen.",
        highlight: { kind: "architecture", id: "second-product" },
    },
    {
        id: "third-product",
        title: "",
        text: "Jede:r kann eigene Pakete bauen und beitragen. Die Komponenten eines Pakets lassen sich frei zusammenstellen. Als Starthilfe findet sich in unserem GitHub-Repo ein [[Beispiel für ein Content-Paket|https://github.com/coasti-org/linkfish_genesis_stats]].",
        highlight: { kind: "architecture", id: "third-product" },
    },
    // Product 2's building blocks, Fachverfahren through Frontend-Inhalte.
    {
        id: "second-product",
        title: "Welche Bausteine stecken in einem Content Paket?",
        text: "",
        highlight: { kind: "architecture", id: "second-product" },
    },
    {
        id: "product-2-fachverfahren",
        title: "Fachverfahren",
        text: "sind zwar kein expliziter Teil des Content-Pakets, doch bilden sie die natürliche Datengrundlage.<br>Beispiele für Fachverfahren sind HuH (Haushalt), Lämmkomm Lissa (Soziales), oder Prosoz (Jugend).",
        highlight: { kind: "component", id: "fachverfahren" },
    },
    {
        id: "product-2-fachverfahren_storage",
        title: "Fachverfahren (Storage)",
        text: "Die meisten Fachverfahren bestehen aus einer Benutzeroberfläche und legen ihre Daten in einer Datenbank ab. Diese liegt häufig auf eigenen Servern und spiegelt tagesaktuell den Stand der Sachbearbeitung wider. Content-Pakete greifen ausschließlich lesend zu, und beschränken sich auf eine Teilmenge der Daten.",
        highlight: { kind: "component", id: "fachverfahren_storage" },
    },
    {
        id: "product-2-cp_ingestion",
        title: "Ingestion",
        text: "In der sogenannten „Ingestion“ wird eine Teilmenge der Rohdaten vom Fachverfahren in eine dedizierte Datenbank kopiert. Dies geschieht meist in Nachtläufen, sodass der Betrieb des Fachverfahrens vom Content-Paket unbeeinflusst bleibt. Beliebte Ingestion Tools sind [[Sling|https://slingdata.io/]] oder [[Airbyte|https://airbyte.com/]]. Oft kommen auch einfache Python-Skripte zum Einsatz.",
        highlight: { kind: "component", id: "cp_ingestion" },
    },
    {
        id: "product-2-cp_storage",
        title: "ETL Storage",
        text: "Für die Transformationen wird nun die Kopie der Rohdaten verwendet. Diese wird zusammen mit den aufbereiteten BI-Daten in einer eigenen Datenbank abgelegt. Viele Content-Pakete nutzen eine leichtgewichtige [[DuckDB|https://duckdb.org/]], die keinen dedizierten Server benötigt.",
        highlight: { kind: "component", id: "cp_storage" },
    },
    {
        id: "product-2-cp_transformation",
        title: "Transformation",
        text: "Transformationen bilden die Kernstücke des Content-Pakets und jeder ETL Pipeline ('Extract-Transform-Load'). Hier ist die BI-Logik implementiert: Rohdaten werden bereinigt, verknüpft und aggregiert. Am Ende entstehen aufbereitete Kennzahlen und Dimensionen als Quelldaten für Berichte.<br>Oft kommt hier [[DBT|https://github.com/dbt-labs/dbt]] ('data build tool') zum Einsatz, um Transformationen in SQL zu definieren und zu verdrahten.",
        highlight: { kind: "component", id: "cp_transformation" },
    },
    {
        id: "product-2-cp_orchestration",
        title: "Orchestrierung",
        text: "Alle bisher aufgezählten Komponenten werden durch eine Orchestrierung verbunden; Sie steuert den Ablauf des Content-Pakets.<br>Z.B. sollten Transformationen nur ausgeführt werden, wenn die Rohdaten auch erfolgreich kopiert wurden. Oft kommt [[Apache Hamilton|https://hamilton.apache.org/]] zum Einsatz.",
        highlight: { kind: "component", id: "cp_orchestration" },
    },
    {
        id: "product-2-cp_frontend_content",
        title: "Frontend-Inhalte",
        text: "Eine zentrale Idee von coasti ist, dass alle Inhalte als Quellcode vorliegen, der versionskontrolliert werden kann. So stellen Content-Pakete ihre Berichte als einfache YAML-Dateien bereit, die direkt in Superset importiert werden können.",
        highlight: { kind: "component", id: "cp_frontend_content" },
    },
    // Closing step: no highlight, just a pointer to the documentation.
    {
        id: "outro",
        title: "Das war der coasti Stack im Schnelldurchlauf",
        text: "Für weitere technische Details, wirf gern einen Blick in unsere [[Dokumentation|https://coasti.readthedocs.io/de/latest/]].",
        highlight: null,
    },
];

const firstStep = storySteps[0];

export function mountScrollytelling(target: string | HTMLElement): void {
    const host = typeof target === "string"
        ? document.querySelector<HTMLElement>(target)
        : target;
    if (!host) {
        throw new Error(`Scrollytelling mount target not found: ${String(target)}`);
    }

    host.replaceChildren();
    host.classList.add("coasti-scrollytelling");

    const chartStage = document.createElement("div");
    chartStage.className = "coasti-scrollytelling__chart-stage";
    const chartViewport = document.createElement("div");
    chartViewport.className = "coasti-scrollytelling__chart-viewport";
    const chartHost = document.createElement("div");
    chartHost.className = "coasti-stack-demo coasti-scrollytelling__chart";
    chartViewport.append(chartHost);
    chartStage.append(chartViewport);

    const storyColumn = document.createElement("div");
    storyColumn.className = "coasti-scrollytelling__story";
    storyColumn.lang = "de";
    for (const step of storySteps) {
        const section = document.createElement("section");
        section.className = "coasti-scrollytelling__step";
        section.dataset.storyStep = step.id;
        const heading = document.createElement("h2");
        const text = document.createElement("p");
        heading.textContent = step.title;
        renderStoryText(text, step.text);
        section.append(heading, text);
        storyColumn.append(section);
    }

    const storyFade = document.createElement("div");
    storyFade.className = "coasti-scrollytelling__fade";
    storyFade.setAttribute("aria-hidden", "true");
    host.append(chartStage, storyColumn, storyFade);

    const mouseInputMedia = window.matchMedia("(any-hover: hover) and (any-pointer: fine)");
    // The stacked layout is chosen by orientation, so rotating a device changes
    // how the chart is cropped as well as where the story sits.
    const stackedLayoutMedia = window.matchMedia("(max-aspect-ratio: 1/1)");
    let stackedLayout = stackedLayoutMedia.matches;
    let scrollerActive = !mouseInputMedia.matches;
    let controller: ChartController | undefined;
    let touchOverviewActive = false;
    let activeStep = firstStep;

    const updateHighlight = () => {
        controller?.setHighlight(
            !scrollerActive
                ? null
                : touchOverviewActive
                    ? logoHighlight
                    : activeStep.highlight,
        );
    };

    // The story fade is fixed to the viewport, so it has to know where the
    // scroller's scrollbar starts; the gutter is reserved by the stylesheet.
    const updateScrollbarGutter = () => {
        host.style.setProperty(
            "--coasti-scrollbar-gutter",
            `${host.offsetWidth - host.clientWidth}px`,
        );
    };

    const updateResponsiveMode = () => {
        scrollerActive = !mouseInputMedia.matches;
        stackedLayout = stackedLayoutMedia.matches;
        host.classList.toggle("is-scroller-active", scrollerActive);
        controller?.setScrollerMode(scrollerActive);
        touchOverviewActive = false;
        updateHighlight();
        updateScrollbarGutter();
    };

    controller = mount(chartHost, {
        showLogoTooltip: () => !scrollerActive,
        showTooltips: true,
    });
    updateResponsiveMode();
    mouseInputMedia.addEventListener("change", updateResponsiveMode);

    // Non-mouse devices use an explicit tap handler for the logo overview.
    chartHost.addEventListener("click", (event) => {
        if (!scrollerActive || !isCoastiLogo(event.target)) return;
        touchOverviewActive = !touchOverviewActive;
        updateHighlight();
    });

    const stepById = new Map(storySteps.map((step) => [step.id, step]));
    const observedSteps = Array.from(
        storyColumn.querySelectorAll<HTMLElement>("[data-story-step]"),
    );
    const stepsInFocusBand = new Set<HTMLElement>();

    // Layout knowledge stays in the stylesheet: the observer band is built from
    // the focus line and band size the layout declares, in percentages of the
    // scroller's own height.
    const readPercentVariable = (name: string, fallback: number): number => {
        const raw = window.getComputedStyle(host).getPropertyValue(name).trim();
        const value = Number.parseFloat(raw);
        return Number.isFinite(value) && raw.endsWith("%") ? value : fallback;
    };

    const focusLine = (): number => {
        const bounds = host.getBoundingClientRect();
        return bounds.top +
            bounds.height * (readPercentVariable("--coasti-story-focus-line", 50) / 100);
    };

    const stepCentre = (section: HTMLElement): number => {
        const bounds = section.getBoundingClientRect();
        return bounds.top + bounds.height / 2;
    };

    const activateStep = (step: StoryStep | undefined) => {
        if (!step || step.id === activeStep.id) return;
        activeStep = step;
        touchOverviewActive = false;
        updateHighlight();
    };

    // A step becomes active while its text overlaps the band around the focus
    // line; when several do, the one whose middle is closest to the line wins.
    // Between paragraphs the current step stays, so the story never flickers.
    const activateStepNearestFocus = () => {
        const line = focusLine();
        let closest: HTMLElement | undefined;
        let closestDistance = Infinity;
        for (const section of stepsInFocusBand) {
            const distance = Math.abs(stepCentre(section) - line);
            if (distance >= closestDistance) continue;
            closest = section;
            closestDistance = distance;
        }
        if (!closest) return;
        const stepId = closest.dataset.storyStep;
        activateStep(stepId ? stepById.get(stepId) : undefined);
    };

    let observer: IntersectionObserver | undefined;
    const observeSteps = () => {
        observer?.disconnect();
        stepsInFocusBand.clear();
        const focus = readPercentVariable("--coasti-story-focus-line", 50);
        const band = readPercentVariable("--coasti-story-focus-band", 18);
        observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                const section = entry.target as HTMLElement;
                if (entry.isIntersecting) stepsInFocusBand.add(section);
                else stepsInFocusBand.delete(section);
            });
            activateStepNearestFocus();
        }, {
            root: host,
            // Percentages resolve against the root's own height, so the band
            // follows both the layout breakpoint and viewport changes.
            rootMargin: `-${focus - band / 2}% 0px -${100 - focus - band / 2}% 0px`,
            threshold: 0,
        });
        observedSteps.forEach((section) => observer?.observe(section));
    };

    observeSteps();
    window.addEventListener("resize", () => {
        if (stackedLayoutMedia.matches !== stackedLayout) {
            stackedLayout = stackedLayoutMedia.matches;
            controller?.setScrollerMode(scrollerActive);
            updateHighlight();
        }
        observeSteps();
        updateScrollbarGutter();
    });

    // Scrolled back above the first paragraph, the story previews the chart.
    host.addEventListener("scroll", () => {
        if (host.scrollTop <= 0) activateStep(firstStep);
    }, { passive: true });
}
