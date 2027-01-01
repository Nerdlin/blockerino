import { Platform } from "react-native";

// What the browser shows while the game is on its way: its name and the four hopping blocks of
// PixelLoader, instead of a black page. It is a part of the page
// itself (app/+html.tsx), so it is there before any code has come.

const ID = "boot";

/** Puts the name on the page. Only the game has it: the legal pages come with their text inside. */
export const BOOT_SCRIPT = String.raw`(function(){var p=location.pathname;if(p!=="/"&&p!=="/index.html")return;var d=document.createElement("div");d.id="${ID}";d.setAttribute("role","status");d.setAttribute("aria-label","Loading");d.innerHTML="<b>blockerino</b><p><i></i><i></i><i></i><i></i></p>";document.body.appendChild(d)})()`;

export const bootStyle = (font: string) => `@font-face{font-family:BootName;src:url("${font}") format("truetype");font-display:block}
#${ID}{position:fixed;inset:0;z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;pointer-events:none;background:#050510;color:#fff;font:400 clamp(30px,10vw,56px) BootName,monospace}
#${ID} b{font-weight:400}
#${ID} p{display:flex;gap:6px;margin:0}
#${ID} i{box-sizing:border-box;width:14px;height:14px;border:2px solid rgba(255,255,255,.28);background:#FF3333;animation:boot-hop 1.14s ease-in-out infinite}
#${ID} i:nth-child(2){background:#7C3AED;animation-delay:.14s}
#${ID} i:nth-child(3){background:#1FA4E0;animation-delay:.28s}
#${ID} i:nth-child(4){background:#FFD700;animation-delay:.42s}
@keyframes boot-hop{0%,46%,100%{transform:none}23%{transform:translateY(-12px)}}
@media (prefers-reduced-motion:reduce){#${ID} i{animation:none}}`;

export function hideBootScreen(): void {
	if (Platform.OS === "web" && typeof document !== "undefined") document.getElementById(ID)?.remove();
}
