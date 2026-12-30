/**
 * The grid of the canvas: pixels to a cell of the world. This is the one number that says how fine the picture is; whoever draws in
 * code asks `PIX` or `px`, and a picture says how many of its own pixels make a cell (`DENSITY`).
 */
export const CELL = 8;
/**
 * Lengths in the engine are told in sixths of a cell, whatever the grid: `PIX` pixels each. So a cloud, a hoof print or a gust
 * keeps its size in the world when the grid gets finer, and only gains detail.
 */
export const PIX = CELL / 6;
/** Physical-to-logical backing-store multiplier. */
export const RES = 2;
/** A length of so many sixths of a cell in whole pixels of the grid. */
export const px = (sixths: number) => Math.round(sixths * PIX);
/** Pixels to a cell in the sheets of the forest and its ground (scripts/forest-art.py), which the engine reads for itself. */
export const DENSITY: { readonly forest: number } = { forest: 8 };
