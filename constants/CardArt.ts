import type { ImageSourcePropType } from "react-native";
import type { Doctrine } from "./Doctrines";
import type { Pact } from "./Isles";
import type { Rune } from "./Runes";
import type { Supply } from "./SortieGift";

/** The pictures of the cards (scripts/signature_art.py); those of the runes are the faces of the rune blocks as well. */
export const CARD_ART: Readonly<Record<Rune | Supply | Doctrine | Pact, ImageSourcePropType>> = {
	fire: require("../assets/camp/card-fire.png"), ice: require("../assets/camp/card-ice.png"), bolt: require("../assets/camp/card-bolt.png"), gold: require("../assets/camp/card-gold.png"),
	arrows: require("../assets/camp/card-arrows.png"), walls: require("../assets/camp/card-walls.png"), volley: require("../assets/camp/card-volley.png"),
	flash: require("../assets/camp/card-flash.png"), thorns: require("../assets/camp/card-thorns.png"), rhythm: require("../assets/camp/card-rhythm.png"), runes: require("../assets/camp/card-runes.png"),
	dark: require("../assets/camp/card-dark.png"), light: require("../assets/camp/card-light.png"),
};
