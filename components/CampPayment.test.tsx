import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import CampPayment, { paymentFlight, paymentMs } from "./CampPayment";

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
});
