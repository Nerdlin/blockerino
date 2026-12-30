import { useMemo, useRef } from "react";
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from "react-native";
import ShipArt from "@/components/ShipArt";
import UiIcon from "@/components/UiIcon";
import { useLanguage } from "@/constants/Localization";
import { useUiScale } from "../SimplePopupView";
import type { BattleShip } from "./types";

// Placing the fleet of Sea Battle: the ships wait in a dock of a constant height, so nothing under it ever moves; a ship
// already on the board is dragged where it stands, and a short touch turns it.

/** A finger that moved less than this did not drag the ship: it touched it. */
const TAP_SLOP = 6;
const DOCK_ROWS = [["b4", "b3a", "b3b"], ["b2a", "b2b", "b2c", "b1a", "b1b", "b1c", "b1d"]];
const DOCK_ROWS_NARROW = [["b4"], ["b3a"], ["b3b"], ["b2a", "b2b"], ["b2c", "b1a"], ["b1b", "b1c", "b1d"]];

export interface FleetDragHandlers {
	onSelect: (shipId: string) => void;
	/** The finger is over this point of the screen with a ship from the dock. */
	onDockMove: (shipId: string, pageX: number, pageY: number) => void;
	onDockDrop: (shipId: string, pageX: number, pageY: number) => void;
	/** A ship of the board would stand so many cells away from its place. */
	onBoardMove: (shipId: string, dx: number, dy: number) => void;
	onBoardDrop: (shipId: string, dx: number, dy: number) => void;
	onTurn: (shipId: string) => void;
	onCancel: () => void;
}

/** One gesture for the whole life of a ship: the newest callbacks are read from a ref, so a render never breaks a drag. */
function useLatest<T>(value: T) {
	const ref = useRef(value);
	ref.current = value;
	return ref;
}

function DockShip({ ship, cell, boardCell, selected, handlers }: { ship: BattleShip; cell: number; boardCell: number; selected: boolean; handlers: FleetDragHandlers }) {
	const placed = ship.x >= 0;
	const pan = useRef(new Animated.ValueXY()).current;
	const lift = useRef(new Animated.Value(1)).current;
	const latest = useLatest({ handlers, uiScale: useUiScale(), grow: boardCell / cell, placed });
	const responder = useMemo(() => {
		const settle = () => {
			pan.setValue({ x: 0, y: 0 });
			lift.setValue(1);
		};
		return PanResponder.create({
			onStartShouldSetPanResponder: () => true,
			onMoveShouldSetPanResponder: () => true,
			onPanResponderTerminationRequest: () => false,
			onPanResponderGrant: () => latest.current.handlers.onSelect(ship.id),
			onPanResponderMove: (event, gesture) => {
				if (latest.current.placed || Math.hypot(gesture.dx, gesture.dy) < TAP_SLOP) return;
				lift.setValue(latest.current.grow);
				pan.setValue({ x: gesture.dx / latest.current.uiScale, y: gesture.dy / latest.current.uiScale });
				latest.current.handlers.onDockMove(ship.id, event.nativeEvent.pageX, event.nativeEvent.pageY);
			},
			onPanResponderRelease: (event, gesture) => {
				if (!latest.current.placed && Math.hypot(gesture.dx, gesture.dy) >= TAP_SLOP) latest.current.handlers.onDockDrop(ship.id, event.nativeEvent.pageX, event.nativeEvent.pageY);
				settle();
			},
			onPanResponderTerminate: () => {
				latest.current.handlers.onCancel();
				settle();
			},
		});
	}, [latest, lift, pan, ship.id]);
	return (
		<Animated.View
			testID={`sea-dock-${ship.id}`}
			{...responder.panHandlers}
			style={{ width: ship.length * cell, height: cell, opacity: placed ? 0.2 : 1, zIndex: selected ? 2 : 1, transform: [{ translateX: pan.x }, { translateY: pan.y }, { scale: lift }] }}
		>
			<ShipArt length={ship.length} orientation="h" selected={selected && !placed} />
		</Animated.View>
	);
}

export function FleetDock({ fleet, selectedShipId, narrow, boardCell, handlers }: { fleet: BattleShip[]; selectedShipId: string; narrow: boolean; boardCell: number; handlers: FleetDragHandlers }) {
	const cell = narrow ? 22 : 27;
	return (
		<View style={styles.dock}>
			{(narrow ? DOCK_ROWS_NARROW : DOCK_ROWS).map((ids) => (
				<View key={ids[0]} style={[styles.dockRow, { height: cell + 2, zIndex: ids.includes(selectedShipId) ? 2 : 1 }]}>
					{ids.map((id) => {
						const ship = fleet.find((one) => one.id === id);
						return ship ? <DockShip key={id} ship={ship} cell={cell} boardCell={boardCell} selected={id === selectedShipId} handlers={handlers} /> : null;
					})}
				</View>
			))}
		</View>
	);
}

