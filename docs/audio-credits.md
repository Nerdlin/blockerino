# Audio credits

Sound effects replaced in 2.0.9 (menu click, hover, block placed, invalid move, achievement) come from
**Interface Sounds** by Kenney (www.kenney.nl), licensed CC0 1.0 (public domain):
https://opengameart.org/content/interface-sounds — click_001, select_002, drop_002, error_004, confirmation_002.

Music: the default music ("Classic" pack) is a playlist of songs by **Juhani Junkala** (SubspaceAudio,
juhanijunkala.com), CC0 1.0, from OpenGameArt:
- "Chiptune Adventures" (https://opengameart.org/content/4-chiptunes-adventure): Stage 1, Stage 2;
- "12 Indie Game Music Loops" (https://opengameart.org/content/12-music-loops): bgm_menu_title_1_relaxed, bgm_storytime,
  bgm_space_upbeat_F, Retro Sports bgm_stage_3 and bgm_stage_final, Super Action Chiptunes bgm_stage_6, 7, 9.
Files: assets/sounds/cc0/jj-*.mp3 (loudness-normalized, re-encoded). Each song plays to its end, then another one.
The other music packs and sound packs were generated for the game.

## Music packs (shop), 2.0.9
Every shop music pack plays its own songs from the music host (Cloudflare R2, see below; the older website copies in `public/music` were removed 2026-12-15), all CC0 1.0 from OpenGameArt:
- Holizna: "Happy Lo-Fi (Lofi Collection)", "Chill Beats", "Sad Lofi 1" — https://opengameart.org/users/holizna
- Juhani Junkala: "Retro Game Music Pack" (5 Chiptunes Action), "Chiptune Adventures", "12 Indie Game Music Loops"
- Phillip Miller (redactionary): "Free NES Music Pack" — https://opengameart.org/content/free-nes-music-pack
- wolfgang_: "8-Bit Cave Loop", "Desert Theme", "8-Bit Haunted House Theme"
- RandomMind: "Chiptune Medieval: The Bard's Tale"; Centurion_of_war: "Chippy Melody"
Song list and moods: `constants/MusicCatalog.ts`. Files are loudness-normalized and re-encoded (96 kbps).

## Music packs' own songs (since the 2.0.9 OTA update)

Every shop music pack (except Classic) plays songs picked for its name, all **CC0 1.0** on OpenGameArt.org. Files are
loudness-normalized and re-encoded to 96 kbps MP3 and served from https://music.aionerdlin.me (Cloudflare R2, bucket
`blockerino-music`). Pack → songs: `constants/PackSongs.ts`.

- **Agecaf**: "Out in Space" (https://opengameart.org/content/out-in-space-0)
- **aqrezes**: "arcade background music" (https://opengameart.org/content/arcade-background-music)
- **Bobjt**: "Snow Globe" (https://opengameart.org/content/snow-globe)
- **Centurion_of_war**: "Dawn of Hope(Techno)" (https://opengameart.org/content/dawn-of-hopetechno); "Morning Sky" (https://opengameart.org/content/morning-sky); "Upbeat Beat" (https://opengameart.org/content/upbeat-beat)
- **chilledoutduckgames**: "Ici Storm" (https://opengameart.org/content/ici-storm)
- **cinameng**: "Access" (https://opengameart.org/content/access); "Krampus Ate" (https://opengameart.org/content/krampus-ate); "Persistence" (https://opengameart.org/content/persistence); "Trammelod" (https://opengameart.org/content/trammelod)
- **congusbongus**: "Ancient caverns (horror ambient loop)" (https://opengameart.org/content/ancient-caverns-horror-ambient-loop); "Lasso Lady (seamless loop)" (https://opengameart.org/content/lasso-lady-seamless-loop); "Two Left Socks" (https://opengameart.org/content/two-left-socks); "Which Brand Of Mustard Shall I Buy" (https://opengameart.org/content/which-brand-of-mustard-shall-i-buy)
- **cowardlion**: "Calming down a man with horns" (https://opengameart.org/content/calming-down-a-man-with-horns)
- **cynicmusic**: "Calm Ambient 1 (Synthwave 4k)" (https://opengameart.org/content/calm-ambient-1-synthwave-4k); "Dark Forest Theme" (https://opengameart.org/content/dark-forest-theme); "November Snow" (https://opengameart.org/content/november-snow)
- **Deva**: "Xenocity - Digital Acid (Glitch Hop)" (https://opengameart.org/content/xenocity-digital-acid-glitch-hop)
- **Dizzy Crow**: "Trance / trap / electronic [2:37]" (https://opengameart.org/content/trance-trap-electronic-237)
- **earlbeat**: "Growing Village" (https://opengameart.org/content/growing-village)
- **Frenchyboy**: "Tech rave" (https://opengameart.org/content/tech-rave)
- **Fupi**: "Espelhar - LOUD Melodic EDM" (https://opengameart.org/content/espelhar-loud-melodic-edm); "Glitch Stairs" (https://opengameart.org/content/glitch-stairs); "MicroWave" (https://opengameart.org/content/microwave-0); "Mystery Go Brrrr" (https://opengameart.org/content/mystery-go-brrrr); "OMW to beat the big bad" (https://opengameart.org/content/omw-to-beat-the-big-bad); "SZ Evil" (https://opengameart.org/content/sz-evil); "Slampe - Synthwave House" (https://opengameart.org/content/slampe-synthwave-house); "Space Bass" (https://opengameart.org/content/space-bass); "Space Bass Evil" (https://opengameart.org/content/space-bass-evil); "Vaata" (https://opengameart.org/content/vaata)
- **G_P**: "synthwave " (https://opengameart.org/content/synthwave-1)
- **glitchart**: "Funky House (Of Far Different Nature & Fupi & Congusbongus)" (https://opengameart.org/content/funky-house-of-far-different-nature-fupi-congusbongus); "Jumping cyborg & Welcome mix & night club chill (tricksntraps remixed)" (https://opengameart.org/content/jumping-cyborg-welcome-mix-night-club-chill-tricksntraps-remixed)
- **Gradoa**: "Synth/Metal Climax Theme" (https://opengameart.org/content/synthmetal-climax-theme)
- **haruta**: "Good morning, Saturday" (https://opengameart.org/content/good-morning-saturday); "land of snow" (https://opengameart.org/content/land-of-snow); "pure morning" (https://opengameart.org/content/pure-morning)
- **Hazmat Harry**: "ChipTune Stars" (https://opengameart.org/content/chiptune-stars)
- **Holizna**: "All The Fight Left!" (https://opengameart.org/content/all-the-fight-left)
- **HydroGene**: "8-bit - Truth" (https://opengameart.org/content/8-bit-truth); "JRPG - End Dungeon" (https://opengameart.org/content/jrpg-end-dungeon)
- **iamoneabe**: "Barely a Fleshwound" (https://opengameart.org/content/barely-a-fleshwound); "Crazy cow" (https://opengameart.org/content/crazy-cow); "Drunken Saloon" (https://opengameart.org/content/drunken-saloon); "Energy Storm" (https://opengameart.org/content/energy-storm); "Futility Belt" (https://opengameart.org/content/futility-belt); "Royal run" (https://opengameart.org/content/royal-run); "Slime & the mud" (https://opengameart.org/content/slime-the-mud); "Sunday Storm" (https://opengameart.org/content/sunday-storm); "Trunkful of junk" (https://opengameart.org/content/trunkful-of-junk); "Video Game Pirate" (https://opengameart.org/content/video-game-pirate)
- **IndieDevs**: "The Elvish Trap" (https://opengameart.org/content/the-elvish-trap)
- **Indieteur**: "Eye of the Storm" (https://opengameart.org/content/eye-of-the-storm-0); "The Promise" (https://opengameart.org/content/the-promise); "Underwater World" (https://opengameart.org/content/underwater-world)
- **isaiah658**: "Final Hour" (https://opengameart.org/content/final-hour); "Sunflower Valley" (https://opengameart.org/content/sunflower-valley)
- **josepharaoh99**: "Pacific Ocean" (https://opengameart.org/content/pacific-ocean)
- **JoshMckay**: "Dungeon Blue" (https://opengameart.org/content/dungeon-blue)
- **Joth**: "Bossa Nova" (https://opengameart.org/content/bossa-nova); "Funked Up" (https://opengameart.org/content/funked-up); "The 9th Circle" (https://opengameart.org/content/the-9th-circle)
- **KarateStudios**: "Bossa Town" (https://opengameart.org/content/bossa-town)
- **KiluaBoy**: "School day / Rain / Sun / Loop" (https://opengameart.org/content/school-day-rain-sun-loop)
- **Kistol**: "Fuzzy, Was He?" (https://opengameart.org/content/fuzzy-was-he); "Hot Springs Town" (https://opengameart.org/content/hot-springs-town); "Krakatoa" (https://opengameart.org/content/krakatoa); "Sigil" (https://opengameart.org/content/sigil)
- **Kosmo The Cat**: "Wander in a dungeon" (https://opengameart.org/content/wander-in-a-dungeon)
- **LowSociety**: "Heavy edm" (https://opengameart.org/content/heavy-edm)
- **Loyalty Freak Music**: "De l'herbe sous les pieds" (https://opengameart.org/content/de-lherbe-sous-les-pieds); "You can't beat the machine" (https://opengameart.org/content/you-cant-beat-the-machine)
- **madworldgames**: "// Magpie // TECHNO // Hype Energetic Fun Charged" (https://opengameart.org/content/magpie-techno-hype-energetic-fun-charged)
- **MintoDog**: "Cozy Puzzle In-Game 1" (https://opengameart.org/content/cozy-puzzle-in-game-1); "Magic Puzzle Title" (https://opengameart.org/content/magic-puzzle-title); "Ocean Trance" (https://opengameart.org/content/ocean-trance); "Racing Game Ending" (https://opengameart.org/content/racing-game-ending); "Sci-fi Puzzle In-Game 2" (https://opengameart.org/content/sci-fi-puzzle-in-game-2)
- **mrpoly**: "tEcHNo gEeK" (https://opengameart.org/content/techno-geek)
- **mutantleg**: "Cave explorer" (https://opengameart.org/content/cave-explorer)
- **northivanastan**: "Death Waltz" (https://opengameart.org/content/death-waltz); "Deliberate Concealment" (https://opengameart.org/content/deliberate-concealment); "Neon Flames" (https://opengameart.org/content/neon-flames)
- **obscure music**: "Acid Detective" (https://opengameart.org/content/acid-detective); "Glowsphere" (https://opengameart.org/content/glowsphere); "Lo-fi chiptune glitch D'n'B" (https://opengameart.org/content/lo-fi-chiptune-glitch-dnb); "bright glitch d'n'b theme piano" (https://opengameart.org/content/bright-glitch-dnb-theme-piano)
- **Of Far Different Nature**: "Bouncer" (https://opengameart.org/content/bouncer-0); "Liquid Flame" (https://opengameart.org/content/liquid-flame)
- **omfgdude**: "Chill lofi inspired" (https://opengameart.org/content/chill-lofi-inspired); "lofi hip hop  " (https://opengameart.org/content/lofi-hip-hop)
- **plemuzic**: "Piece of techno music" (https://opengameart.org/content/piece-of-techno-music)
- **Pro Sensory**: "Binary Underwater Village (Loop)" (https://opengameart.org/content/binary-underwater-village-loop); "Chilly Bells" (https://opengameart.org/content/chilly-bells); "Combined Twins (Clarinet)" (https://opengameart.org/content/combined-twins-clarinet); "DJ Synth Wave / Funk" (https://opengameart.org/content/dj-synth-wave-funk); "Dream 2" (https://opengameart.org/content/dream-2); "Factorio Clone Music" (https://opengameart.org/content/factorio-clone-music); "Flashy (Pop/Jazz)" (https://opengameart.org/content/flashy-popjazz); "For Anna (Synth Wave)" (https://opengameart.org/content/for-anna-synth-wave); "Frozen In Time (Chiptune)" (https://opengameart.org/content/frozen-in-time-chiptune); "GypsyAlex(Chiptune)" (https://opengameart.org/content/gypsyalexchiptune); "Jazz (flute)" (https://opengameart.org/content/jazz-flute); "Passenger" (https://opengameart.org/content/passenger); "Reggae" (https://opengameart.org/content/reggae); "Stay Around" (https://opengameart.org/content/stay-around); "Synth Wave" (https://opengameart.org/content/synth-wave); "Synth Wave by Alex" (https://opengameart.org/content/synth-wave-by-alex); "Talking Cute (Chiptune)" (https://opengameart.org/content/talking-cute-chiptune); "Tuesday Morning" (https://opengameart.org/content/tuesday-morning); "jazz (saxaphone)" (https://opengameart.org/content/jazz-saxaphone)
- **RandomMind**: "[Chiptune] Medieval: Minstrel Dance" (https://opengameart.org/content/chiptune-medieval-minstrel-dance)
- **Ruskerdax**: "Menacing Otherworld" (https://opengameart.org/content/menacing-otherworld)
- **Samza**: "Peaceful Forest" (https://opengameart.org/content/peaceful-forest)
- **section31**: "Winning the Race" (https://opengameart.org/content/winning-the-race)
- **ShggothSlave**: "Western rock-metal song" (https://opengameart.org/content/western-rock-metal-song)
- **skrjablin**: "Skrjablin's background music collection summer 2014" (https://opengameart.org/content/skrjablins-background-music-collection-summer-2014); "The Final Battle" (https://opengameart.org/content/the-final-battle)
- **SkyleTheFrench**: "An Untold Legend" (https://opengameart.org/content/an-untold-legend)
- **SpiderDave**: "A Wonderful Nightmare (Chiptune version)" (https://opengameart.org/content/a-wonderful-nightmare-chiptune-version)
- **Spring Spring**: "Ali Khan's Palace" (https://opengameart.org/content/ali-khans-palace); "Blues" (https://opengameart.org/content/blues-0); "Desert Chase (Unfinished)" (https://opengameart.org/content/desert-chase-unfinished); "Forest (Jazz Remix)" (https://opengameart.org/content/forest-jazz-remix); "Hayden's Theme (Simple Remix)" (https://opengameart.org/content/haydens-theme-simple-remix); "Icy Cold Blues" (https://opengameart.org/content/icy-cold-blues); "Im Echlaveria" (https://opengameart.org/content/im-echlaveria); "Kingdom of a Million Elephants under a White Parasol" (https://opengameart.org/content/kingdom-of-a-million-elephants-under-a-white-parasol); "March of The Preobrazhensky Regiment (NES Remix)" (https://opengameart.org/content/march-of-the-preobrazhensky-regiment-nes-remix); "March of The Southern Felines" (https://opengameart.org/content/march-of-the-southern-felines); "Not Powerful Enough" (https://opengameart.org/content/not-powerful-enough); "Slow Piano Intermission" (https://opengameart.org/content/slow-piano-intermission); "Spaghetti Western" (https://opengameart.org/content/spaghetti-western); "Time to Puzzle it Up!" (https://opengameart.org/content/time-to-puzzle-it-up); "Tropical Fantasy" (https://opengameart.org/content/tropical-fantasy)
- **SubspaceAudio**: "Boss Battle Music" (https://opengameart.org/content/boss-battle-music)
- **Sudocolon**: "Dub Improv" (https://opengameart.org/content/dub-improv)
- **symphony**: "Dream Static" (https://opengameart.org/content/dream-static); "Forest" (https://opengameart.org/content/forest-3)
- **TAD**: "Starter [8 bit Dub]" (https://opengameart.org/content/starter-8-bit-dub); "lofi Compilation" (https://opengameart.org/content/lofi-compilation)
- **tapatilorenzo**: "2 MIDI cave songs (cave wonder, tinkering cave)" (https://opengameart.org/content/2-midi-cave-songs-cave-wonder-tinkering-cave)
- **Tarush Singhal**: "Lush, Mossy Grotto " (https://opengameart.org/content/lush-mossy-grotto)
- **ThePixel**: "8BitMusic" (https://opengameart.org/content/8bitmusic)
- **TinyWorlds**: "Space Graveyard - Ambient Track" (https://opengameart.org/content/space-graveyard-ambient-track)
- **TokyoGeisha**: "Dream Ambience" (https://opengameart.org/content/dream-ambience)
- **Tozan**: "Besai Crystal Gardens 2  Forbidden Pathway" (https://opengameart.org/content/besai-crystal-gardens-2-forbidden-pathway); "Besai Crystal Gardens Zone 10 Forbidden" (https://opengameart.org/content/besai-crystal-gardens-zone-10-forbidden); "Crimson Space Station Background Ambient Music 1" (https://opengameart.org/content/crimson-space-station-background-ambient-music-1); "Crystal Tune 3" (https://opengameart.org/content/crystal-tune-3); "Hyyoshi Arabian Syle Backgound Music RPG " (https://opengameart.org/content/hyyoshi-arabian-syle-backgound-music-rpg); "Jaoan" (https://opengameart.org/content/jaoan); "Jungle Simple Style 1" (https://opengameart.org/content/jungle-simple-style-1); "Lapsy Koto" (https://opengameart.org/content/lapsy-koto); "Manaos Drones" (https://opengameart.org/content/manaos-drones); "Piano Melody Electric 3" (https://opengameart.org/content/piano-melody-electric-3); "Piano Metallic Melody Emotional 1" (https://opengameart.org/content/piano-metallic-melody-emotional-1); "RpJian" (https://opengameart.org/content/rpjian); "Sandy Pit Holes Area Sector 4" (https://opengameart.org/content/sandy-pit-holes-area-sector-4); "Tarlite Area 5" (https://opengameart.org/content/tarlite-area-5); "Tropoix " (https://opengameart.org/content/tropoix)
- **tricksntraps**: "Free Surreal/Dream Music Pack" (https://opengameart.org/content/free-surrealdream-music-pack); "T & T Free Cyberpunk Pack 2" (https://opengameart.org/content/t-t-free-cyberpunk-pack-2)
- **Tsorthan Grove**: "Biolumina" (https://opengameart.org/content/biolumina); "When the Shadows Gather" (https://opengameart.org/content/when-the-shadows-gather)
- **Umplix**: "Garage" (https://opengameart.org/content/garage-0); "Style of Harp" (https://opengameart.org/content/style-of-harp); "Waltz of the Ghosts(Remake)" (https://opengameart.org/content/waltz-of-the-ghostsremake)
- **vitalezzz**: "Gravity Turn" (https://opengameart.org/content/gravity-turn); "Plains of Luminescence" (https://opengameart.org/content/plains-of-luminescence); "Singularity" (https://opengameart.org/content/singularity-0)
- **wipics**: "Outer Space Loop" (https://opengameart.org/content/outer-space-loop)
- **Wolfgang_**: "8-Bit Cave Loop" (https://opengameart.org/content/8-bit-cave-loop); "8-bit Forest Theme" (https://opengameart.org/content/8-bit-forest-theme)
- **yd**: "Desert theme" (https://opengameart.org/content/desert-theme); "Dungeon Ambience" (https://opengameart.org/content/dungeon-ambience); "Zombies' March" (https://opengameart.org/content/zombies-march)
- **Zane Little Music**: "Detour" (https://opengameart.org/content/detour); "Drive" (https://opengameart.org/content/drive-0); "Midnight Cruiser" (https://opengameart.org/content/midnight-cruiser); "Shortcuts" (https://opengameart.org/content/shortcuts); "Toy Soldiers" (https://opengameart.org/content/toy-soldiers)
- **zesona**: "Village of Snow" (https://opengameart.org/content/village-of-snow)
- **Zodik**: "Zodik - Deep Choir" (https://opengameart.org/content/zodik-deep-choir)
- **Écrivain**: "Meadow Thoughts" (https://opengameart.org/content/meadow-thoughts)
