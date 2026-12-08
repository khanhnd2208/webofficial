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
import { youtubeEmbedUrl } from '@/features/active-recall/letters/music';
import type { PublicRecallLetter } from '@/features/active-recall/letters/types';

import { reportLetterOpens } from './letterOpens';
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
 * class. Which ones were opened is remembered in this browser; the first open
 * of each is also reported so Studio can count readers.
 */
export default function RecallLetters({
	letters,
	classSlug,
	className,
}: {
	letters: PublicRecallLetter[];
	/** The class page the envelope sits on, for per-class counts. */
	classSlug?: string;
	className?: string;
}) {
	// null on the server and first paint, so the unread count never flashes wrong.
	const raw = useSyncExternalStore(subscribe, readIds, () => null);
	const read = useMemo(() => parseIds(raw), [raw]);
	const unread = read ? letters.filter((letter) => !read.has(letter.id)).length : 0;

	// Letters read before opens were counted still count, once, on the first
	// visit after: the read list already holds them when the page loads.
	const backfilled = useRef(false);
	useEffect(() => {
		if (!read || backfilled.current) return;
		backfilled.current = true;
		const earlier = letters.filter((letter) => read.has(letter.id)).map((letter) => letter.id);
		if (earlier.length) reportLetterOpens(earlier, true, classSlug);
	}, [read, letters, classSlug]);

	const [openIndex, setOpenIndex] = useState<number | null>(null);
	const playerRef = useRef<HTMLIFrameElement>(null);
	const [musicOn, setMusicOn] = useState(true);
	// Each letter opens with its song playing.
	const showLetter = useCallback((index: number) => {
		setOpenIndex(index);
		setMusicOn(true);
	}, []);
	const dialogRef = useRef<HTMLDialogElement>(null);
	const scrollRef = useRef<HTMLDivElement>(null);
	const progressRef = useRef<HTMLSpanElement>(null);
	const titleId = useId();
	const current = openIndex === null ? null : letters[openIndex];

	const open = useCallback(() => {
		const firstUnread = read ? letters.findIndex((letter) => !read.has(letter.id)) : -1;
		showLetter(firstUnread >= 0 ? firstUnread : 0);
	}, [letters, read, showLetter]);
	const close = useCallback(() => setOpenIndex(null), []);

	function toggleMusic() {
		const next = !musicOn;
		setMusicOn(next);
		// YouTube's iframe API listens for these commands (enablejsapi=1).
		playerRef.current?.contentWindow?.postMessage(
			JSON.stringify({ event: 'command', func: next ? 'playVideo' : 'pauseVideo', args: [] }),
			'*',
		);
	}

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
		reportLetterOpens([current.id], false, classSlug);
		markRead(current.id);
		// Each letter starts at its top.
		if (scrollRef.current) scrollRef.current.scrollTop = 0;
		trackProgress();
	}, [current, trackProgress, classSlug]);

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
							{current.musicVideoId ? (
								<button
									type="button"
									className={styles.musicToggle}
									onClick={toggleMusic}
									aria-pressed={musicOn}
									aria-label={musicOn ? 'Tắt nhạc' : 'Bật nhạc'}
									title={musicOn ? 'Tắt nhạc' : 'Bật nhạc'}
								>
									<Icon name={musicOn ? 'volume_up' : 'volume_off'} size={18} />
								</button>
							) : null}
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
								{current.signature ? (
									<p className={styles.signature}>
										{current.signature.split('\n').map((line, index) => (
											<span key={index}>{line}</span>
										))}
									</p>
								) : null}
								{current.postscript ? (
									<p className={styles.postscript}>{current.postscript}</p>
								) : null}
								{current.musicVideoId ? (
									<figure className={styles.music}>
										<iframe
											key={current.id}
											ref={playerRef}
											className={styles.player}
											src={youtubeEmbedUrl(current.musicVideoId)}
											title="Bài hát gửi kèm thư"
											allow="autoplay; encrypted-media; picture-in-picture"
											referrerPolicy="strict-origin-when-cross-origin"
											data-testid="recall-letter-music"
										/>
										<figcaption className={styles.musicNote}>
											<Icon name="music" size={15} aria-hidden="true" />
											Bài hát gửi kèm thư · tự phát khi mở, bấm biểu tượng loa để tắt.
										</figcaption>
									</figure>
								) : null}
							</div>
							<footer className={styles.footer}>
								{letters.length > 1 ? (
									<div className={styles.pager}>
										<button
											type="button"
											className={styles.pageButton}
											onClick={() => showLetter(openIndex - 1)}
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
											onClick={() => showLetter(openIndex + 1)}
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
