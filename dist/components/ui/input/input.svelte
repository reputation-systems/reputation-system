<script>import { cn } from "../../../cn.js";
let className = void 0;
export let value = void 0;
export { className as class };
export let readonly = void 0;
</script>

<input
	class={cn(
		"border-input bg-background placeholder:text-muted-foreground flex h-11 w-full rounded-md border px-3 py-2 text-base sm:h-10 sm:text-sm file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:cursor-not-allowed disabled:opacity-50",
		className
	)}
	bind:value
	{readonly}
	on:blur
	on:change
	on:click
	on:focus
	on:focusin
	on:focusout
	on:keydown
	on:keypress
	on:keyup
	on:mouseover
	on:mouseenter
	on:mouseleave
	on:mousemove
	on:paste
	on:input
	on:wheel|passive
	{...$$restProps}
/>
