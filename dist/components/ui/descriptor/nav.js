let navigator = null;
/** Registers how the application opens a page ("types" is the page of the known types). */
export function setNavigator(fn) {
    navigator = fn;
}
export function navigateToTypes(href = "types") {
    const page = href || "types";
    if (navigator)
        navigator(page);
    else if (typeof window !== "undefined")
        window.location.hash = page;
}
