import { BOOT_SCRIPT, bootStyle } from "./BootScreen";

/** Runs the script of the page on an address and gives what it has put there. */
function boot(pathname: string): { id?: string; innerHTML?: string }[] {
	const added: { id?: string; innerHTML?: string }[] = [];
	const document = { createElement: () => ({ setAttribute: () => undefined }), body: { appendChild: (node: object) => added.push(node) } };
	new Function("location", "document", BOOT_SCRIPT)({ pathname }, document);
	return added;
}

describe("the page while the game is on its way", () => {
	it("shows the name and four blocks where the game is", () => {
		const [node] = boot("/");
		expect(node.id).toBe("boot");
		expect(node.innerHTML).toContain("blockerino");
		expect(node.innerHTML?.match(/<i>/g)).toHaveLength(4);
		expect(boot("/index.html")).toHaveLength(1);
	});

	it("stays away from the legal pages, which have their text inside", () => {
		expect(["/privacy", "/terms", "/licenses", "/delete-account"].flatMap(boot)).toEqual([]);
	});

	it("never takes a tap, and stands still for who asked for less motion", () => {
		const css = bootStyle("/name.ttf");
		expect(css).toContain("pointer-events:none");
		expect(css).toMatch(/prefers-reduced-motion:reduce\)\{#boot i\{animation:none/);
	});
});
