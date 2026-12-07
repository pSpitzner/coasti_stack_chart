// Renders interactive product building blocks loaded from supplied SVG assets.
import * as d3 from "d3";
import { CoordinateSystem } from "./CoordinateSystem";
import { Tooltip } from "./Tooltip";
import { setGroupLinked } from "./groupLinking";
import { isScrollerMode } from "./interactionMode";
import { focusLayerClass } from "./svgFocusFilter";

export interface ComponentAnchor {
    id: string;
    // Optional: components that are covered by a combined hover region leave
    // the tooltip to that region instead of defining their own.
    tooltipHeading?: string;
    tooltipText?: string;
    x: number;
    y: number;
    width: number;
    height: number;
    // Elements sharing a group stay in focus together while any of them is hovered.
    group?: string;
}
const svgFiles = import.meta.glob("../../components/*.svg", {
    eager: true,
    import: "default",
    query: "?url",
}) as Record<string, string>;

function sourceFor(componentId: string): string {
    const filePath = Object.keys(svgFiles).find((path) =>
        path.endsWith(`/${componentId}.svg`),
    );

    if (!filePath) {
        throw new Error(`No SVG component found for ${componentId}.svg`);
    }

    return svgFiles[filePath];
}

export class SvgComponent {
    private readonly group: d3.Selection<SVGGElement, unknown, null, undefined>;
    private readonly layer: d3.Selection<SVGGElement, unknown, null, undefined>;
    private readonly anchor: ComponentAnchor;
    private readonly coordinates: CoordinateSystem;
    private readonly tooltip: Tooltip;
    private readonly tooltipHeading: string | undefined;
    private readonly tooltipText: string | undefined;

    constructor(
        layer: d3.Selection<SVGGElement, unknown, null, undefined>,
        anchor: ComponentAnchor,
        coordinates: CoordinateSystem,
        tooltip: Tooltip,
        tooltipHeading: string | undefined,
        tooltipText: string | undefined,
    ) {
        this.anchor = anchor;
        this.coordinates = coordinates;
        this.layer = layer;
        this.tooltip = tooltip;
        this.tooltipHeading = tooltipHeading;
        this.tooltipText = tooltipText;
        this.group = layer.append("g");
    }

    render(): this {
        const x = this.coordinates.toSvgPosition(this.anchor.x, "x");
        const y = this.coordinates.toSvgPosition(this.anchor.y, "y");
        const width = this.coordinates.toSvgUnits(this.anchor.width);
        const height = this.coordinates.toSvgUnits(this.anchor.height);

        this.group
            .attr("data-hover-group", this.anchor.group ?? null)
            .attr("class", "component")
            .attr("data-component", this.anchor.id)
            .style("--component-x", `${x}px`)
            .style("--component-y", `${y}px`)
            .style("--component-width", `${width}px`)
            .style("--component-height", `${height}px`);

        this.group
            .append("g")
            .attr("class", focusLayerClass)
            .append("image")
            .attr("class", "component-image")
            .attr("href", sourceFor(this.anchor.id))
            .attr("width", width)
            .attr("height", height)
            .attr("preserveAspectRatio", "xMidYMid meet")
            .attr("role", "img")
            .attr("aria-label", this.anchor.id);

        const setHovered = (
            hovered: boolean,
            event?: PointerEvent,
            showTooltip = true,
        ) => {
            this.group.classed("is-hovered", hovered);
            this.layer.classed("has-hovered", hovered);
            const canvas = this.layer.node()?.closest(".coasti-canvas");
            if (canvas) {
                d3.select(canvas)
                    .classed("has-hovered", hovered)
                    .classed("has-component-hovered", hovered);
                // A grouped component behaves like an architecture icon hover so
                // every member of the group blurs the rest of the chart equally.
                if (this.anchor.group) {
                    d3.select(canvas).classed("has-architecture-hovered", hovered);
                    this.layer.classed("has-architecture-hovered", hovered);
                }
            }
            setGroupLinked(canvas, this.anchor.group, hovered);
            if (hovered && showTooltip) {
                if (this.tooltipText !== undefined) {
                    if (event) this.tooltip.show(
                        this.tooltipHeading,
                        this.tooltipText,
                        event,
                        -20,
                        28,
                    );
                    else if (this.group.node()) this.tooltip.showForElement(this.tooltipHeading, this.tooltipText, this.group.node()!);
                }
            } else {
                this.tooltip.hide();
            }
        };

        this.group
            .on("coasti:programmatic-hover", (event) => {
                setHovered(
                    (event as CustomEvent<{ hovered: boolean }>).detail.hovered,
                    undefined,
                    false,
                );
            })
            .on("pointerenter", (event) => {
                if (!isScrollerMode(this.group.node())) setHovered(true, event);
            })
            .on("pointermove", (event) => {
                if (!isScrollerMode(this.group.node())) setHovered(true, event);
            })
            .on("pointerleave", () => {
                if (!isScrollerMode(this.group.node())) setHovered(false);
            })
            .on("focus", () => setHovered(true))
            .on("blur", () => setHovered(false));

        return this;
    }
}
