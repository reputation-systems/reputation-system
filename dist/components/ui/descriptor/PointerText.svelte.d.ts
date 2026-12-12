import { SvelteComponent } from "svelte";
declare const __propDef: {
    props: {
        value: string;
        selfId?: string | undefined;
        proofs?: Map<string, unknown> | undefined;
    };
    events: {
        openProof: CustomEvent<string>;
    } & {
        [evt: string]: CustomEvent<any>;
    };
    slots: {};
    exports?: {} | undefined;
    bindings?: string | undefined;
};
export type PointerTextProps = typeof __propDef.props;
export type PointerTextEvents = typeof __propDef.events;
export type PointerTextSlots = typeof __propDef.slots;
export default class PointerText extends SvelteComponent<PointerTextProps, PointerTextEvents, PointerTextSlots> {
}
export {};
