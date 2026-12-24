const mockOnline = jest.fn();
const mockGetSession = jest.fn();
const mockStore: { raw: string | null } = { raw: null };
jest.mock("./NetworkStatus", () => ({ isOnline: () => mockOnline() }));
jest.mock("./Supabase", () => ({ supabase: { auth: { storageKey: "k", storage: { getItem: async () => mockStore.raw }, getSession: () => mockGetSession() } } }));

import { getAccountSession, needsRefresh } from "./AccountSession";

const session = (left: number) => ({ access_token: "a", refresh_token: "r", expires_at: Math.floor(Date.now() / 1000) + left, user: { id: "u1" } }) as any;

beforeEach(() => {
	mockOnline.mockReset().mockResolvedValue(false);
	mockGetSession.mockReset().mockResolvedValue({ data: { session: null }, error: null });
	mockStore.raw = null;
});

test("a guest is known without asking the network", async () => {
	expect((await getAccountSession()).data.session).toBeNull();
	expect(mockOnline).not.toHaveBeenCalled();
});

test("a good token is known without asking the network", async () => {
	const good = session(3000);
	mockStore.raw = JSON.stringify(good);
	mockGetSession.mockResolvedValue({ data: { session: good }, error: null });
	expect((await getAccountSession()).data.session?.user.id).toBe("u1");
	expect(mockOnline).not.toHaveBeenCalled();
});

test("offline, a token that has run out is used as it is: nobody waits for a new one", async () => {
	mockStore.raw = JSON.stringify(session(-10));
	expect((await getAccountSession()).data.session?.user.id).toBe("u1");
	expect(mockGetSession).not.toHaveBeenCalled();
});

test("online, a token that is running out is renewed by the client", async () => {
	mockOnline.mockResolvedValue(true);
	mockStore.raw = JSON.stringify(session(60));
	mockGetSession.mockResolvedValue({ data: { session: session(3600) }, error: null });
	expect((await getAccountSession()).data.session?.user.id).toBe("u1");
	expect(mockGetSession).toHaveBeenCalledTimes(1);
});

test("a session without an end counts as running out", () => {
	expect(needsRefresh({ ...session(0), expires_at: undefined })).toBe(true);
	expect(needsRefresh(null)).toBe(false);
});
