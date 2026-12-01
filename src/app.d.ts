// See https://kit.svelte.dev/docs/types#app
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface Platform {}
	}
}

declare module '*.es' {
	const content: string;
	export default content;
}

declare module '*.descriptor' {
	const content: string;
	export default content;
}

export {};
