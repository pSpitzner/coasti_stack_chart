// Renders interactive architecture icons, labels, tooltips, and linked component highlighting.
import * as d3 from "d3";
import { CoordinateSystem } from "./CoordinateSystem";
import { Tooltip } from "./Tooltip";
import { setGroupLinked } from "./groupLinking";
import { isScrollerMode } from "./interactionMode";
import { focusLayerClass } from "./svgFocusFilter";
// Architecture icons are inlined as markup because they are parsed into the
// chart. Only the icons the layout uses are imported: the folder also holds the
// artwork the block SVGs were built from, which must not end up in the bundle.
import boxIcon from "../../icons/box_free.svg?raw";
import serverIcon from "../../icons/server-logo.svg?raw";

const iconSources: Record<string, string> = {
    box: boxIcon,
    "server-logo": serverIcon,
    "server-logo-gray": serverIcon,
};

export type ArchitectureTextPosition = "left" | "right" | "above" | "below";
export type ArchitectureTextAlign = "left" | "center" | "right";

export interface ArchitectureComponentAnchor {
    id: string;
    iconId: string;
    text: string;
    // Optional: icons covered by a combined hover region leave the tooltip to
    // that region instead of defining their own.
    tooltipHeading?: string;
    tooltipText?: string;
    componentIds: string[];
    x: number;
    y: number;
    iconWidth?: number;
    iconHeight?: number;
    textPosition?: ArchitectureTextPosition;
    textAlign?: ArchitectureTextAlign;
    textGap?: number;
    // Elements sharing a group stay in focus together while any of them is hovered.
    group?: string;
}

const defaultArchitectureOptions = {
    iconWidth: 17,
    iconHeight: 12,
    textPosition: "left" as ArchitectureTextPosition,
    textAlign: "right" as ArchitectureTextAlign,
    textGap: 4,
};

function sourceFor(iconId: string): string {
    const source = iconSources[iconId];
    if (!source) {
        throw new Error(`No architecture icon found for ${iconId}.svg`);
    }
    return source;
}

export class ArchitectureComponent {
    private readonly group: d3.Selection<SVGGElement, unknown, null, undefined>;
    private readonly anchor: ArchitectureComponentAnchor;
    private readonly coordinates: CoordinateSystem;
    private readonly tooltip: Tooltip;
    private readonly componentLayer: d3.Selection<SVGGElement, unknown, null, undefined>;

    constructor(
        layer: d3.Selection<SVGGElement, unknown, null, undefined>,
        anchor: ArchitectureComponentAnchor,
        coordinates: CoordinateSystem,
        tooltip: Tooltip,
        componentLayer: d3.Selection<SVGGElement, unknown, null, undefined>,
    ) {
        this.anchor = anchor;
        this.coordinates = coordinates;
        this.tooltip = tooltip;
        this.componentLayer = componentLayer;
        this.group = layer.append("g");
    }

