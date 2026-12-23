'use client';

import { useMemo, useState } from 'react';

import type { UserProfileDTO } from '@/types/userProfile';

interface ProfileFormProps {
	initialProfile: UserProfileDTO;
}

interface ProfileFormState {
	dateOfBirth: string;
	university: string;
	major: string;
	bio: string;
}

function toDateInputValue(iso: string | null): string {
	if (!iso) return '';
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return '';
	return date.toISOString().slice(0, 10);
}

export default function ProfileForm({ initialProfile }: ProfileFormProps) {
	const [form, setForm] = useState<ProfileFormState>({
		dateOfBirth: toDateInputValue(initialProfile.dateOfBirth),
		university: initialProfile.university,
		major: initialProfile.major,
		bio: initialProfile.bio,
	});
	const [isSaving, setIsSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [success, setSuccess] = useState<string | null>(null);
	const [updatedAt, setUpdatedAt] = useState<string | null>(initialProfile.updatedAt);

	const bioCount = useMemo(() => form.bio.length, [form.bio]);

	async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		setError(null);
		setSuccess(null);
		setIsSaving(true);

		try {
			const response = await fetch('/api/profile', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					dateOfBirth: form.dateOfBirth || null,
					university: form.university,
					major: form.major,
					bio: form.bio,
				}),
			});

			const json = (await response.json()) as {
				ok?: boolean;
				error?: string;
				data?: UserProfileDTO;
			};

			if (!response.ok || !json.ok || !json.data) {
				throw new Error(json.error || 'Không thể lưu hồ sơ.');
			}

			setForm({
				dateOfBirth: toDateInputValue(json.data.dateOfBirth),
				university: json.data.university,
				major: json.data.major,
				bio: json.data.bio,
			});
			setUpdatedAt(json.data.updatedAt);
			setSuccess('Đã lưu hồ sơ thành công.');
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không thể lưu hồ sơ.');
		} finally {
			setIsSaving(false);
		}
	}

	return (
		<form onSubmit={onSubmit} className="mt-9 grid gap-x-12 gap-y-7 sm:grid-cols-2">
			<div>
				<label htmlFor="name" className="book-label">
					Họ tên
				</label>
				<input id="name" type="text" value={initialProfile.name} disabled className="book-field" />
			</div>
			<div>
				<label htmlFor="email" className="book-label">
					Email
				</label>
				<input
					id="email"
					type="email"
					value={initialProfile.email}
					disabled
					className="book-field"
				/>
			</div>
			<div>
				<label htmlFor="university" className="book-label">
					Trường đại học
				</label>
				<input
					id="university"
					type="text"
					maxLength={120}
					placeholder="Ví dụ: Đại học Hà Nội"
					value={form.university}
					onChange={(e) => setForm((prev) => ({ ...prev, university: e.target.value }))}
					className="book-field"
				/>
			</div>
			<div>
				<label htmlFor="major" className="book-label">
					Chuyên ngành
				</label>
				<input
					id="major"
					type="text"
					maxLength={120}
					placeholder="Ví dụ: Quản trị kinh doanh"
					value={form.major}
					onChange={(e) => setForm((prev) => ({ ...prev, major: e.target.value }))}
					className="book-field"
				/>
			</div>
			<div>
				<label htmlFor="dob" className="book-label">
					Ngày sinh
				</label>
				<input
					id="dob"
					type="date"
					value={form.dateOfBirth}
					onChange={(e) => setForm((prev) => ({ ...prev, dateOfBirth: e.target.value }))}
					className="book-field"
				/>
			</div>

			<div className="sm:col-span-2">
				<div className="flex items-baseline justify-between gap-4">
					<label htmlFor="bio" className="book-label">
						Giới thiệu
					</label>
					<span className="book-hint tabular-nums">{bioCount}/600</span>
				</div>
				<textarea
					id="bio"
					rows={5}
					maxLength={600}
					placeholder="Bạn là ai, đang học hay làm gì?"
					value={form.bio}
					onChange={(e) => setForm((prev) => ({ ...prev, bio: e.target.value }))}
					className="book-field"
				/>
			</div>

			<div className="flex flex-wrap items-center gap-x-6 gap-y-3 sm:col-span-2">
				<button type="submit" disabled={isSaving} className="book-button">
					{isSaving ? 'Đang lưu…' : 'Lưu hồ sơ'}
				</button>
				{error ? (
					<p role="alert" className="text-base text-error">
						{error}
					</p>
				) : (
					<p
						role="status"
						className={`text-base ${success ? 'text-success' : 'text-ink-secondary'}`}
					>
						{success ??
							(updatedAt
								? `Cập nhật lần cuối ngày ${new Date(updatedAt).toLocaleDateString('vi-VN')}`
								: 'Bạn chưa cập nhật hồ sơ lần nào.')}
					</p>
				)}
			</div>
		</form>
	);
}
