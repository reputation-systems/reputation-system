import { SvelteComponent } from "svelte";
declare const __propDef: {
    props: {
        locked: boolean;
        showText?: boolean | undefined;
    };
    events: {
        [evt: string]: CustomEvent<any>;
    };
    slots: {};
    exports?: {} | undefined;
    bindings?: string | undefined;
};
export type LockBadgeProps = typeof __propDef.props;
export type LockBadgeEvents = typeof __propDef.events;
export type LockBadgeSlots = typeof __propDef.slots;
export default class LockBadge extends SvelteComponent<LockBadgeProps, LockBadgeEvents, LockBadgeSlots> {
}
export {};
