import { askRoomAddress, RoomChannel } from "@/constants/RoomSocket";

jest.mock("@/constants/Supabase", () => ({ supabase: { auth: { getSession: async () => { throw new Error("the page has no account"); } }, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }) } }));
jest.mock("@/constants/AccountSession", () => ({ ensureOnlineIdentity: jest.fn() }));

test("the page asks the app where the room is, and never looks for an account of its own", async () => {
	const opened: string[] = [], real = global.WebSocket;
	global.WebSocket = class { static OPEN = 1; readyState = 0; constructor(url: string) { opened.push(url); } close() {} } as never;
	try {
		const app = jest.fn(async (topic: string) => "wss://rooms/" + topic + "?token=t");
		askRoomAddress(app);
		const channel = new RoomChannel("more-games:duo:123456");
		channel.subscribe();
		await new Promise((done) => setTimeout(done, 20));
		expect(app).toHaveBeenCalledWith("more-games:duo:123456");
		expect(opened).toEqual(["wss://rooms/more-games:duo:123456?token=t"]);
		await channel.unsubscribe();
	} finally { global.WebSocket = real; }
});
