export type GridArrowKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

export function isGridArrowKey(key: string): key is GridArrowKey {
	return key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight';
}

/**
 * Moves focus between enabled spreadsheet cells inside a gradebook table using
 * `data-grid-row` and `data-grid-col` attributes, skipping locked columns/rows.
 */
export function moveGridFocus(
	container: HTMLElement | null,
	row: number,
	col: number,
	key: GridArrowKey,
): boolean {
	if (!container) return false;
	const dRow = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0;
	const dCol = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;

	const buttons = Array.from(
		container.querySelectorAll<HTMLButtonElement>(
			'button[data-grid-row][data-grid-col]:not(:disabled)',
		),
	);
	if (buttons.length === 0) return false;

	const candidates = buttons
		.map((element) => ({
			element,
			row: Number(element.dataset.gridRow),
			col: Number(element.dataset.gridCol),
		}))
		.filter((item) => {
			if (dRow !== 0) return item.col === col && (dRow > 0 ? item.row > row : item.row < row);
			return item.row === row && (dCol > 0 ? item.col > col : item.col < col);
		})
		.sort((left, right) => {
			if (dRow !== 0) return dRow > 0 ? left.row - right.row : right.row - left.row;
			return dCol > 0 ? left.col - right.col : right.col - left.col;
		});

	const target = candidates[0];
	if (!target) return false;
	target.element.focus();
	return true;
}
