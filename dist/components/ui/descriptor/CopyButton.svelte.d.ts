import { SvelteComponent } from "svelte";
declare const __propDef: {
    props: {
        text: string;
        label?: string | undefined;
        size?: "sm" | "md" | undefined;
    };
    events: {
        copied: CustomEvent<string>;
    } & {
        [evt: string]: CustomEvent<any>;
    };
    slots: {};
    exports?: {} | undefined;
    bindings?: string | undefined;
};
export type CopyButtonProps = typeof __propDef.props;
export type CopyButtonEvents = typeof __propDef.events;
export type CopyButtonSlots = typeof __propDef.slots;
export default class CopyButton extends SvelteComponent<CopyButtonProps, CopyButtonEvents, CopyButtonSlots> {
}
export {};
