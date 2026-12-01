// Files imported as text (see the plugin in vite.config.ts and scripts/inline-contracts.js).
declare module '*.es' {
	const content: string;
	export default content;
}

declare module '*.descriptor' {
	const content: string;
	export default content;
}