    render(): this {
        const x = this.coordinates.toSvgPosition(this.anchor.x, "x");
        const y = this.coordinates.toSvgPosition(this.anchor.y, "y");
        const iconWidth = this.coordinates.toSvgUnits(
            this.anchor.iconWidth ?? defaultArchitectureOptions.iconWidth,
        );
        const iconHeight = this.coordinates.toSvgUnits(
            this.anchor.iconHeight ?? defaultArchitectureOptions.iconHeight,
        );
        const textGap = this.coordinates.toSvgUnits(
            this.anchor.textGap ?? defaultArchitectureOptions.textGap,
        );
        const iconCenterX = x + iconWidth / 2;
        const iconCenterY = y + iconHeight / 2;
        const focusLayer = this.group.append("g").attr("class", focusLayerClass);
        const text = focusLayer
            .append("text")
            .attr("class", "architecture-component-text")
            .style("--architecture-text-size", "18px");

        const textLines = this.anchor.text.split(/<br\s*\/?\s*>/i);
        textLines.forEach((line, index) => {
            text.append("tspan")
                .attr("dy", index === 0 ? 0 : "1.2em")
                .text(line);
        });

        this.group
            .attr("data-hover-group", this.anchor.group ?? null)
            .attr("class", "architecture-component")
            .attr("data-architecture-component", this.anchor.id)
            .attr("role", "group")
            .attr("aria-label", this.anchor.text);

        const iconDocument = new DOMParser().parseFromString(
            sourceFor(this.anchor.iconId)
                .replace(/<\?xml[^>]*\?>/i, "")
                .replace(/<!DOCTYPE[\s\S]*?>/i, ""),
            "image/svg+xml",
        );
        if (iconDocument.documentElement.localName === "parsererror") {
            throw new Error(`Could not parse ${this.anchor.iconId}.svg`);
        }
        const icon = document.importNode(
            iconDocument.documentElement,
            true,
        ) as unknown as SVGSVGElement;
        icon.setAttribute("class", "architecture-component-icon");
        icon.setAttribute("x", String(x));
        icon.setAttribute("y", String(y));
        icon.setAttribute("width", String(iconWidth));
        icon.setAttribute("height", String(iconHeight));
        icon.setAttribute("preserveAspectRatio", "xMidYMid meet");
        icon.setAttribute("role", "img");
        icon.setAttribute("aria-label", `${this.anchor.text} icon`);
        focusLayer.node()?.appendChild(icon);

        switch (this.anchor.textPosition ?? defaultArchitectureOptions.textPosition) {
            case "left":
                text.attr("x", x - textGap).attr("y", iconCenterY)
                    .attr("text-anchor", textAnchor(this.anchor.textAlign ?? defaultArchitectureOptions.textAlign))
                    .attr("dominant-baseline", "middle");
                text.selectAll("tspan").attr("dy", (_, index) =>
                    index === 0 ? "-0.6em" : "1.2em",
                );
                break;
            case "right":
                text.attr("x", x + iconWidth + textGap).attr("y", iconCenterY)
                    .attr("text-anchor", textAnchor(this.anchor.textAlign ?? "left"))
                    .attr("dominant-baseline", "middle");
                text.selectAll("tspan").attr("dy", (_, index) =>
                    index === 0 ? "-0.6em" : "1.2em",
                );
                break;
            case "above":
                text.attr("x", iconCenterX).attr("y", y - textGap)
                    .attr("text-anchor", textAnchor(this.anchor.textAlign ?? "center"))
                    .attr("dominant-baseline", "auto");
                break;
            case "below":
                text.attr("x", iconCenterX).attr("y", y + iconHeight + textGap)
                    .attr("text-anchor", textAnchor(this.anchor.textAlign ?? "center"))
                    .attr("dominant-baseline", "hanging");
                break;
        }

        text.selectAll("tspan").attr("x", text.attr("x"));

        const bounds = this.group.node()?.getBBox();
        if (bounds) {
            this.group
                .append("rect")
                .attr("class", "architecture-component-hit-area")
                .attr("x", bounds.x - 2)
                .attr("y", bounds.y - 2)
                .attr("width", bounds.width + 4)
                .attr("height", bounds.height + 4)
                .attr("fill", "transparent");
        }

        const setHovered = (
            hovered: boolean,
            event?: PointerEvent,
            showTooltip = true,
        ) => {
            this.group.classed("is-hovered", hovered);
            const architectureLayer = this.group.node()?.parentElement;
            if (architectureLayer) {
                d3.select(architectureLayer).classed("has-architecture-hovered", hovered);
            }
            const canvas = this.group.node()?.closest(".coasti-canvas");
            if (canvas) {
                d3.select(canvas).classed("has-architecture-hovered", hovered);
            setGroupLinked(canvas, this.anchor.group, hovered);
            }
            this.componentLayer.classed("has-architecture-hovered", hovered);
            const linkedComponentIds = this.anchor.componentIds;
            this.componentLayer
                .selectAll<SVGGElement, unknown>(".component")
                .classed("is-architecture-linked", function () {
                    return hovered && linkedComponentIds.includes(
                        this.getAttribute("data-component") ?? "",
                    );
                });
            if (hovered && showTooltip) {
                if (this.anchor.tooltipText !== undefined) {
                    if (event) {
                        this.tooltip.show(
                            this.anchor.tooltipHeading,
                            this.anchor.tooltipText,
                            event,
                            -140,
                            28,
                        );
                    } else if (this.group.node()) {
                        this.tooltip.showForElement(
                            this.anchor.tooltipHeading,
                            this.anchor.tooltipText,
                            this.group.node()!,
                        );
                    }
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

function textAnchor(alignment: ArchitectureTextAlign): "start" | "middle" | "end" {
    return alignment === "left"
        ? "start"
        : alignment === "right"
            ? "end"
            : "middle";
}
