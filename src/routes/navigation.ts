import { writable } from "svelte/store";
import { setNavigator } from "$lib/components/ui/descriptor/nav";
import type { ComponentType } from "svelte";
import UserCircle from "lucide-svelte/icons/circle-user";
import Tags from "lucide-svelte/icons/tags";
import Share2 from "lucide-svelte/icons/share-2";
import Search from "lucide-svelte/icons/search";
import CirclePlus from "lucide-svelte/icons/circle-plus";

// Current view of the reputation app. The header (App.svelte) renders the
// navigation and ReputationApp.svelte renders the view, so both read this store.
export type Page =
    | "intro"
    | "graph"
    | "create"
    | "search"
    | "types"
    | "settings"
    | "profile";

export const currentPage = writable<Page>("intro");

// The shared components open pages through this store.
setNavigator((page) => currentPage.set(page as Page));

export const navItems: {
    page: Page;
    label: string;
    icon: ComponentType;
    beta?: boolean;
}[] = [
    { page: "profile", label: "Profile", icon: UserCircle },
    { page: "types", label: "Types", icon: Tags },
    { page: "graph", label: "Graph", icon: Share2, beta: true },
    { page: "search", label: "Search", icon: Search, beta: true },
    { page: "create", label: "Submit", icon: CirclePlus, beta: true },
];

// Document title per page.
export const pageTitles: Record<Page, string> = {
    intro: "Sigma Reputation",
    profile: "Profile",
    types: "Types",
    graph: "Graph",
    search: "Search",
    create: "Submit",
    settings: "Settings",
};
