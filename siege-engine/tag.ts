import { createContext, useContext } from "react";
import { Platform } from "react-native";
import type { LayerId, LightKind } from "./config";

// How the scene's components talk to the renderer. A tag is a `data-` attribute on the web and nothing at all on a phone.

export type Tag = {
	siegeHit?: "yes";
	/** the depth row this thing and everything inside it belongs to */
	siege?: LayerId | "skip" | "hero-walk" | "hero-run" | "hero-idle" | "hero-graze" | "hero-flap" | "rider" | "held";
	siegeLight?: LightKind;
	/** bends in the wind: a bush, a banner or a field of wheat. A tree never does: a row of pixels out of place breaks its trunk */
	siegeWind?: "bush" | "field";
	/** a light smoke rises from the top centre of its box while it is on the screen */
	siegeSmoke?: "chimney";
	/** takes on the golden light when the rider can pay for it: needed for people and small things, a building is found by its place */
	siegeGlow?: "yes";
	/** stands out in the open all winter: snow lies on it and its colours go quiet, whatever row it is in */
	siegeCold?: "yes" | "no";
	/** the camp of another player: his banners do not bear the arms of the one who looks */
	siegeGuest?: "yes";
	/** in its own row, but lit, coloured and snowed on like the things of this one: a piece of a building before the man who stands in it */
	siegeLike?: LayerId;
};
export const siegeTag = (tag: Tag): object => (Platform.OS === "web" ? { dataSet: tag } : {});

/** True while the scene is drawn by the WebGL renderer: the components then keep only the rules and the positions. */
export const SiegeEngineContext = createContext(false);
export const useSiegeEngineOn = () => useContext(SiegeEngineContext);
