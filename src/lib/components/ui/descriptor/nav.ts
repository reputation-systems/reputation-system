// Navigation hook for the shared components. The library does not know how an application
// moves between pages (the web app uses a `currentPage` store, not URLs), so the application
// registers a function with `setNavigator`. Without one, a link only changes the URL hash.
type Navigator = (page: string) => void;

let navigator: Navigator | null = null;

/** Registers how the application opens a page ("types" is the page of the known types). */
export function setNavigator(fn: Navigator | null) {
    navigator = fn;
}

export function navigateToTypes(href: string | undefined = "types") {
    const page = href || "types";
    if (navigator) navigator(page);
    else if (typeof window !== "undefined") window.location.hash = page;
}
