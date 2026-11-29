'use client';

import { useEffect, useRef, useState } from 'react';

import { Icon } from '@/components/ui/Icon';

import styles from './about.module.css';

interface CopyEmailButtonProps {
	email: string;
}

/** Quiet one-tap email copy helper sitting beside the mailto link. */
export default function CopyEmailButton({ email }: CopyEmailButtonProps) {
	const [copied, setCopied] = useState(false);
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		return () => {
			if (timerRef.current) clearTimeout(timerRef.current);
		};
	}, []);

	async function handleCopy() {
		let ok = false;
		try {
			if (navigator.clipboard?.writeText) {
				await navigator.clipboard.writeText(email);
				ok = true;
			}
		} catch {
			ok = false;
		}

		if (!ok && typeof document !== 'undefined') {
			try {
				const area = document.createElement('textarea');
				area.value = email;
				area.setAttribute('readonly', '');
				area.style.position = 'fixed';
				area.style.opacity = '0';
				document.body.appendChild(area);
				area.select();
				ok = document.execCommand('copy');
				document.body.removeChild(area);
			} catch {
				ok = false;
			}
		}

		if (ok) {
			setCopied(true);
			if (timerRef.current) clearTimeout(timerRef.current);
			timerRef.current = setTimeout(() => setCopied(false), 2200);
		}
	}

	return (
		<button
			type="button"
			onClick={() => void handleCopy()}
			className={styles.copyButton}
			data-copied={copied ? 'true' : undefined}
			data-testid="copy-email-button"
			title={copied ? 'Đã sao chép địa chỉ' : 'Sao chép địa chỉ'}
		>
			<Icon name={copied ? 'check' : 'content_copy'} size={14} className="shrink-0" />
			<span aria-live="polite">{copied ? 'Đã sao chép' : 'Sao chép địa chỉ'}</span>
		</button>
	);
}
