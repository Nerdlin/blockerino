// The Siege (the hub, the camp, the island and everything they pay) is built but not released: it waits for the next
// release behind this switch. A normal build has it off. `EXPO_PUBLIC_SIEGE=1` turns it on; the dev servers in
// .claude/launch.json set it. Never put it into .env or .env.local: releases are built on the same computer.
// With the switch off nothing of the Siege is shown and none of its server functions is called, so its migrations may be
// missing on the server.
export const SIEGE_ENABLED = process.env.EXPO_PUBLIC_SIEGE === "1";
