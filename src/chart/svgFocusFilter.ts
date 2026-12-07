// WebKit — and therefore every browser on iOS — does not paint the CSS `filter`
// property on SVG child elements, so the hover blur defined in style.css would
// silently disappear there. This bridge mirrors the computed CSS filter onto an
// SVG `filter` attribute, which WebKit does paint. The attribute is applied to
// an inner focus layer that no CSS rule targets, so the CSS declaration can
// never take precedence over it in the cascade. Browsers that already paint CSS
// filters keep using the stylesheet path untouched.

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

/** Element carrying the SVG filter attribute, inside every filter target. */
export const focusLayerClass = "coasti-focus-layer";

const filterTargets = [
    ".component",
    ".architecture-component",
    ".logo-component",
    ".matrix-background",
].join(", ");

interface BlurEffect {
    kind: "blur";
    standardDeviation: number;
}

interface ShadowEffect {
    kind: "drop-shadow";
    dx: number;
    dy: number;
    standardDeviation: number;
    color: string;
    opacity: number;
}

type FilterEffect = BlurEffect | ShadowEffect;

let filterSequence = 0;

/**
 * Chromium ships its own engine on every platform, so an AppleWebKit user agent
 * without a Chromium product token isolates WebKit proper — including Safari and
 * every iOS browser, which all have to use the system engine.
 */
export function needsSvgFocusFilterBridge(): boolean {
    if (typeof navigator === "undefined") return false;
    const userAgent = navigator.userAgent;
    return /AppleWebKit/.test(userAgent) && !/Chrome\/|Chromium\//.test(userAgent);
}

function parseLength(value: string): number | undefined {
    const match = /-?\d*\.?\d+/.exec(value);
    return match ? Number(match[0]) : undefined;
}

/** Splits `blur(4px) drop-shadow(...)` into its top-level filter functions. */
function splitFunctions(value: string): string[] {
    const parts: string[] = [];
    let current = "";
    let depth = 0;
    for (const character of value) {
        if (character === "(") depth += 1;
        else if (character === ")") depth -= 1;
        if (depth === 0 && /\s/.test(character)) {
            if (current) parts.push(current);
            current = "";
            continue;
        }
        current += character;
    }
    if (current) parts.push(current);
    return parts;
}

function parseDropShadow(argument: string): ShadowEffect | undefined {
    const colorMatch = /rgba?\([^)]*\)|hsla?\([^)]*\)|#[0-9a-fA-F]{3,8}/.exec(argument);
    const remainder = colorMatch ? argument.replace(colorMatch[0], " ") : argument;
    const lengths = remainder.match(/-?\d*\.?\d+/g);
    if (!lengths || lengths.length < 2) return undefined;

    const [dx = 0, dy = 0, blurRadius = 0] = lengths.map(Number);
    const color = colorMatch?.[0] ?? "#000";
    const channels = /rgba?\(\s*([\d.]+%?)\s*,\s*([\d.]+%?)\s*,\s*([\d.]+%?)\s*(?:,\s*([\d.]+%?)\s*)?\)/
        .exec(color);
    const alpha = channels?.[4];

    return {
        kind: "drop-shadow",
        dx,
        dy,
        // Verified against Chromium and Gecko: the CSS blur radius maps straight
        // onto the Gaussian deviation, just like the blur() argument.
        standardDeviation: blurRadius,
        color: channels
            ? `rgb(${channels[1]}, ${channels[2]}, ${channels[3]})`
            : color,
        opacity: alpha === undefined
            ? 1
            : alpha.endsWith("%")
                ? Number.parseFloat(alpha) / 100
                : Number(alpha),
    };
}

/** Turns a computed `filter` value into the effects this bridge can recreate. */
function parseComputedFilter(value: string): FilterEffect[] {
    const effects: FilterEffect[] = [];
    for (const part of splitFunctions(value)) {
        const match = /^([\w-]+)\(([\s\S]*)\)$/.exec(part);
        if (!match) continue;

        const [, name, argument] = match;
        if (name === "blur") {
            const standardDeviation = parseLength(argument);
            if (standardDeviation !== undefined) {
                effects.push({ kind: "blur", standardDeviation });
            }
        } else if (name === "drop-shadow") {
            const shadow = parseDropShadow(argument);
            if (shadow) effects.push(shadow);
        }
    }
    return effects;
}

function createElement(ownerDocument: Document, name: string): SVGElement {
    return ownerDocument.createElementNS(SVG_NAMESPACE, name);
}

function appendPrimitive(
    parent: SVGElement,
    name: string,
    attributes: Record<string, string>,
): SVGElement {
    const element = createElement(parent.ownerDocument, name);
    for (const [key, value] of Object.entries(attributes)) {
        element.setAttribute(key, value);
    }
    parent.append(element);
    return element;
}

