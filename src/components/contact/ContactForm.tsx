'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { routes } from '@/config/routes';
import { PUBLIC_INQUIRY_TYPE_OPTIONS, type InquiryType } from '@/features/inquiries/constants';
import { trackEvent } from '@/lib/analytics';
import {
	mergeContactContext,
	normalizeInquiryType,
	type ContactContext,
	type ContactContextInput,
} from './ContactContext';

type FormState = {
	name: string;
	email: string;
	inquiryType: InquiryType;
	context: string;
	agreedPrivacy: boolean;
	website: string;
};

const DEFAULT_CONTACT_CONTEXT: ContactContext = {
	inquiryType: 'other',
	sourcePage: routes.contact,
};

function emptyForm(type: InquiryType): FormState {
	return {
		name: '',
		email: '',
		inquiryType: type,
		context: '',
		agreedPrivacy: false,
		website: '',
	};
}

function isValidEmail(value: string): boolean {
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export default function ContactForm({ contactContext }: { contactContext?: ContactContextInput }) {
	const { data: session, status: sessionStatus } = useSession();
	const resolvedContext = useMemo(
		() => mergeContactContext(DEFAULT_CONTACT_CONTEXT, contactContext),
		[contactContext],
	);
	const askedType = normalizeInquiryType(resolvedContext.inquiryType);
	// Older links may name a topic the form no longer offers.
	const initialType = PUBLIC_INQUIRY_TYPE_OPTIONS.some(({ value }) => value === askedType)
		? askedType
		: 'other';
	const idPrefix = useId();
	const ids = {
		name: `${idPrefix}-name`,
		email: `${idPrefix}-email`,
		emailHelp: `${idPrefix}-email-help`,
		inquiryType: `${idPrefix}-inquiry-type`,
		context: `${idPrefix}-context`,
		errorSummary: `${idPrefix}-error-summary`,
		privacyError: `${idPrefix}-privacy-error`,
	};

	const [form, setForm] = useState<FormState>(() => emptyForm(initialType));
	const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
	const [errorSummary, setErrorSummary] = useState<string | null>(null);
	const [success, setSuccess] = useState(false);
	const [pending, setPending] = useState(false);
	const previousAccountEmail = useRef('');
	const startedRef = useRef(false);
	const formRef = useRef<HTMLFormElement>(null);

	const isAccount = sessionStatus === 'authenticated';
	const accountEmail = session?.user?.email?.trim() || '';
	const accountName = session?.user?.name?.trim() || '';

	useEffect(() => {
		setForm((current) =>
			current.inquiryType === initialType ? current : { ...current, inquiryType: initialType },
		);
	}, [initialType]);

	useEffect(() => {
		if (isAccount) {
			previousAccountEmail.current = accountEmail;
			setForm((current) => ({
				...current,
				name: current.name || accountName,
				email: accountEmail,
			}));
			return;
		}

		if (sessionStatus === 'unauthenticated' && previousAccountEmail.current) {
			const staleEmail = previousAccountEmail.current;
			previousAccountEmail.current = '';
			setForm((current) => ({
				...current,
				email: current.email === staleEmail ? '' : current.email,
			}));
		}
	}, [accountEmail, accountName, isAccount, sessionStatus]);

	function update<K extends keyof FormState>(key: K, value: FormState[K]) {
		setForm((current) => ({ ...current, [key]: value }));
		setFieldErrors((current) => {
			if (!current[key]) return current;
			const next = { ...current };
			delete next[key];
			return next;
		});
		setErrorSummary(null);
	}

	function validate(): Record<string, string> {
		const errors: Record<string, string> = {};
		if (!form.name.trim()) errors.name = 'Vui lòng cho biết tên của bạn.';

		if (isAccount && !accountEmail) {
			errors.email = 'Tài khoản của bạn chưa có email để nhận phản hồi.';
		} else if (!form.email.trim()) {
			errors.email = 'Vui lòng nhập email để tôi có thể phản hồi.';
		} else if (!isValidEmail(form.email.trim())) {
			errors.email = 'Vui lòng nhập email hợp lệ để tôi có thể phản hồi.';
		}

		if (!form.context.trim()) {
			errors.context = 'Vui lòng chia sẻ vài dòng về điều bạn muốn trao đổi.';
		}
		if (!form.agreedPrivacy) {
			errors.agreedPrivacy = 'Vui lòng đồng ý với chính sách bảo mật trước khi gửi.';
		}
		return errors;
	}

	async function onSubmit(event: React.FormEvent) {
		event.preventDefault();
		if (pending || sessionStatus === 'loading') return;

		setFieldErrors({});
		setErrorSummary(null);
		const validationErrors = validate();
		if (Object.keys(validationErrors).length > 0) {
			setFieldErrors(validationErrors);
			setErrorSummary('Vui lòng kiểm tra lại những thông tin được đánh dấu.');
			trackEvent('contact_form_error', {
				type: form.inquiryType,
				sourcePage: resolvedContext.sourcePage,
			});
			requestAnimationFrame(() =>
				formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
			);
			return;
		}

		setPending(true);
		try {
			trackEvent('contact_form_submit', {
				type: form.inquiryType,
				sourcePage: resolvedContext.sourcePage,
			});
			const response = await fetch('/api/inquiries', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					name: form.name.trim(),
					email: isAccount ? accountEmail : form.email.trim(),
					inquiryType: form.inquiryType,
					context: form.context.trim(),
					sourcePage: resolvedContext.sourcePage,
					sourceCourseSlug: resolvedContext.sourceCourseSlug,
					campaignParams: resolvedContext.campaignParams,
					agreedPrivacy: form.agreedPrivacy,
					website: form.website,
				}),
			});
			const json = (await response.json()) as {
				ok: boolean;
				error?: string;
				fields?: Record<string, string>;
			};

			if (!response.ok || !json.ok) {
				setErrorSummary(
					response.status >= 500
						? 'Lời nhắn chưa được gửi. Vui lòng thử lại hoặc liên hệ trực tiếp qua email.'
						: json.error ||
								'Lời nhắn chưa được gửi. Vui lòng thử lại hoặc liên hệ trực tiếp qua email.',
				);
				if (json.fields) setFieldErrors(json.fields);
				return;
			}

			setSuccess(true);
			trackEvent('contact_form_success', {
				type: form.inquiryType,
				sourcePage: resolvedContext.sourcePage,
			});
		} catch {
			setErrorSummary('Lời nhắn chưa được gửi. Vui lòng thử lại hoặc liên hệ trực tiếp qua email.');
		} finally {
			setPending(false);
		}
	}

	if (success) {
		return (
			<div role="status" className="pb-2">
				<p className="book-heading">Lời nhắn đã được gửi</p>
				<p className="book-lead">Cảm ơn bạn đã chia sẻ.</p>
				<p className="book-hint mt-3">
					Tôi sẽ đọc bối cảnh, xem mình có phù hợp để hỗ trợ hay không và phản hồi bằng một câu hỏi
					hoặc bước tiếp theo.
				</p>
			</div>
		);
	}

	return (
		<form
			ref={formRef}
			onSubmit={onSubmit}
			className="space-y-5"
			noValidate
			aria-busy={pending}
			aria-describedby={errorSummary ? ids.errorSummary : undefined}
			onFocusCapture={() => {
				if (startedRef.current) return;
				startedRef.current = true;
				trackEvent('contact_form_start', {
					type: form.inquiryType,
					sourcePage: resolvedContext.sourcePage,
				});
			}}
		>
			{errorSummary ? (
				<div id={ids.errorSummary} role="alert" className="book-notice">
					{errorSummary}
				</div>
			) : null}

			<div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden>
				<label>
					Website
					<input
						tabIndex={-1}
						autoComplete="off"
						value={form.website}
						onChange={(event) => update('website', event.target.value)}
					/>
				</label>
			</div>

			<div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
				<div>
					<label htmlFor={ids.name} className="book-label">
						Tên
					</label>
					<input
						id={ids.name}
						required
						autoComplete="name"
						className="book-field"
						value={form.name}
						onChange={(event) => update('name', event.target.value)}
						aria-invalid={Boolean(fieldErrors.name)}
						aria-describedby={fieldErrors.name ? `${ids.name}-error` : undefined}
					/>
					{fieldErrors.name ? (
						<p id={`${ids.name}-error`} className="book-error">
							{fieldErrors.name}
						</p>
					) : null}
				</div>
				<div>
					<label htmlFor={ids.email} className="book-label">
						Email
					</label>
					<input
						id={ids.email}
						type="email"
						required
						readOnly={isAccount}
						autoComplete="email"
						className="book-field"
						value={form.email}
						onChange={(event) => update('email', event.target.value)}
						aria-describedby={[ids.emailHelp, fieldErrors.email ? `${ids.email}-error` : '']
							.filter(Boolean)
							.join(' ')}
						aria-invalid={Boolean(fieldErrors.email)}
					/>
					<p id={ids.emailHelp} className="book-hint">
						{isAccount
							? 'Tôi sẽ phản hồi vào email của tài khoản này.'
							: 'Email bạn thường dùng để nhận phản hồi.'}
					</p>
					{fieldErrors.email ? (
						<p id={`${ids.email}-error`} className="book-error">
							{fieldErrors.email}
						</p>
					) : null}
				</div>
			</div>

			<div>
				<label htmlFor={ids.inquiryType} className="book-label">
					Chủ đề
				</label>
				<select
					id={ids.inquiryType}
					className="book-field"
					value={form.inquiryType}
					onChange={(event) => update('inquiryType', event.target.value as InquiryType)}
				>
					{PUBLIC_INQUIRY_TYPE_OPTIONS.map((option) => (
						<option key={option.value} value={option.value}>
							{option.label}
						</option>
					))}
				</select>
			</div>

			<div>
				<label htmlFor={ids.context} className="book-label">
					Lời nhắn
				</label>
				<textarea
					id={ids.context}
					required
					rows={5}
					className="book-field"
					placeholder="Bạn đang học, đang làm hay đang băn khoăn điều gì? Vài dòng là đủ."
					value={form.context}
					onChange={(event) => update('context', event.target.value)}
					aria-invalid={Boolean(fieldErrors.context)}
					aria-describedby={fieldErrors.context ? `${ids.context}-error` : undefined}
				/>
				{fieldErrors.context ? (
					<p id={`${ids.context}-error`} className="book-error">
						{fieldErrors.context}
					</p>
				) : null}
			</div>

			<div>
				<label className="flex min-h-11 items-center gap-3 text-base leading-relaxed text-ink-secondary">
					<input
						type="checkbox"
						required
						className="h-5 w-5 shrink-0 accent-[var(--pen)]"
						checked={form.agreedPrivacy}
						onChange={(event) => update('agreedPrivacy', event.target.checked)}
						aria-invalid={Boolean(fieldErrors.agreedPrivacy)}
						aria-describedby={fieldErrors.agreedPrivacy ? ids.privacyError : undefined}
					/>
					<span>
						Tôi đồng ý với{' '}
						<Link href={routes.policyPrivacy} className="text-accent underline underline-offset-2">
							chính sách bảo mật
						</Link>
						.
					</span>
				</label>
				{fieldErrors.agreedPrivacy ? (
					<p id={ids.privacyError} className="book-error">
						{fieldErrors.agreedPrivacy}
					</p>
				) : null}
			</div>

			<button
				type="submit"
				disabled={pending || sessionStatus === 'loading'}
				className="book-button"
			>
				{pending ? 'Đang gửi…' : 'Gửi lời nhắn'}
			</button>
		</form>
	);
}
