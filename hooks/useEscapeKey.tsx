import { useEffect, useRef, type MutableRefObject } from "react";
import { Platform, BackHandler } from "react-native";

type EscapeHandler = () => void;

interface EscapeHandlerEntry {
	handlerRef: MutableRefObject<EscapeHandler>;
}

const escapeHandlers: EscapeHandlerEntry[] = [];
let isListening = false;

function isEditableTarget(target: EventTarget | null): boolean {
	if (typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) {
		return false;
	}

	const tagName = target.tagName.toLowerCase();
	return tagName === "input" || tagName === "textarea" || tagName === "select" || target.isContentEditable;
}

function handleEscapeKey(event: KeyboardEvent) {
	if (event.key !== "Escape" || event.repeat) {
		return;
	}

	if (isEditableTarget(event.target)) {
		(event.target as HTMLElement).blur();
	}

	const top = escapeHandlers[escapeHandlers.length - 1];
	if (!top) return;
	event.preventDefault();
	event.stopPropagation();
	top.handlerRef.current();
}

function handleBackPress() {
	const top = escapeHandlers[escapeHandlers.length - 1];
	if (!top) return false; // nobody wants it: Android leaves the app
	top.handlerRef.current();
	return true;
}

function ensureListeners() {
	if (isListening) {
		return;
	}

	if (Platform.OS === "web" && typeof window !== "undefined") {
		window.addEventListener("keydown", handleEscapeKey, true);
	} else if (Platform.OS === "android") {
		BackHandler.addEventListener("hardwareBackPress", handleBackPress);
	}
	
	isListening = true;
}

/**
 * The Android back key and Escape go to whoever asked for them last. A window that is always mounted passes `enabled` while it is
 * open: it takes its place on top at that moment, and swallows nothing while it is closed.
 */
export function useEscapeKey(handler: EscapeHandler, enabled: boolean = true) {
	const handlerRef = useRef(handler);
	handlerRef.current = handler;

	useEffect(() => {
		if (!enabled) return;
		ensureListeners();
		const entry = { handlerRef };
		escapeHandlers.push(entry);

		return () => {
			const index = escapeHandlers.indexOf(entry);
			if (index >= 0) {
				escapeHandlers.splice(index, 1);
			}
		};
	}, [enabled]);
}
