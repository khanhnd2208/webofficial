'use client';

import { useEffect, useState } from 'react';

import styles from './inbox.module.css';

type Notice = { id: string; title: string; when: string; href: string };

export default function BookingInbox({ revision }: { revision?: number | string }) {
	const [items, setItems] = useState<Notice[]>([]);
	const [seen, setSeen] = useState('');
	useEffect(() => {
		const controller = new AbortController();
		async function refresh() {
			if (document.hidden) return;
			try {
				const response = await fetch('/api/booking/notifications', {
					cache: 'no-store',
					signal: controller.signal,
				});
				if (!response.ok) {
					if (response.status === 401) setItems([]);
					return;
				}
				const { data } = await response.json();
				if (!controller.signal.aborted && Array.isArray(data)) {
					setItems(data);
					if (data.length && localStorage.getItem('booking-seen:' + data[0].id))
						setSeen(data[0].id);
				}
			} catch {
				/* Keep the last successful response while offline. */
			}
		}
		void refresh();
		const timer = window.setInterval(refresh, 45000);
		document.addEventListener('visibilitychange', refresh);
		return () => {
			controller.abort();
			window.clearInterval(timer);
			document.removeEventListener('visibilitychange', refresh);
		};
	}, [revision]);
	const latest = items[0]?.id;
	if (!latest) return null;
	return (
		<details
			className={styles.inbox}
			onToggle={(event) => {
				if (event.currentTarget.open) {
					setSeen(latest);
					try {
						localStorage.setItem('booking-seen:' + latest, '1');
					} catch {
						/* Storage is optional. */
					}
				}
			}}
		>
			<summary>Thông báo lịch hẹn {latest !== seen ? <strong>Mới</strong> : null}</summary>
			<ul>
				{items.map((item) => (
					<li key={item.id}>
						<a href={item.href}>
							{item.title}
							<small>{item.when}</small>
						</a>
					</li>
				))}
			</ul>
		</details>
	);
}
