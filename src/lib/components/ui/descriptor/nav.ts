// Navigation helper for shared components: the app uses a `currentPage` store
// (src/routes/navigation.ts), not URLs, so links to a page go through it.
import { currentPage, type Page } from "../../../../routes/navigation";

export function navigateToTypes(href: string | undefined = "types") {
    currentPage.set((href as Page) || "types");
}
