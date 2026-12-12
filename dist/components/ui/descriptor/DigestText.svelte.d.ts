import { SvelteComponent } from "svelte";
declare const __propDef: {
    props: {
        value: string;
        head?: number | undefined;
        tail?: number | undefined;
        copy?: boolean | undefined;
        href?: string | undefined;
        label?: string | undefined;
    };
    events: {
        [evt: string]: CustomEvent<any>;
    };
    slots: {};
    exports?: {} | undefined;
    bindings?: string | undefined;
};
export type DigestTextProps = typeof __propDef.props;
export type DigestTextEvents = typeof __propDef.events;
export type DigestTextSlots = typeof __propDef.slots;
export default class DigestText extends SvelteComponent<DigestTextProps, DigestTextEvents, DigestTextSlots> {
}
export {};
