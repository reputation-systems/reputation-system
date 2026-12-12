import { SvelteComponent } from "svelte";
declare const __propDef: {
    props: {
        kind: "opinion" | "proof-pointer" | "profile" | string;
    };
    events: {
        [evt: string]: CustomEvent<any>;
    };
    slots: {};
    exports?: {} | undefined;
    bindings?: string | undefined;
};
export type ClassBadgeProps = typeof __propDef.props;
export type ClassBadgeEvents = typeof __propDef.events;
export type ClassBadgeSlots = typeof __propDef.slots;
export default class ClassBadge extends SvelteComponent<ClassBadgeProps, ClassBadgeEvents, ClassBadgeSlots> {
}
export {};
