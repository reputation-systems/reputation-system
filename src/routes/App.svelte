<script lang="ts">
    import { onMount, tick } from "svelte";
    import { browser } from "$app/environment";
    import { get } from "svelte/store";

    import Theme from "./Theme.svelte";
    import ReputationApp from "./ReputationApp.svelte";
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import { Button } from "$lib/components/ui/button/index.js";
    
    // Template wallet system (source of truth for the visible connect UI).
    import {
        WalletButton,
        WalletAddressChangeHandler,
        walletAddress,
        walletConnected,
    } from "wallet-svelte-component";
    import { web_explorer_uri_addr } from "$lib/common/store";

    // Reputation-system's own stores — every existing reputation view/flow
    // reads connection state from HERE, so the wallet bridge below keeps them
    // in sync with the template WalletButton.
    import { connected, address, network } from "$lib/store";
    import { currentPage, navItems, pageTitles } from "./navigation";
    import Settings from "lucide-svelte/icons/settings";
    import Github from "lucide-svelte/icons/github";
    import Box from "lucide-svelte/icons/box";

    // --- Footer state ---
    let current_height: number | null = null;

    // The view navigation lives in the header once the user leaves the intro.
    $: showNav = $connected && $currentPage !== "intro";

    // The gear opens the Settings page (single entry point for explorer links).
    // Scroll the active nav tab into view when the page changes.
    let navEl: HTMLElement;
    $: if (browser && navEl && $currentPage) {
        tick().then(() =>
            navEl
                ?.querySelector<HTMLElement>('[aria-current="page"]')
                ?.scrollIntoView({ inline: "center", block: "nearest" }),
        );
    }

    // Move focus to the page title on navigation (keyboard / screen readers).
    let firstPage = true;
    $: if (browser && $currentPage) {
        if (firstPage) firstPage = false;
        else
            tick().then(() => {
                const t = document.getElementById("page-title");
                (t ?? document.getElementById("main"))?.focus({ preventScroll: true });
            });
    }

    // --- KYA (Know Your Assumptions) ---
    let showKyaModal = false;
    let isKyaButtonEnabled = false;
    let kyaContentDiv: HTMLDivElement;
    const TRUST_RULE =
        "Anyone can publish any formal. A reader only uses opinions whose formal it knows. Types are kept in this browser only.";

    function checkKyaScroll(e: Event) {
        const el = e.target as HTMLDivElement;
        if (Math.abs(el.scrollHeight - el.clientHeight - el.scrollTop) < 5) {
            isKyaButtonEnabled = true;
        }
    }
    function handleOpenKyaModal() {
        showKyaModal = true;
        isKyaButtonEnabled = false;
        setTimeout(() => {
            if (kyaContentDiv && kyaContentDiv.scrollHeight <= kyaContentDiv.clientHeight) {
                isKyaButtonEnabled = true;
            }
        }, 0);
    }
    function handleCloseKyaModal() {
        showKyaModal = false;
        if (browser) localStorage.setItem("acceptedReputationKYA", "true");
    }

    async function get_current_height(): Promise<number | null> {
        // Prefer the connected wallet, fall back to the public Ergo API.
        try {
            // @ts-ignore - `ergo` is injected by the wallet (Nautilus) dApp connector
            if (typeof ergo !== "undefined") return await ergo.get_current_height();
        } catch (_) { /* fall through */ }
        try {
            const r = await fetch("https://api.ergoplatform.com/api/v1/networkState");
            if (r.ok) return (await r.json()).height;
        } catch (_) { /* ignore */ }
        return null;
    }

    // --- Wallet bridge: template WalletButton -> reputation `$lib/store` ---
    // Existing reputation logic depends on the `ergo` global (injected by the
    // wallet on connect) plus `connected`/`address`/`network`. We mirror the
    // template's App.svelte sync pattern, but write into reputation's stores.
    walletConnected.subscribe(async (isConnected) => {
        if (!browser) return;
        if (isConnected) {
            let addr = get(walletAddress);
            try {
                // @ts-ignore
                if (!addr && typeof ergo !== "undefined") addr = await ergo.get_change_address();
            } catch (_) { /* ignore */ }
            address.set(addr ?? null);
            network.set("ergo");
            connected.set(true);
            current_height = await get_current_height();
        } else {
            address.set(null);
            network.set(null);
            connected.set(false);
        }
    });

    onMount(() => {
        if (!browser) return;
        const accepted = localStorage.getItem("acceptedReputationKYA") === "true";
        if (!accepted) handleOpenKyaModal();
        // async work fired-and-forgotten so onMount can return a sync cleanup
        get_current_height().then((h) => (current_height = h));
    });
