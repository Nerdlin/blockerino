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
});
