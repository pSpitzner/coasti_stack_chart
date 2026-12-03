// Public module entry point for embedding the complete interactive chart.
export {
    components,
    dimensions,
    hoverRegions,
    layout,
    logo,
    mount,
    products,
    servers,
} from "./main";
export type { ChartHighlight } from "./chart/CoastiCanvas";
export type { ChartController, MountOptions } from "./main";
export type { CombinedHoverRegionAnchor } from "./chart/CombinedHoverRegion";
export type { ComponentAnchor } from "./chart/SvgComponent";
export type { ArchitectureComponentAnchor } from "./chart/ArchitectureComponent";
export type { LogoConfiguration } from "./chart/LogoComponent";