</script>

<svelte:head>
    <title>{$currentPage === "intro" ? "Sigma Reputation" : `${pageTitles[$currentPage]} - Sigma Reputation`}</title>
</svelte:head>

<a href="#main" class="skip-link">Skip to content</a>

<header class="navbar-container">
    <div class="navbar-content">
        <button
            type="button"
            class="logo-container"
            on:click={() => currentPage.set("intro")}
            aria-label="Sigma Reputation home"
        >
            <span class="logo-mark" aria-hidden="true">Σ</span>
            <span class="logo-text">Sigma Reputation</span>
        </button>

        {#if showNav}
            <nav class="main-nav" aria-label="Main" bind:this={navEl}>
                {#each navItems as item}
                    <button
                        type="button"
                        class="nav-tab"
                        class:active={$currentPage === item.page}
                        aria-current={$currentPage === item.page ? "page" : undefined}
                        aria-label={item.label}
                        title={item.label}
                        on:click={() => currentPage.set(item.page)}
                    >
                        <svelte:component this={item.icon} class="h-4 w-4" aria-hidden="true" />
                        <span class="nav-label">{item.label}</span>
                        {#if item.beta}
                            <span class="beta-badge" title="In development">beta</span>
                        {/if}
                    </button>
                {/each}
            </nav>
        {/if}

        <div class="flex-1"></div>

        <div class="user-section">
            <!-- The single connect entry point is the button on the intro page.
                 Once connected, the WalletButton (account, address, disconnect)
                 stays reachable from here. -->
            {#if $walletConnected}
                <WalletButton explorerUrl={$web_explorer_uri_addr} />
            {/if}
            <a
                class="icon-link github-link"
                href="https://github.com/reputation-systems/sigma-reputation-system"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="View on GitHub (opens in a new tab)"
                title="View on GitHub"
            >
                <Github class="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
            </a>
            <Button
                variant={$currentPage === "settings" ? "default" : "outline"}
                size="icon-sm"
                on:click={() => currentPage.set("settings")}
                aria-label="Settings"
                aria-current={$currentPage === "settings" ? "page" : undefined}
                title="Settings"
            >
                <Settings class="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
            </Button>
            <Theme />
        </div>
    </div>
</header>

<Dialog.Root bind:open={showKyaModal}>
    <Dialog.Content class="w-[calc(100vw-2rem)] sm:max-w-2xl">
        <Dialog.Header>
            <Dialog.Title>Know your assumptions</Dialog.Title>
            <Dialog.Description>
                Read this before you use Sigma Reputation. Scroll to the end to accept.
            </Dialog.Description>
        </Dialog.Header>
        <!-- svelte-ignore a11y-no-noninteractive-tabindex -->
        <div
            bind:this={kyaContentDiv}
            on:scroll={checkKyaScroll}
            class="max-h-[50dvh] overflow-y-auto rounded-md border p-3 pr-4 text-base sm:text-sm"
            tabindex="0"
            role="region"
            aria-label="Assumptions and risks"
        >
            <p class="mb-3">
                This application operates locally in your browser, does not rely
                on any centralized server, and interacts directly with the Ergo
                blockchain through your wallet to read and build reputation proofs.
            </p>

            <h3 class="mb-2 mt-4 text-base font-bold">Fundamental assumptions</h3>
            <ul class="ml-5 list-disc space-y-2">
                <li>
                    <strong>Wallet compatibility:</strong> It is assumed that you
                    have a Nautilus-compatible wallet installed, configured, and
                    unlocked. The application depends on your wallet to sign and
                    submit reputation transactions.
                </li>
                <li>
                    <strong>Direct blockchain interaction:</strong> This tool runs
                    entirely on your machine. All reputation operations are
                    transactions you must sign and that are sent directly to the
                    Ergo network. There are no intermediary servers.
                </li>
                <li>
                    <strong>Types and descriptors:</strong> The type of a proof is
                    the blake2b-256 digest of the formal of a descriptor. Types need
                    no deployment and no token. {TRUST_RULE}
                </li>
                <li>
                    <strong>User responsibility:</strong> You are responsible for
                    the information you input and the assets you sacrifice to back
                    a reputation claim. Transactions on the blockchain are irreversible.
                </li>
                <li>
                    <strong>Network fees:</strong> It is assumed that you have
                    enough ERG to cover network fees and the minimum value needed
                    to create reputation boxes. Without this, transactions will fail.
                </li>
            </ul>

            <h3 class="mb-2 mt-4 text-base font-bold">Risks and disclaimers</h3>
            <ul class="ml-5 list-disc space-y-2">
                <li>
                    <strong>"As-is" software:</strong> This tool is provided "as
                    is", without warranties of any kind. Use it at your own risk.
                </li>
                <li>
                    <strong>Irreversible transactions:</strong> Once you sign and
                    submit a reputation proof or asset sacrifice, it cannot be
                    undone. A locked opinion is permanent: the owner cannot unlock
                    it, change its mode or flip its polarity. Double-check all
                    parameters before confirming.
                </li>
                <li>
                    <strong>Wallet security:</strong> You are solely responsible
                    for the security of your wallet, private keys, and assets.
                    This application never has access to your keys.
                </li>
                <li>
                    <strong>No central authority:</strong> As a decentralized tool,
                    there is no central entity to appeal to for lost funds or failed
                    transactions. You interact directly with a permissionless chain.
                </li>
            </ul>
            <p class="mt-6 italic">
                Do you understand and accept these assumptions and the associated
                risks of using this tool?
            </p>
        </div>
        <Dialog.Footer class="mt-2 items-center gap-2">
            {#if !isKyaButtonEnabled}
                <p class="help-text sm:mr-auto">Scroll to the end of the text to enable the button.</p>
            {/if}
            <Button
                on:click={handleCloseKyaModal}
                disabled={!isKyaButtonEnabled}
                class="w-full sm:w-auto"
            >
                I understand and accept
            </Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<!-- Reputation app body. The wrapper is the skip-link target and keeps the
     content clear of the fixed footer. -->
<div id="main" tabindex="-1" class="main-area">
    <ReputationApp />
</div>

<footer class="page-footer">
    <button type="button" class="kya-link" on:click={handleOpenKyaModal}>
        KYA
    </button>

    <p class="footer-text">
        Runs locally in your browser. Your keys never leave your wallet.
    </p>

    <div class="footer-right" title="Current block height">
        <Box class="h-3.5 w-3.5" aria-hidden="true" />
        <span class="hidden sm:inline">Block height</span>
        <span class="tabular-nums">{current_height ?? "…"}</span>
    </div>
</footer>

<!-- Wallet Address Change Handler -->
<WalletAddressChangeHandler />

<style lang="postcss">
    :global(body) {
        background-color: hsl(var(--background));
    }

    .skip-link {
        @apply absolute left-2 top-2 z-[100] -translate-y-20 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground;
    }
    .skip-link:focus {
        @apply translate-y-0;
    }

    .main-area {
        padding-bottom: calc(3.5rem + env(safe-area-inset-bottom));
    }
    .main-area:focus {
        outline: none;
    }

    .navbar-container {
        @apply sticky top-0 z-50 w-full border-b backdrop-blur-lg;
        background-color: hsl(var(--background) / 0.85);
        border-bottom-color: hsl(var(--border));
    }

    .navbar-content {
        @apply container flex min-h-14 flex-wrap items-center gap-x-3 px-4 sm:min-h-16 sm:gap-x-4 sm:px-8 md:flex-nowrap;
    }

    .logo-container {
        @apply flex h-14 items-center gap-2.5 rounded-md sm:h-16;
        font-family: var(--font-heading);
        font-weight: 700;
        font-size: 1.1rem;
        letter-spacing: -0.01em;
        color: hsl(var(--foreground));
    }

    .logo-mark {
        @apply flex h-8 w-8 items-center justify-center rounded-lg text-lg font-extrabold;
        background-color: hsl(var(--primary));
        color: hsl(var(--primary-foreground));
    }

    .logo-text {
        @apply hidden sm:inline;
    }

    /* From md up the header is ONE row: brand, tabs, controls. Below xl only the
       active tab keeps its label, so the row never wraps. Phones (< md) put the
       tabs on their own scrollable row; a right-edge fade signals more content. */
    .main-nav {
        @apply order-last -mx-4 flex w-[calc(100%+2rem)] gap-1 overflow-x-auto px-4 pb-1;
        @apply sm:-mx-8 sm:w-[calc(100%+4rem)] sm:px-8;
        @apply md:order-none md:mx-0 md:w-auto md:overflow-visible md:px-0 md:pb-0;
        scrollbar-width: none;
        -webkit-mask-image: linear-gradient(to right, black calc(100% - 3rem), transparent);
        mask-image: linear-gradient(to right, black calc(100% - 3rem), transparent);
    }
    @media (min-width: 768px) {
        .main-nav {
            -webkit-mask-image: none;
            mask-image: none;
        }
    }

    .main-nav::-webkit-scrollbar {
        display: none;
    }

    .nav-tab {
        @apply flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-md border-b-2 border-transparent px-3 py-1.5;
        @apply text-sm font-medium text-muted-foreground transition-colors md:min-h-10;
    }

    @media (min-width: 768px) {
        .nav-tab:not(.active) .nav-label,
        .nav-tab:not(.active) .beta-badge {
            @apply hidden xl:inline;
        }
        .nav-tab:not(.active) {
            @apply px-2.5 xl:px-3;
        }
        .nav-tab .beta-badge {
            @apply hidden xl:inline;
        }
        .nav-tab.active .beta-badge {
            @apply hidden xl:inline;
        }
    }

    .nav-tab:hover {
        @apply bg-muted text-foreground;
    }

    .nav-tab.active {
        @apply border-primary text-amber-text;
    }

    .beta-badge {
        @apply rounded px-1 py-px text-[0.6875rem] font-semibold uppercase leading-tight tracking-wide;
        @apply border border-current opacity-80;
    }

    .user-section {
        @apply flex items-center gap-2 sm:gap-3;
    }

    .icon-link {
        @apply flex h-9 w-9 items-center justify-center rounded-md border border-input bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground;
    }

    .page-footer {
        @apply fixed bottom-0 left-0 right-0 z-40 flex items-center gap-4 border-t px-4 text-sm text-muted-foreground sm:px-6;
        height: calc(3rem + env(safe-area-inset-bottom));
        padding-bottom: env(safe-area-inset-bottom);
        background-color: hsl(var(--background) / 0.92);
        border-top-color: hsl(var(--border));
        backdrop-filter: blur(4px);
    }

    .kya-link {
        @apply -mx-2 flex min-h-11 items-center rounded-md px-2 font-medium underline-offset-2 hover:text-foreground hover:underline;
    }

    .footer-text {
        @apply hidden min-w-0 flex-1 truncate sm:block;
    }

    .footer-right {
        @apply ml-auto flex shrink-0 items-center gap-1.5 text-xs;
    }

    /* Phones: keep brand + controls on one row by dropping the GitHub link and
       the wallet's ERG balance badge (the balance stays in the wallet dropdown). */
    @media (max-width: 639px) {
        .github-link,
        .user-section :global(.wallet-connected-button > div > :last-child) {
            display: none;
        }
    }
</style>
