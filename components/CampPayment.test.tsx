import React from "react";
import TestRenderer, { act } from "react-test-renderer";
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
import CampPayment, { LINGER_MS, paymentFlight, paymentMs } from "./CampPayment";

describe("stall payment", () => {
	beforeEach(() => { jest.useFakeTimers(); });
	afterEach(() => { jest.useRealTimers(); });

	it.each([4, 10, 35, 100])("has one arc for each of %i coins with six reusable views", price => {
		const duration = paymentMs(price);
		let launches = 0;
		for (let slot = 0; slot < 6; slot++) {
			let airborne = false;
			for (let time = 0; time <= duration; time++) {
				const phase = paymentFlight(slot, time, price, duration);
				if (phase >= 0 && !airborne) launches++;
				airborne = phase >= 0;
			}
			expect(airborne).toBe(false);
		}
		expect(launches).toBe(price);
	});

	it.each([true, false])("reserves nothing on release and charges only once after completion, motion %s", animate => {
		const pay = jest.fn();
		let tree!: TestRenderer.ReactTestRenderer;
		act(() => {
			tree = TestRenderer.create(<CampPayment label="test" price={35} affordable animate={animate} width={350} destination={90} pay={pay} />);
		});
		const button = tree.root.findByProps({ testID: "camp-hire" });
		act(() => button.props.onPressIn());
		act(() => { jest.advanceTimersByTime(paymentMs(35) - 1); });
		act(() => button.props.onPressOut());
		act(() => { jest.advanceTimersByTime(500); });
		expect(pay).not.toHaveBeenCalled();
		act(() => { button.props.onPressIn(); button.props.onPressIn(); });
		act(() => { jest.advanceTimersByTime(paymentMs(35) * 2); });
		expect(pay).toHaveBeenCalledTimes(1);
		act(() => button.props.onPressOut());
		act(() => button.props.onPressIn());
		act(() => tree.unmount());
		act(() => { jest.advanceTimersByTime(5000); });
		expect(pay).toHaveBeenCalledTimes(1);
	});

	it("tells the stall each coin, takes them back on a release or a ride away, and marks the sale", () => {
		const pay = jest.fn(), onCount = jest.fn(), onDenied = jest.fn();
		const payment = (affordable: boolean) => <CampPayment label="test" price={4} affordable={affordable} animate wide width={350} destination={90} pay={pay} onCount={onCount} onDenied={onDenied} />;
		let tree!: TestRenderer.ReactTestRenderer;
		act(() => { tree = TestRenderer.create(payment(true)); });
		const press = () => tree.root.findByProps({ testID: "camp-hire" });
		act(() => press().props.onPressIn());
		act(() => { jest.advanceTimersByTime(500); });
		expect(onCount.mock.calls[0]).toEqual([0]);
		expect(onCount.mock.calls.at(-1)![0]).toBeGreaterThan(0);
		act(() => press().props.onPressOut());
		// they hang there for a moment, and then fall back to him
		expect(onCount.mock.calls.at(-1)![0]).toBeGreaterThan(0);
		act(() => { jest.advanceTimersByTime(LINGER_MS + 10); });
		expect(onCount.mock.calls.at(-1)).toEqual([0]);
		expect(pay).not.toHaveBeenCalled();
		onCount.mockClear();
		act(() => press().props.onPressIn());
		act(() => { jest.advanceTimersByTime(paymentMs(4)); });
		const calls = onCount.mock.calls.map(call => call[0]);
		expect(calls).toEqual([0, 1, 2, 3, 4, 0]);
		expect(onCount.mock.calls.at(-1)).toEqual([0, true]);
		act(() => press().props.onPressOut());
		act(() => press().props.onPressIn());
		act(() => { jest.advanceTimersByTime(400); });
		onCount.mockClear();
		act(() => tree.unmount());
		expect(onCount.mock.calls).toEqual([[0]]);
		act(() => { tree = TestRenderer.create(payment(false)); });
		act(() => press().props.onPressIn());
		expect(onDenied).toHaveBeenCalledTimes(1);
		act(() => tree.unmount());
		expect(pay).toHaveBeenCalledTimes(1);
	});

	it("a touch throws one coin, and as many touches as it costs buy it", () => {
		const pay = jest.fn(), onCount = jest.fn();
		let tree!: TestRenderer.ReactTestRenderer;
		act(() => { tree = TestRenderer.create(<CampPayment label="test" price={3} affordable animate wide width={350} destination={90} pay={pay} onCount={onCount} />); });
		const tap = () => { const it = tree.root.findByProps({ testID: "camp-hire" }); act(() => it.props.onPressIn()); act(() => { jest.advanceTimersByTime(60); }); act(() => it.props.onPressOut()); act(() => { jest.advanceTimersByTime(400); }); };
		tap(); tap();
		expect([onCount.mock.calls.at(-1), pay.mock.calls.length]).toEqual([[2], 0]);
		tap();
		expect([onCount.mock.calls.at(-1), pay.mock.calls.length]).toEqual([[0, true], 1]);
		act(() => tree.unmount());
	});

	it("says in a word what the hold does: pay, assault, or how much is missing, and counts the coins", () => {
		let tree!: TestRenderer.ReactTestRenderer;
		const payment = (props: object) => <CampPayment label="Builder" price={4} affordable animate={false} width={350} destination={90} pay={jest.fn()} {...props} />;
		const words = () => JSON.stringify(tree.toJSON());
		act(() => { tree = TestRenderer.create(payment({})); });
		expect(words()).toContain("Pay 4");
		expect(words()).toContain("Builder");
		const button = () => tree.root.findByProps({ testID: "camp-hire" });
		act(() => button().props.onPressIn());
		act(() => button().props.onPressOut());
		expect(words()).toContain("1 / 4");
		act(() => { jest.advanceTimersByTime(LINGER_MS + 10); });
		expect(words()).toContain("Pay 4");
		act(() => button().props.onPressIn());
		act(() => { jest.advanceTimersByTime(paymentMs(4)); });
		act(() => button().props.onPressOut());
		act(() => tree.update(payment({ affordable: false })));
		expect(words()).toContain("Needs 4");
		act(() => tree.update(payment({ flag: true, price: 1 })));
		expect(words()).toContain("Assault");
		act(() => tree.unmount());
	});
});
