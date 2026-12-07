// Coordinates and renders the complete Coasti architecture canvas.
import * as d3 from "d3";
import { CoordinateSystem, type CanvasLayout, type CanvasPadding } from "./CoordinateSystem";
import { SvgComponent, type ComponentAnchor } from "./SvgComponent";
import { ArchitectureComponent, type ArchitectureComponentAnchor } from "./ArchitectureComponent";
import { LogoComponent, type LogoConfiguration } from "./LogoComponent";
import { Tooltip } from "./Tooltip";
import { FlowParticles, type FlowSegment } from "./FlowParticles";
import {
    CombinedHoverRegion,
    type CombinedHoverRegionAnchor,
} from "./CombinedHoverRegion";
import {
    attachSvgFocusFilterBridge,
    needsSvgFocusFilterBridge,
} from "./svgFocusFilter";
import { isScrollerMode } from "./interactionMode";

export type ChartHighlight =
    | { kind: "component"; id: string }
    | { kind: "architecture"; id: string }
    | { kind: "logo" };

export class CoastiCanvas {
    private readonly coordinates: CoordinateSystem;
    private readonly wrapper: HTMLElement;
    private readonly layout: CanvasLayout;
    private readonly components: ComponentAnchor[];
    private readonly servers: ArchitectureComponentAnchor[];
    private readonly products: ArchitectureComponentAnchor[];
    private readonly logoConfiguration: LogoConfiguration | undefined;
    private readonly flowSegments: FlowSegment[];
    private readonly hoverRegions: CombinedHoverRegionAnchor[];
    private readonly padding: CanvasPadding;
    private svgNode: SVGSVGElement | null = null;
    private readonly onLogoHoverChange: ((hovered: boolean) => void) | undefined;
    private readonly showLogoTooltip: boolean | (() => boolean);
    private readonly showTooltips: boolean;
    private activeHighlight: Element | null = null;

    constructor(
        wrapper: HTMLElement,
        layout: CanvasLayout,
        dimensions: { scale: number; padding: CanvasPadding },
        components: ComponentAnchor[],
        servers: ArchitectureComponentAnchor[],
        products: ArchitectureComponentAnchor[],
        logoConfiguration: LogoConfiguration | undefined,
        flowSegments: FlowSegment[],
        hoverRegions: CombinedHoverRegionAnchor[],
        options: {
            onLogoHoverChange?: (hovered: boolean) => void;
            showLogoTooltip?: boolean | (() => boolean);
            showTooltips?: boolean;
        } = {},
    ) {
        this.wrapper = wrapper;
        this.layout = layout;
        this.components = components;
        this.servers = servers;
        this.products = products;
        this.logoConfiguration = logoConfiguration;
        this.flowSegments = flowSegments;
        this.hoverRegions = hoverRegions;
        this.padding = dimensions.padding;
        this.onLogoHoverChange = options.onLogoHoverChange;
        this.showLogoTooltip = options.showLogoTooltip ?? true;
        this.showTooltips = options.showTooltips ?? true;
        this.coordinates = new CoordinateSystem(dimensions);
    }

    render(): this {
        const svg = d3
            .select(this.wrapper)
            .append("svg")
            .attr("class", "coasti-canvas")
            .attr("viewBox", this.coordinates.canvasViewBox(this.layout))
            .attr("role", "img")
            .attr("aria-label", "Coasti stack component layout");
        this.svgNode = svg.node();

        svg.append("rect")
            .attr("class", "canvas-background")
            .attr("width", this.coordinates.toSvgUnits(
                this.layout.matrixWidth +
                this.padding.left + this.padding.right,
            ))
            .attr("height", this.coordinates.toSvgUnits(
                this.layout.matrixHeight +
                this.padding.top + this.padding.bottom,
            ));

        const tooltip = new Tooltip(this.showTooltips);
        if (this.logoConfiguration) {
            new LogoComponent(
                svg.append("g").attr("class", "logo-layer"),
                this.coordinates,
                tooltip,
                {
                    tooltipHeading: this.logoConfiguration.tooltipHeading,
                    tooltipText: this.logoConfiguration.tooltipText,
                    matrixWidth: this.layout.matrixWidth,
                    matrixHeight: this.layout.matrixHeight,
                    x: this.logoConfiguration.x,
                    y: this.logoConfiguration.y,
                    onHoverChange: this.onLogoHoverChange,
                    showTooltip: this.showLogoTooltip,
                },
            ).render();
        }
        new FlowParticles(
            svg.append("g").attr("class", "flow-layer"),
            this.coordinates,
            this.flowSegments,
        ).render();
        this.renderComponents(svg, tooltip);
        if (needsSvgFocusFilterBridge()) {
            attachSvgFocusFilterBridge(svg.node()!);
        }
        return this;
    }

