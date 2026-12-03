import "./scrolly.css";
import { components, mount, products, servers, type ChartController } from "../main";
import type { ChartHighlight } from "../chart/CoastiCanvas";

interface StoryStep {
    id: string;
    title: string;
    text: string;
    highlight: ChartHighlight | null;
}

function plainText(markup: string): string {
    return markup
        .replace(/<br\s*\/?>/gi, "\n\n")
        .replace(/<[^>]*>/g, "");
}

function renderStoryText(element: HTMLParagraphElement, markup: string): void {
    element.replaceChildren();
    markup.split(/<br\s*\/?>/gi).forEach((line, index) => {
        if (index > 0) element.append(document.createElement("br"));
        element.append(document.createTextNode(line));
    });
}

function isCoastiLogo(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    return target.closest('[data-logo-component="coasti"]') !== null;
}

const introStep: StoryStep = {
    id: "intro",
    title: "",
    text: "Scrolle um mehr zu erfahren!",
    highlight: null,
};

const overviewStep: StoryStep = {
    id: "overview",
    title: "coasti-Stack",
    text: plainText("coasti ist eine Software-Harmonie aus verschiedenen Open-Source-Komponenten. Im Kern definiert coasti einen Standard, um die Bauteile so zu strukturieren, dass sie gut zusammenarbeiten."),
    highlight: null,
};

const logoHighlight: ChartHighlight = { kind: "logo" };

const serverOrder = ["frontend-server", "backend-server", "source-server"];
const serverSteps: StoryStep[] = serverOrder.map((id) => {
    const server = servers.find((item) => item.id === id);
    if (!server) throw new Error(`Missing scrollytelling server: ${id}`);
    return {
        id: server.id,
        title: server.tooltipHeading ?? plainText(server.text),
        text: plainText(server.tooltipText ?? ""),
        highlight: { kind: "architecture", id: server.id },
    };
});

const productSteps: StoryStep[] = [
    {
        id: "first-product",
        title: "Produkte",
        text: "Ein coasti-Produkt kombiniert die Daten und Frontend-Bausteine für einen bestimmten Anwendungsfall und setzt in der Regel auf einem bestehenden Fachverfahren auf.<br>coasti skaliert dabei ganz natürlich in die Breite: Produkte leben problemlos nebeneinander.",
        highlight: { kind: "architecture", id: "first-product" },
    },
    {
        id: "second-product",
        title: "",
        text: "Jedes Produkt besteht aus mehreren Komponenten. Der Aufbau ist immer ähnlich, und wir schauen gleich genauer hin.",
        highlight: { kind: "architecture", id: "second-product" },
    },
    {
        id: "third-product",
        title: "",
        text: "Jede:r kann eigene Pakete bauen und beitragen. Die Komponenten eines Pakets lassen sich frei zusammenstellen. Als Starthilfe findet sich in unserem GitHub-Repo ein Beispiel für ein Content-Paket.",
        highlight: { kind: "architecture", id: "third-product" },
    },
];

const productTwo = products.find((product) => product.id === "second-product");
if (!productTwo) throw new Error("Missing Product 2 scrollytelling anchor.");

const productTwoComponentOrder = [
    "fachverfahren",
    "fachverfahren_storage",
    "cp_ingestion",
    "cp_storage",
    "cp_transformation",
    "cp_orchestration",
    "cp_frontend_content",
];

const productTwoComponentSteps: StoryStep[] = productTwoComponentOrder.map((id) => {
    const component = components.find((item) => item.id === id);
    if (!component) throw new Error(`Missing Product 2 component: ${id}`);
    return {
        id: `product-2-${component.id}`,
        title: component.tooltipHeading ?? component.id,
        text: plainText(component.tooltipText ?? ""),
        highlight: { kind: "component", id: component.id },
    };
});

