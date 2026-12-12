type Navigator = (page: string) => void;
/** Registers how the application opens a page ("types" is the page of the known types). */
export declare function setNavigator(fn: Navigator | null): void;
export declare function navigateToTypes(href?: string | undefined): void;
export {};