    setHighlight(highlight: ChartHighlight | null): void {
        if (!this.svgNode) return;

        if (this.activeHighlight) {
            this.dispatchProgrammaticHover(this.activeHighlight, false);
            this.activeHighlight = null;
        }
        if (!highlight) return;

        const selector = highlight.kind === "component"
            ? `[data-component="${CSS.escape(highlight.id)}"]`
            : highlight.kind === "architecture"
                ? `[data-architecture-component="${CSS.escape(highlight.id)}"]`
                : '[data-logo-component="coasti"]';
        const target = this.svgNode.querySelector(selector);
        if (!target) {
            throw new Error(`No chart element matches highlight: ${selector}`);
        }

        this.activeHighlight = target;
        this.dispatchProgrammaticHover(target, true);
    }

    clearHighlight(): void {
        this.setHighlight(null);
    }

    setScrollerMode(enabled: boolean): void {
        if (!this.svgNode) return;

        this.svgNode.classList.toggle("is-scroller-mode", enabled);
        // Crop unused outer breathing room without rescaling individual elements.
        this.svgNode.setAttribute(
            "viewBox",
            this.coordinates.canvasViewBox(
                this.layout,
                enabled
                    ? {
                        left: 18,
                        right: 12,
                        top: 12,
                        // Matches the stacked layout in scrolly.css.
                        bottom: window.matchMedia("(max-aspect-ratio: 1/1)").matches ? 6 : 12,
                    }
                    : undefined,
            ),
        );
        this.clearHighlight();
        if (enabled) {
            this.svgNode.querySelectorAll<Element>(
                ".component, .architecture-component, .logo-component, .component-hover-region",
            ).forEach((target) => this.dispatchProgrammaticHover(target, false));
        }
    }

    private dispatchProgrammaticHover(target: Element, hovered: boolean): void {
        target.dispatchEvent(new CustomEvent("coasti:programmatic-hover", {
            bubbles: true,
            detail: { hovered },
        }));
    }

    private renderComponents(svg: d3.Selection<SVGSVGElement, unknown, null, undefined>, tooltip: Tooltip): void {
        const componentLayer = svg.append("g").attr("class", "component-layer");
        this.components.forEach((anchor) => {
            new SvgComponent(
                componentLayer,
                anchor,
                this.coordinates,
                tooltip,
                anchor.tooltipHeading,
                anchor.tooltipText,
            ).render();
        });
        const serverLayer = svg
            .append("g")
            .attr("class", "architecture-component-layer server-layer");
        this.servers.forEach((anchor) => {
            new ArchitectureComponent(
                serverLayer,
                anchor,
                this.coordinates,
                tooltip,
                componentLayer,
            ).render();
        });
        const productLayer = svg
            .append("g")
            .attr("class", "architecture-component-layer product-layer");
        this.products.forEach((anchor) => {
            new ArchitectureComponent(
                productLayer,
                anchor,
                this.coordinates,
                tooltip,
                componentLayer,
            ).render();
        });
        // Regions sit on top of the building blocks so the whole area, gaps
        // included, acts as a single hover target.
        const hoverRegionLayer = svg
            .append("g")
            .attr("class", "hover-region-layer");
        this.hoverRegions.forEach((region) => {
            new CombinedHoverRegion(
                hoverRegionLayer,
                componentLayer,
                region,
                this.components,
                [...this.servers, ...this.products],
                this.coordinates,
                tooltip,
            ).render();
        });
        this.previewComponentBlur(svg, componentLayer);
    }

    /**
     * Blur the whole chart as soon as the pointer is on the matrix background,
     * using the same classes a component hover sets — only without keeping any
     * block sharp. Moving from there onto a component then sharpens just that
     * block instead of snapping the chart at once.
     */
    private previewComponentBlur(
        svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
        componentLayer: d3.Selection<SVGGElement, unknown, null, undefined>,
    ): void {
        const matrixBackground = svg.select<SVGGElement>(".matrix-background");
        if (matrixBackground.empty()) return;

        const setHovered = (hovered: boolean) => {
            if (isScrollerMode(matrixBackground.node())) return;
            svg.classed("has-hovered", hovered)
                .classed("has-component-hovered", hovered);
            componentLayer.classed("has-hovered", hovered);
        };

        matrixBackground
            .on("pointerenter", () => setHovered(true))
            .on("pointerleave", () => setHovered(false));
    }
}