const storySteps = [
    introStep,
    overviewStep,
    ...serverSteps,
    ...productSteps,
    ...productTwoComponentSteps,
];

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

    let controller: ChartController | undefined;
    let logoHovered = false;
    let touchOverviewActive = false;
    let activeStep = introStep;

    const updateHighlight = () => {
        controller?.setHighlight(
            logoHovered || touchOverviewActive ? logoHighlight : activeStep.highlight,
        );
    };

    controller = mount(chartHost, {
        showLogoTooltip: false,
        showTooltips: false,
    });
    controller.setScrollerMode(true);
    updateHighlight();

    // Desktop mouse can hover the logo for the overview. On touch scrollers,
    // use the explicit tap handler below instead of mouse-style pointer hover.
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
        chartHost.addEventListener("pointerover", (event) => {
            if (!isCoastiLogo(event.target) || isCoastiLogo((event as PointerEvent).relatedTarget)) return;
            logoHovered = true;
            updateHighlight();
        });
        chartHost.addEventListener("pointerout", (event) => {
            if (!isCoastiLogo(event.target) || isCoastiLogo((event as PointerEvent).relatedTarget)) return;
            logoHovered = false;
            updateHighlight();
        });
    }

    chartHost.addEventListener("click", (event) => {
        if (!window.matchMedia("(hover: none)").matches || !isCoastiLogo(event.target)) return;
        touchOverviewActive = !touchOverviewActive;
        updateHighlight();
    });

    const stepById = new Map(storySteps.map((step) => [step.id, step]));
    const observer = new IntersectionObserver((entries) => {
        const visibleSteps = entries
            .filter((entry) => entry.isIntersecting)
            .sort((left, right) => right.intersectionRatio - left.intersectionRatio);
        if (visibleSteps.length === 0) {
            if (host.scrollTop < chartStage.offsetHeight && activeStep.id !== introStep.id) {
                activeStep = introStep;
                touchOverviewActive = false;
                updateHighlight();
            }
            return;
        }

        const stepId = (visibleSteps[0].target as HTMLElement).dataset.storyStep;
        const step = stepId ? stepById.get(stepId) : undefined;
        if (!step || step.id === activeStep.id) return;
        activeStep = step;
        touchOverviewActive = false;
        updateHighlight();
    }, {
        root: host,
        rootMargin: "-40% 0px -40% 0px",
        threshold: 0,
    });

    storyColumn.querySelectorAll<HTMLElement>("[data-story-step]")
        .forEach((section) => observer.observe(section));

    const hasMouseWheel = window.matchMedia("(any-hover: hover) and (any-pointer: fine)");
    let wheelDelta = 0;
    let wheelLocked = false;
    let wheelUnlockTimer = 0;
    const scheduleWheelUnlock = () => {
        window.clearTimeout(wheelUnlockTimer);
        wheelUnlockTimer = window.setTimeout(() => {
            wheelLocked = false;
        }, 550);
    };

    const stepScrollPositions = () =>
        Array.from(storyColumn.querySelectorAll<HTMLElement>("[data-story-step]"))
            .map((section) => {
                const sectionTop = section.getBoundingClientRect().top -
                    host.getBoundingClientRect().top + host.scrollTop;
                const snapMargin = Number.parseFloat(
                    window.getComputedStyle(section).scrollMarginTop,
                ) || 0;
                return Math.max(0, sectionTop - snapMargin);
            });

    const advanceOneStep = (direction: number) => {
        const positions = stepScrollPositions();
        if (positions.length === 0) return;

        let currentIndex = 0;
        let currentDistance = Infinity;
        positions.forEach((position, index) => {
            const distance = Math.abs(position - host.scrollTop);
            if (distance < currentDistance) {
                currentIndex = index;
                currentDistance = distance;
            }
        });

        const nextIndex = Math.max(0, Math.min(positions.length - 1, currentIndex + direction));
        if (nextIndex === currentIndex) return;

        wheelLocked = true;
        host.scrollTo({ top: positions[nextIndex], behavior: "smooth" });
        scheduleWheelUnlock();
    };

    host.addEventListener("wheel", (event: WheelEvent) => {
        if (!hasMouseWheel.matches || event.ctrlKey ||
            Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;

        event.preventDefault();
        if (wheelLocked) {
            wheelDelta = 0;
            scheduleWheelUnlock();
            return;
        }

        wheelDelta += event.deltaY;
        if (Math.abs(wheelDelta) < 80) return;

        const direction = Math.sign(wheelDelta);
        wheelDelta = 0;
        advanceOneStep(direction);
    }, { passive: false });

}
