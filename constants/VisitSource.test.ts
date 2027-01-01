import { visitSource } from "./VisitSource";

test("a visit is told by the mark of the link, then by the site, and never by an address", () => {
	expect(visitSource("?utm_source=TikTok&room=1", "https://www.google.com/", "blockerino.aionerdlin.me")).toBe("tiktok");
	expect(visitSource("", "https://www.reddit.com/r/WebGames/comments/1?user=someone", "blockerino.aionerdlin.me")).toBe("reddit.com");
	expect(visitSource("?utm_source=<script>", "", "blockerino.aionerdlin.me")).toBeNull();
	expect(visitSource("", "https://blockerino.aionerdlin.me/about.html", "blockerino.aionerdlin.me")).toBeNull();
	expect(visitSource("", "", "blockerino.aionerdlin.me")).toBeNull();
});
