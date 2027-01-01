import { PORTAL, PORTAL_BOOT } from "@/constants/Portal";
import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';
import { Asset } from 'expo-asset';
import { BOOT_SCRIPT, bootStyle } from '../constants/BootScreen';
import { FRAME_GUARD_SCRIPT } from '../constants/FrameGuard';

const NAME_FONT = Asset.fromModule(require('../assets/fonts/Silkscreen-Regular.ttf')).uri;

// Static HTML shell for the web build. Search engines and AI crawlers do not run the game's JavaScript,
// so the structured data and a plain-text summary live here, in the HTML they actually read.
const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.nerdlin.blockerino';
const YOUTUBE_URL = 'https://www.youtube.com/@nerdlinn';
const SAME_AS = [
	'https://github.com/Nerdlin/blockerino',
	PLAY_URL,
	'https://discord.com/discovery/applications/1529076492775194836',
	'https://nerdlin.itch.io/blockerino-pixel-duels',
	YOUTUBE_URL,
];

const structuredData = {
	'@context': 'https://schema.org',
	'@type': 'VideoGame',
	name: 'Blockerino: Pixel Duels',
	alternateName: ['Blockerino', 'Blockerino by Nerdlin'],
	url: 'https://blockerino.aionerdlin.me/',
	description: 'Free pixel block puzzle by indie developer Nerdlin. Clear rows and columns, duel friends 1v1 in real time, beat monthly leaderboards, and play chess, Sea Battle (Battleship), Durak and tic-tac-toe. Runs in the browser, on Android and as a Discord Activity.',
	genre: ['Puzzle', 'Block puzzle', 'Multiplayer'],
	gamePlatform: ['Web browser', 'Android', 'Discord Activity'],
	applicationCategory: 'Game',
	operatingSystem: 'Android, Web',
	playMode: ['SinglePlayer', 'MultiPlayer'],
	inLanguage: ['en', 'ru'],
	isAccessibleForFree: true,
	offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
	image: 'https://blockerino.aionerdlin.me/social-preview.png',
	author: { '@type': 'Person', name: 'Nerdlin', url: 'https://github.com/Nerdlin' },
	sameAs: SAME_AS,
	installUrl: PLAY_URL,
	downloadUrl: PLAY_URL,
};

// Tells Google that the site name is "Blockerino" (the brand people search for) and that these pages are the same product.
const siteData = {
	'@context': 'https://schema.org',
	'@type': 'WebSite',
	name: 'Blockerino',
	alternateName: ['Blockerino: Pixel Duels', 'Blockerino game', 'Blockerino by Nerdlin'],
	url: 'https://blockerino.aionerdlin.me/',
	publisher: { '@type': 'Person', name: 'Nerdlin', url: 'https://github.com/Nerdlin', sameAs: ['https://github.com/Nerdlin'] },
};

export default function Root({ children }: PropsWithChildren) {
	return (
		<html lang="en" translate="no">
			<head>
				<meta charSet="utf-8" />
				<script dangerouslySetInnerHTML={{ __html: PORTAL ? PORTAL_BOOT : FRAME_GUARD_SCRIPT }} />
				<meta httpEquiv="X-UA-Compatible" content="IE=edge" />
				<ScrollViewStyleReset />
				<link rel="preload" as="font" type="font/ttf" href={NAME_FONT} crossOrigin="anonymous" />
				<style dangerouslySetInnerHTML={{ __html: bootStyle(NAME_FONT) }} />
				<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
				<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteData) }} />
			</head>
			<body>
				<script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
				{children}
				<noscript>
					<h1>Blockerino: Pixel Duels, a pixel block puzzle with 1v1 duels</h1>
					<p>Blockerino: Pixel Duels is a free pixel block puzzle game by indie developer Nerdlin. Clear rows and columns, climb monthly leaderboards and duel friends 1v1 in real time. Also includes chess, Sea Battle, Durak and tic-tac-toe. Play in the browser, on Android or as a Discord Activity. JavaScript is required to play.</p>
					<p><a href="https://blockerino.aionerdlin.me/about.html">About Blockerino: Pixel Duels and FAQ</a> · <a href={PLAY_URL}>Google Play</a> · <a href={YOUTUBE_URL}>YouTube</a></p>
				</noscript>
			</body>
		</html>
	);
}