function buildFilter(ownerDocument: Document, effects: FilterEffect[]): SVGElement {
    const filter = createElement(ownerDocument, "filter");
    filterSequence += 1;
    filter.setAttribute("id", `coasti-focus-filter-${filterSequence}`);
    // Blur and shadows reach well beyond the painted geometry of small icons.
    filter.setAttribute("x", "-50%");
    filter.setAttribute("y", "-50%");
    filter.setAttribute("width", "200%");
    filter.setAttribute("height", "200%");
    filter.setAttribute("color-interpolation-filters", "sRGB");

    let input = "SourceGraphic";
    effects.forEach((effect, index) => {
        const result = `coasti-effect-${index}`;
        if (effect.kind === "blur") {
            appendPrimitive(filter, "feGaussianBlur", {
                in: input,
                stdDeviation: String(effect.standardDeviation),
                result,
            });
            input = result;
            return;
        }

        // CSS paints the shadow behind the element, so merge the tinted,
        // blurred alpha first and the source graphic on top.
        const offset = `${result}-offset`;
        const blur = `${result}-blur`;
        const color = `${result}-color`;
        const shadow = `${result}-shadow`;
        appendPrimitive(filter, "feOffset", {
            in: input,
            dx: String(effect.dx),
            dy: String(effect.dy),
            result: offset,
        });
        appendPrimitive(filter, "feGaussianBlur", {
            in: offset,
            stdDeviation: String(effect.standardDeviation),
            result: blur,
        });
        appendPrimitive(filter, "feFlood", {
            "flood-color": effect.color,
            "flood-opacity": String(effect.opacity),
            result: color,
        });
        appendPrimitive(filter, "feComposite", {
            in: color,
            in2: blur,
            operator: "in",
            result: shadow,
        });
        const merge = appendPrimitive(filter, "feMerge", { result });
        appendPrimitive(merge, "feMergeNode", { in: shadow });
        appendPrimitive(merge, "feMergeNode", { in: input });
        input = result;
    });

    return filter;
}

export function attachSvgFocusFilterBridge(svg: SVGSVGElement): void {
    const ownerDocument = svg.ownerDocument;
    const definitions = new Map<string, SVGElement>();
    const applied = new Map<SVGElement, string>();
    let relevantNodes = new Set<Element>();
    let frame = 0;
    let settleTimer = 0;

    const defs = createElement(ownerDocument, "defs");
    defs.setAttribute("class", "coasti-focus-filter-defs");
    svg.insertBefore(defs, svg.firstChild);
    // style.css keys its filter-transition opt-out on this class: the CSS
    // transition would animate a property that is never painted here. Without
    // it, sync() would sample intermediate blur radii and keep them.
    svg.classList.add("is-svg-focus-bridge");

    const resolve = (effects: FilterEffect[]): SVGElement => {
        const key = JSON.stringify(effects);
        let filter = definitions.get(key);
        if (!filter) {
            filter = buildFilter(ownerDocument, effects);
            defs.append(filter);
            definitions.set(key, filter);
        }
        return filter;
    };

    const release = (host: SVGElement): void => {
        if (!applied.delete(host)) return;
        host.removeAttribute("filter");
    };

    const hasRunningFilterTransition = (target: SVGElement): boolean => {
        if (typeof target.getAnimations !== "function") return false;
        return target.getAnimations().some((animation) =>
            (animation as CSSTransition).transitionProperty === "filter"
        );
    };

    // Safety net in case a filter transition still runs: read the settled value
    // once it has finished rather than the value it happens to be at right now.
    const scheduleSettled = (): void => {
        window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(schedule, 420);
    };

    const pruneDefinitions = (): void => {
        const used = new Set(applied.values());
        for (const [key, filter] of definitions) {
            if (used.has(filter.id)) continue;
            filter.remove();
            definitions.delete(key);
        }
    };

    const collectRelevantNodes = (): void => {
        const nodes = new Set<Element>([svg]);
        svg.querySelectorAll<SVGElement>(filterTargets).forEach((target) => {
            for (
                let node: Element | null = target;
                node && node !== svg;
                node = node.parentElement
            ) {
                nodes.add(node);
            }
        });
        relevantNodes = nodes;
    };

    const sync = (): void => {
        frame = 0;
        for (const host of applied.keys()) {
            if (!host.isConnected) applied.delete(host);
        }
        collectRelevantNodes();

        let deferred = false;
        svg.querySelectorAll<SVGElement>(filterTargets).forEach((target) => {
            if (hasRunningFilterTransition(target)) {
                deferred = true;
                return;
            }

            const focusLayer = Array.from(target.children).find(
                (child): child is SVGElement => child.classList.contains(focusLayerClass),
            );
            const host = focusLayer ?? target;
            const computed = window.getComputedStyle(target).filter;
            // A bridge value can only leak back in when a target doubles as its
            // own host; never treat that as CSS intent.
            if (computed.includes("url(")) {
                release(host);
                return;
            }

            const effects = parseComputedFilter(computed);
            if (effects.length === 0) {
                release(host);
                return;
            }

            const filter = resolve(effects);
            if (applied.get(host) === filter.id) return;
            host.setAttribute("filter", `url(#${filter.id})`);
            applied.set(host, filter.id);
        });

        pruneDefinitions();
        if (deferred) scheduleSettled();
    };

    const schedule = (): void => {
        if (frame !== 0) return;
        frame = window.requestAnimationFrame(sync);
    };

    // Only class changes on the filter targets, their ancestors, or the canvas
    // can alter the computed filter; ignoring the rest keeps the animated flow
    // particles from scheduling a sync on every frame.
    new MutationObserver((records) => {
        const changed = records.some((record) =>
            record.target instanceof Element && relevantNodes.has(record.target)
        );
        if (changed) schedule();
    }).observe(svg, {
        attributes: true,
        attributeFilter: ["class"],
        subtree: true,
    });

    collectRelevantNodes();
    schedule();
}
