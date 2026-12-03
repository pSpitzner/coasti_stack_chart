import "./scrolly.css";
import { components, hoverRegions, logo, mount, products, servers, type ChartController } from "../main";
import type { ChartHighlight } from "../chart/CoastiCanvas";

interface StoryStep {
    id: string;
    title: string;
    text: string;
    highlight: ChartHighlight | null;
}

interface StoryStepElements {
    step: StoryStep;
    section: HTMLElement;
    heading: HTMLHeadingElement;
    text: HTMLParagraphElement;
}

function plainText(markup: string): string {
    return markup
        .replace(/<br\s*\/?>/gi, "\n\n")
        .replace(/<[^>]*>/g, "");
}

function isCoastiLogo(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    return target.closest('[data-logo-component="coasti"]') !== null;
}

const productSteps: StoryStep[] = products.map((product) => ({
    id: product.id,
    title: "Produkte",
    text: product.id === "third-product"
        ? plainText(hoverRegions.find((region) => region.id === "weitere-column")?.tooltipText ?? "")
        : plainText(products[0]?.tooltipText ?? ""),
    highlight: { kind: "architecture", id: product.id },
}));

const serverOrder = ["frontend-server", "backend-server", "source-server"];
const serverSteps: StoryStep[] = serverOrder.map((id) => {
    const server = servers.find((item) => item.id === id);
    if (!server) throw new Error(`Missing scrollytelling server: ${id}`);
    return {
        id: server.id,
        title: plainText(server.text),
        text: plainText(server.tooltipText ?? ""),
        highlight: { kind: "architecture", id: server.id },
    };
});

const productTwo = products.find((product) => product.id === "second-product");
if (!productTwo) throw new Error("Missing Product 2 scrollytelling anchor.");

const productTwoComponentSteps: StoryStep[] = productTwo.componentIds.map((id) => {
    const component = components.find((item) => item.id === id);
    if (!component) throw new Error(`Missing Product 2 component: ${id}`);
    return {
        id: `product-2-${component.id}`,
        title: component.tooltipHeading ?? component.id,
        text: plainText(component.tooltipText ?? ""),
        highlight: { kind: "component", id: component.id },
    };
});

const introStep: StoryStep = {
    id: "intro",
    title: "",
    text: "Scrolle um mehr zu erfahren",
    highlight: null,
};

const overviewStep: StoryStep = {
    id: "overview",
    title: "coasti-Stack",
    text: plainText(logo.tooltipText),
    highlight: { kind: "logo" },
};

const storySteps = [
    introStep,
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
    const storyFade = document.createElement("div");
    storyFade.className = "coasti-scrollytelling__fade";
    storyFade.setAttribute("aria-hidden", "true");
    const blurSteps = [8, 4, 1];
    for (const edge of ["top", "bottom"] as const) {
        const stripContainer = document.createElement("div");
        stripContainer.className = `coasti-scrollytelling__fade-strips coasti-scrollytelling__fade-strips--${edge}`;
        blurSteps.forEach((blur, index) => {
            const strip = document.createElement("span");
            strip.classList.add(
                "coasti-scrollytelling__fade-strip",
                `coasti-scrollytelling__fade-strip--step-${index + 1}`,
            );
            strip.style.setProperty("--fade-blur", `${blur}px`);
            stripContainer.append(strip);
        });
        storyFade.append(stripContainer);
    }
    const stepElements = new Map<string, StoryStepElements>();
    for (const step of storySteps) {
        const section = document.createElement("section");
        section.className = "coasti-scrollytelling__step";
        section.dataset.storyStep = step.id;
        const heading = document.createElement("h2");
        const text = document.createElement("p");
        heading.textContent = step.title;
        text.textContent = step.text;
        section.append(heading, text);
        storyColumn.append(section);
        stepElements.set(step.id, { step, section, heading, text });
    }
    host.append(chartStage, storyColumn, storyFade);

    let controller: ChartController | undefined;
    let logoHovered = false;
    let touchOverviewActive = false;
    let activeStep = introStep;
    let displayedStepId = introStep.id;

    const renderActiveStep = () => {
        const selectedStep = logoHovered || touchOverviewActive ? overviewStep : activeStep;
        const currentElements = stepElements.get(activeStep.id);
        if (!currentElements) return;

        if (displayedStepId !== activeStep.id) {
            const previousElements = stepElements.get(displayedStepId);
            if (previousElements) {
                previousElements.heading.textContent = previousElements.step.title;
                previousElements.text.textContent = previousElements.step.text;
            }
            displayedStepId = activeStep.id;
        }
        currentElements.heading.textContent = selectedStep.title;
        currentElements.text.textContent = selectedStep.text;
        currentElements.text.classList.toggle(
            "is-intro-prompt",
            selectedStep.id === introStep.id,
        );
        currentElements.section.setAttribute("aria-live", "polite");
        controller?.setHighlight(selectedStep.highlight);
    };

    controller = mount(chartHost, {
        showLogoTooltip: false,
        showTooltips: false,
        onLogoHoverChange: (hovered) => {
            logoHovered = hovered;
            renderActiveStep();
        },
    });
    controller.setScrollerMode(true);
    renderActiveStep();

    // Pointer hover is disabled for chart items in scroller mode. The coasti
    // logo remains the overview trigger and uses the same programmatic hover state.
    chartHost.addEventListener("pointerover", (event) => {
        if (!isCoastiLogo(event.target) || isCoastiLogo((event as PointerEvent).relatedTarget)) return;
        logoHovered = true;
        renderActiveStep();
    });
    chartHost.addEventListener("pointerout", (event) => {
        if (!isCoastiLogo(event.target) || isCoastiLogo((event as PointerEvent).relatedTarget)) return;
        logoHovered = false;
        renderActiveStep();
    });

    // On touchscreens a tap pins the overview until the next tap or story step.
    chartHost.addEventListener("click", (event) => {
        if (!window.matchMedia("(hover: none)").matches || !isCoastiLogo(event.target)) return;
        touchOverviewActive = !touchOverviewActive;
        renderActiveStep();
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
                renderActiveStep();
            }
            return;
        }

        const stepId = (visibleSteps[0].target as HTMLElement).dataset.storyStep;
        const step = stepId ? stepById.get(stepId) : undefined;
        if (!step || step.id === activeStep.id) return;
        activeStep = step;
        touchOverviewActive = false;
        renderActiveStep();
    }, {
        root: host,
        rootMargin: "-40% 0px -40% 0px",
        threshold: 0,
    });

    storyColumn.querySelectorAll<HTMLElement>("[data-story-step]")
        .forEach((section) => observer.observe(section));
}