/** A ship standing on the board while the fleet is being placed. */
export function PlacedShip({ ship, cell, selected, handlers }: { ship: BattleShip; cell: number; selected: boolean; handlers: FleetDragHandlers }) {
	const pan = useRef(new Animated.ValueXY()).current;
	const latest = useLatest({ handlers, uiScale: useUiScale(), cell });
	const last = useRef("");
	const responder = useMemo(() => {
		const steps = (gesture: { dx: number; dy: number }) => {
			const size = latest.current.cell * latest.current.uiScale;
			return { dx: Math.round(gesture.dx / size), dy: Math.round(gesture.dy / size) };
		};
		return PanResponder.create({
			onStartShouldSetPanResponder: () => true,
			onMoveShouldSetPanResponder: () => true,
			onPanResponderTerminationRequest: () => false,
			onPanResponderGrant: () => {
				last.current = "";
				latest.current.handlers.onSelect(ship.id);
			},
			onPanResponderMove: (_event, gesture) => {
				if (!last.current && Math.hypot(gesture.dx, gesture.dy) < TAP_SLOP) return;
				pan.setValue({ x: gesture.dx / latest.current.uiScale, y: gesture.dy / latest.current.uiScale });
				const { dx, dy } = steps(gesture);
				if (last.current === `${dx},${dy}`) return;
				last.current = `${dx},${dy}`;
				latest.current.handlers.onBoardMove(ship.id, dx, dy);
			},
			onPanResponderRelease: (_event, gesture) => {
				if (last.current) {
					const { dx, dy } = steps(gesture);
					latest.current.handlers.onBoardDrop(ship.id, dx, dy);
				} else {
					latest.current.handlers.onTurn(ship.id);
				}
				pan.setValue({ x: 0, y: 0 });
			},
			onPanResponderTerminate: () => {
				latest.current.handlers.onCancel();
				pan.setValue({ x: 0, y: 0 });
			},
		});
	}, [latest, pan, ship.id]);
	const horizontal = ship.orientation === "h" || ship.length === 1;
	return (
		<Animated.View
			testID={`sea-ship-${ship.id}`}
			{...responder.panHandlers}
			style={{
				position: "absolute",
				left: ship.x * cell,
				top: ship.y * cell,
				width: (horizontal ? ship.length : 1) * cell,
				height: (horizontal ? 1 : ship.length) * cell,
				zIndex: selected ? 2 : 1,
				transform: [{ translateX: pan.x }, { translateY: pan.y }],
			}}
		>
			<ShipArt length={ship.length} orientation={ship.orientation} selected={selected} />
		</Animated.View>
	);
}

function ToolButton({ icon, label, onPress, testID, narrow }: { icon: "turn" | "dice"; label: string; onPress: () => void; testID: string; narrow: boolean }) {
	return (
		<Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.tool, narrow ? styles.toolNarrow : styles.toolWide, pressed && styles.toolPressed]}>
			<UiIcon name={icon} size={18} />
			<Text numberOfLines={1} adjustsFontSizeToFit style={styles.toolText}>{label}</Text>
		</Pressable>
	);
}

export function PlacementTools({ placed, total, narrow, onTurn, onRandom }: { placed: number; total: number; narrow: boolean; onTurn: () => void; onRandom: () => void }) {
	const { t } = useLanguage();
	return (
		<View style={[styles.tools, narrow && styles.toolsNarrow]}>
			<ToolButton testID="sea-turn" icon="turn" label={t("battleship.turn")} onPress={onTurn} narrow={narrow} />
			<Text testID="sea-count" style={[styles.count, { color: placed === total ? "#22C55E" : "#FACC15" }]}>{`${placed}/${total}`}</Text>
			<ToolButton testID="sea-dice" icon="dice" label={t("battleship.shuffle")} onPress={onRandom} narrow={narrow} />
		</View>
	);
}

/** One line under the board: what is left to do. It is always there, so its text never moves the screen. */
export function PlacementHint({ done, color }: { done: boolean; color: string }) {
	const { t } = useLanguage();
	return <Text style={[styles.hint, { color }]}>{t(done ? "battleship.hintMove" : "battleship.hintPlace")}</Text>;
}

const styles = StyleSheet.create({
	dock: { width: "100%", paddingVertical: 6, borderWidth: 2, borderRadius: 10, borderColor: "rgba(255,255,255,0.2)", backgroundColor: "rgba(255,255,255,0.05)" },
	dockRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 7 },
	tools: { width: "100%", flexDirection: "row", alignItems: "center", gap: 8 },
	toolsNarrow: { flexDirection: "column" },
	tool: { height: 42, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 6, borderRadius: 10, borderWidth: 2, borderBottomWidth: 4, borderColor: "rgba(255,255,255,0.28)", backgroundColor: "rgba(255,255,255,0.12)" },
	toolWide: { flex: 1 },
	toolNarrow: { width: "100%" },
	toolPressed: { borderBottomWidth: 2, marginTop: 2, height: 40 },
	toolText: { flexShrink: 1, color: "#FFFFFF", fontFamily: "Silkscreen", fontSize: 11 },
	count: { minWidth: 46, textAlign: "center", fontFamily: "Silkscreen", fontSize: 12 },
	hint: { height: 28, lineHeight: 14, fontFamily: "Silkscreen", fontSize: 10, textAlign: "center" },
});
