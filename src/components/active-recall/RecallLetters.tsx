'use client';

import {
	useCallback,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from 'react';

import { Icon } from '@/components/ui/Icon';
import type { PublicRecallLetter } from '@/features/active-recall/letters/types';

import styles from './RecallLetters.module.css';

const READ_KEY = 'recall-letters:read';
const READ_EVENT = 'recall-letters:read-change';
const MAX_REMEMBERED = 300;

function readIds(): string {
	try {
		return window.localStorage.getItem(READ_KEY) ?? '[]';
	} catch {
		return '[]';
	}
}

function parseIds(raw: string | null): Set<string> | null {
	if (raw === null) return null;
	try {
		const parsed: unknown = JSON.parse(raw);
		return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []);
	} catch {
		return new Set();
	}
}

function markRead(id: string) {
	const ids = parseIds(readIds()) ?? new Set<string>();
	if (ids.has(id)) return;
	ids.add(id);
	try {
		window.localStorage.setItem(READ_KEY, JSON.stringify([...ids].slice(-MAX_REMEMBERED)));
	} catch {
		// Private mode or blocked storage: the letter still opens, it just stays "new".
	}
	window.dispatchEvent(new Event(READ_EVENT));
}

function subscribe(onChange: () => void) {
	window.addEventListener(READ_EVENT, onChange);
	window.addEventListener('storage', onChange);
	return () => {
		window.removeEventListener(READ_EVENT, onChange);
		window.removeEventListener('storage', onChange);
	};
}

const dateFormat = new Intl.DateTimeFormat('vi-VN', {
	day: 'numeric',
	month: 'long',
	year: 'numeric',
});

function formatDate(iso: string) {
	return dateFormat.format(new Date(iso));
}

/**
 * The envelope on Active Recall: letters the lecturer sent to this course or
 * class. Which ones were opened is remembered in this browser only.
 */
export default function RecallLetters({
	letters,
	className,
}: {
	letters: PublicRecallLetter[];
	className?: string;
}) {
	// null on the server and first paint, so the unread count never flashes wrong.
	const raw = useSyncExternalStore(subscribe, readIds, () => null);
	const read = useMemo(() => parseIds(raw), [raw]);
	const unread = read ? letters.filter((letter) => !read.has(letter.id)).length : 0;

	const [openIndex, setOpenIndex] = useState<number | null>(null);
	const dialogRef = useRef<HTMLDialogElement>(null);
	const scrollRef = useRef<HTMLDivElement>(null);
	const progressRef = useRef<HTMLSpanElement>(null);
	const titleId = useId();
	const current = openIndex === null ? null : letters[openIndex];

	const open = useCallback(() => {
		const firstUnread = read ? letters.findIndex((letter) => !read.has(letter.id)) : -1;
		setOpenIndex(firstUnread >= 0 ? firstUnread : 0);
	}, [letters, read]);
	const close = useCallback(() => setOpenIndex(null), []);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (current && !dialog.open) dialog.showModal();
		if (!current && dialog.open) dialog.close();
	}, [current]);

	const trackProgress = useCallback(() => {
		const scroller = scrollRef.current;
		const bar = progressRef.current;
		if (!scroller || !bar) return;
		const room = scroller.scrollHeight - scroller.clientHeight;
		bar.style.transform = `scaleX(${room > 0 ? Math.min(scroller.scrollTop / room, 1) : 1})`;
	}, []);

	useEffect(() => {
		if (!current) return;
		markRead(current.id);
		// Each letter starts at its top.
		if (scrollRef.current) scrollRef.current.scrollTop = 0;
		trackProgress();
	}, [current, trackProgress]);

	useEffect(() => {
		if (openIndex === null) return;
		const previous = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = previous;
		};
	}, [openIndex]);

	if (!letters.length) return null;

	const label =
		unread > 0
			? `Thư từ giảng viên, ${unread} thư chưa đọc`
			: `Thư từ giảng viên, ${letters.length} thư`;

	return (
		<>
			<button
				type="button"
				className={`${styles.trigger}${className ? ` ${className}` : ''}`}
				data-unread={unread > 0 || undefined}
				onClick={open}
				aria-label={label}
				aria-haspopup="dialog"
				data-testid="recall-letters-trigger"
			>
				<span className={styles.envelope} aria-hidden="true">
					<Icon name="mail" size={18} />
					{unread > 0 ? <span className={styles.dot} data-testid="recall-letters-dot" /> : null}
				</span>
				<span className={styles.triggerText} aria-hidden="true">
					{unread > 0 ? `${unread} thư mới` : 'Thư'}
				</span>
			</button>

			<dialog
				ref={dialogRef}
				className={styles.dialog}
				aria-labelledby={current ? titleId : undefined}
				onCancel={(event) => {
					event.preventDefault();
					close();
				}}
				onClose={close}
				onClick={(event) => {
					if (event.target === dialogRef.current) close();
				}}
				data-testid="recall-letter-dialog"
			>
				{current && openIndex !== null ? (
					<article className={styles.sheet}>
						<header className={styles.bar}>
							<p className={styles.kicker}>
								<span className={styles.kickerType}>
									{current.forClass ? 'Thư gửi lớp' : 'Thư gửi cả môn'}
								</span>
								<span aria-hidden="true" className={styles.kickerSep} />
								<time dateTime={current.publishedAt}>{formatDate(current.publishedAt)}</time>
							</p>
							<button type="button" className={styles.close} onClick={close} aria-label="Đóng">
								<Icon name="close" size={18} />
							</button>
							<span ref={progressRef} className={styles.progress} aria-hidden="true" />
						</header>
						<div ref={scrollRef} className={styles.scroller} onScroll={trackProgress}>
							<div className={styles.paper}>
								<h2 id={titleId} className={styles.title}>
									{current.title}
								</h2>
								<div
									className={styles.body}
									// Sanitized on the server with the recall rich-text allowlist.
									dangerouslySetInnerHTML={{ __html: current.bodyHtml }}
								/>
								{current.signature ? <p className={styles.signature}>{current.signature}</p> : null}
							</div>
							<footer className={styles.footer}>
								{letters.length > 1 ? (
									<div className={styles.pager}>
										<button
											type="button"
											className={styles.pageButton}
											onClick={() => setOpenIndex(openIndex - 1)}
											disabled={openIndex === 0}
										>
											<Icon name="chevron_left" size={16} aria-hidden="true" />
											Mới hơn
										</button>
										<span className={styles.pageCount}>
											{openIndex + 1}/{letters.length}
										</span>
										<button
											type="button"
											className={styles.pageButton}
											onClick={() => setOpenIndex(openIndex + 1)}
											disabled={openIndex === letters.length - 1}
										>
											Cũ hơn
											<Icon name="chevron_right" size={16} aria-hidden="true" />
										</button>
									</div>
								) : (
									<span />
								)}
								<button type="button" className={styles.done} onClick={close}>
									Đóng thư
								</button>
							</footer>
						</div>
					</article>
				) : null}
			</dialog>
		</>
	);
}
