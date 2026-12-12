import { SvelteComponent } from "svelte";
declare const __propDef: {
    props: {
        positive: boolean;
        showText?: boolean | undefined;
    };
    events: {
        [evt: string]: CustomEvent<any>;
    };
    slots: {};
    exports?: {} | undefined;
    bindings?: string | undefined;
};
export type PolarityBadgeProps = typeof __propDef.props;
export type PolarityBadgeEvents = typeof __propDef.events;
export type PolarityBadgeSlots = typeof __propDef.slots;
export default class PolarityBadge extends SvelteComponent<PolarityBadgeProps, PolarityBadgeEvents, PolarityBadgeSlots> {
}
export {};
