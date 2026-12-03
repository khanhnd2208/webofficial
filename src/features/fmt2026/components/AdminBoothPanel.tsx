'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';

import pageStyles from '@/components/admin/AdminPages.module.css';
import {
	AdminBadge,
	AdminButton,
	AdminKpiStrip,
	AdminStat,
} from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { useAdminConfirm } from '@/components/admin/useAdminConfirm';

import { PRIZE_TIERS, type PrizeTier } from '../domain/drawPool';
import type { AdminOverview, AdminPrize } from '../types';
import { boothEndpoints, boothFetch } from './boothApi';

const REFRESH_MS = 10_000;

const TIER_LABEL: Record<PrizeTier, string> = {
	common: 'Thường',
	rare: 'Hiếm',
	epic: 'Đặc biệt',
};

const timeFormatter = new Intl.DateTimeFormat('vi-VN', {
	timeZone: 'Asia/Ho_Chi_Minh',
	day: '2-digit',
	month: '2-digit',
	hour: '2-digit',
	minute: '2-digit',
	second: '2-digit',
});

type Notice = { tone: 'success' | 'danger'; text: string } | null;

export function AdminBoothPanel({ initial }: { initial: AdminOverview }) {
	const [overview, setOverview] = useState(initial);
	const [notice, setNotice] = useState<Notice>(null);
	const [busy, setBusy] = useState<string | null>(null);
	const { confirm, dialog } = useAdminConfirm();

	const refresh = useCallback(async () => {
		try {
			setOverview(await boothFetch<AdminOverview>(boothEndpoints.admin));
		} catch {
			// Keep the last good numbers; the next tick retries.
		}
	}, []);

	useEffect(() => {
		const timer = window.setInterval(() => void refresh(), REFRESH_MS);
		return () => window.clearInterval(timer);
	}, [refresh]);

	async function run(key: string, action: () => Promise<unknown>, success: string) {
		setBusy(key);
		setNotice(null);
		try {
			await action();
			await refresh();
			setNotice({ tone: 'success', text: success });
		} catch (error) {
			setNotice({ tone: 'danger', text: error instanceof Error ? error.message : 'Có lỗi xảy ra' });
		} finally {
			setBusy(null);
		}
	}

	const patchSettings = (body: Record<string, unknown>) =>
		boothFetch(boothEndpoints.adminSettings, { method: 'PATCH', body: JSON.stringify(body) });

	const shortfall = overview.prizesLeft - (overview.settings.totalSpins - overview.spinsUsed);
	const usedPct =
		overview.settings.totalSpins > 0
			? Math.min(100, Math.round((overview.spinsUsed / overview.settings.totalSpins) * 100))
			: 0;

	async function handleVoidLast() {
		const accepted = await confirm({
			title: 'Hoàn tác lượt quay gần nhất?',
			description:
				'Lượt quay cuối cùng sẽ bị đánh dấu hoàn tác và món quà sẽ được trả lại vào kho.',
			confirmLabel: 'Hoàn tác lượt cuối',
		});
		if (!accepted) return;
		await run(
			'void',
			() => boothFetch(boothEndpoints.adminVoid, { method: 'POST' }),
			'Đã hoàn tác lượt gần nhất',
		);
	}

	return (
		<div className={styles.stack}>
			<AdminKpiStrip columns={4} ariaLabel="Tổng quan">
				<AdminStat
					label="Trạng thái quầy"
					value={overview.settings.isOpen ? 'Đang mở' : 'Đang đóng'}
					note={overview.settings.hasPin ? 'Đã đặt mã PIN mở khóa' : 'Chưa đặt mã PIN'}
					badge={
						<AdminBadge tone={overview.settings.isOpen ? 'success' : 'neutral'} dot>
							{overview.settings.isOpen ? 'Hoạt động' : 'Tạm đóng'}
						</AdminBadge>
					}
				/>
				<AdminStat
					label="Đã quay"
					value={`${overview.spinsUsed}/${overview.settings.totalSpins}`}
					note={`${usedPct}% tổng lượt dự kiến`}
				/>
				<AdminStat
					label="Quà còn trong kho"
					value={String(overview.prizesLeft)}
					note={`${overview.prizes.filter((p) => p.isActive).length}/${overview.prizes.length} món đang bật`}
				/>
				<AdminStat
					label="Ô Chúc may mắn còn"
					value={String(overview.luckLeft)}
					note={`Còn ${overview.spinsLeft} lượt quay`}
				/>
			</AdminKpiStrip>

			{notice ? (
				<p
					role="status"
					className={styles.feedback}
					data-error={notice.tone === 'danger' ? 'true' : undefined}
				>
					<strong className="font-semibold">{notice.tone === 'success' ? 'Xong:' : 'Lỗi:'}</strong>{' '}
					{notice.text}
				</p>
			) : null}

			<SettingsControlStrip
				key={overview.settings.totalSpins}
				overview={overview}
				busy={busy}
				shortfall={shortfall}
				onToggle={() =>
					run(
						'open',
						() => patchSettings({ isOpen: !overview.settings.isOpen }),
						overview.settings.isOpen ? 'Đã đóng quầy quà' : 'Đã mở quầy quà',
					)
				}
				onTotal={(totalSpins) =>
					run('total', () => patchSettings({ totalSpins }), 'Đã lưu tổng lượt')
				}
				onPin={(pin) =>
					run('pin', () => patchSettings({ pin }), 'Đã đổi PIN; máy cũ phải nhập lại')
				}
			/>

			<section className={styles.card} aria-label="Kho quà">
				<header className={styles.cardHeader}>
					<div>
						<h2 className={styles.cardTitle}>
							Kho quà
							<span className={styles.cardCount}>{overview.prizes.length}</span>
						</h2>
						<p className={styles.meta}>
							Nhấp trực tiếp vào tên hoặc dùng nút −/+ để cập nhật số lượng ngay khi đang quay.
						</p>
					</div>
				</header>
				<div className="overflow-x-auto">
					<table className={`${styles.table} ${styles.tableWide}`}>
						<thead>
							<tr>
								<th>Tên quà</th>
								<th>Còn lại</th>
								<th>Độ hiếm</th>
								<th>Bật</th>
								<th aria-label="Lưu" />
							</tr>
						</thead>
						<tbody>
							{overview.prizes.map((prize) => (
								<PrizeRow
									key={`${prize.id}:${prize.remaining}:${prize.name}:${prize.tier}:${prize.isActive}`}
									prize={prize}
									busy={busy === prize.id}
									onSave={(body) =>
										run(
											prize.id,
											() =>
												boothFetch(boothEndpoints.adminPrize(prize.id), {
													method: 'PATCH',
													body: JSON.stringify(body),
												}),
											`Đã lưu ${body.name ?? prize.name}`,
										)
									}
								/>
							))}
						</tbody>
					</table>
				</div>
				<NewPrizeForm
					busy={busy === 'new'}
					onCreate={(body) =>
						run(
							'new',
							() =>
								boothFetch(boothEndpoints.adminPrizes, {
									method: 'POST',
									body: JSON.stringify(body),
								}),
							`Đã thêm ${body.name}`,
						)
					}
				/>
			</section>

			<section className={styles.card} aria-label="Lịch sử lượt quay">
				<header className={styles.cardHeader}>
					<h2 className={styles.cardTitle}>
						Lịch sử lượt quay
						<span className={styles.cardCount}>{overview.draws.length}</span>
					</h2>
					<AdminButton
						tone="danger"
						size="sm"
						pending={busy === 'void'}
						disabled={overview.spinsUsed === 0}
						onClick={() => void handleVoidLast()}
					>
						Hoàn tác lượt cuối
					</AdminButton>
				</header>
				{overview.draws.length === 0 ? (
					<p className={styles.cardEmpty}>Chưa có lượt quay nào.</p>
				) : (
					<div className="overflow-x-auto">
						<table className={`${styles.table} ${styles.tableMedium}`}>
							<thead>
								<tr>
									<th>Thời gian</th>
									<th>Kết quả</th>
									<th>Trạng thái</th>
								</tr>
							</thead>
							<tbody>
								{overview.draws.map((draw) => (
									<tr key={draw.id}>
										<td className="whitespace-nowrap text-muted tabular-nums">
											{timeFormatter.format(new Date(draw.createdAt))}
										</td>
										<td className="font-medium text-foreground">
											{draw.voidedAt ? (
												<s className="text-muted">{draw.prizeName}</s>
											) : (
												draw.prizeName
											)}
										</td>
										<td>
											{draw.voidedAt ? (
												<AdminBadge tone="warning" dot>
													Đã hoàn tác
												</AdminBadge>
											) : draw.isLuck ? (
												<AdminBadge dot>May mắn</AdminBadge>
											) : (
												<AdminBadge tone="success" dot>
													Trúng quà
												</AdminBadge>
											)}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}
			</section>

			{dialog}
		</div>
	);
}

function SettingsControlStrip({
	overview,
	busy,
	shortfall,
	onToggle,
	onTotal,
	onPin,
}: {
	overview: AdminOverview;
	busy: string | null;
	shortfall: number;
	onToggle: () => void;
	onTotal: (totalSpins: number) => void;
	onPin: (pin: string) => void;
}) {
	const [total, setTotal] = useState(String(overview.settings.totalSpins));
	const [pin, setPin] = useState('');

	function submitTotal(event: FormEvent) {
		event.preventDefault();
		const value = Number(total);
		if (Number.isInteger(value) && value >= 0) onTotal(value);
	}

	function submitPin(event: FormEvent) {
		event.preventDefault();
		if (/^\d{4,12}$/.test(pin)) {
			onPin(pin);
			setPin('');
		}
	}

	return (
		<section className={pageStyles.controlStrip} aria-label="Điều khiển quầy quà">
			<div className={pageStyles.controlStripCell}>
				<div>
					<p className="text-xs font-semibold text-foreground">Mở / đóng quầy</p>
					<p className={`${styles.meta} mt-1`}>
						{overview.settings.isOpen
							? 'Máy ở booth đang quay được bình thường.'
							: 'Đang đóng: máy ở booth chỉ xem, không quay được.'}
					</p>
				</div>
				<div>
					<AdminButton
						size="sm"
						tone={overview.settings.isOpen ? 'danger' : 'primary'}
						pending={busy === 'open'}
						onClick={onToggle}
					>
						{overview.settings.isOpen ? 'Đóng quầy' : 'Mở quầy'}
					</AdminButton>
				</div>
			</div>

			<form className={pageStyles.controlStripCell} onSubmit={submitTotal}>
				<div>
					<label htmlFor="fmt-total-spins" className="text-xs font-semibold text-foreground">
						Tổng lượt quay
					</label>
					<div className="mt-2 flex items-center gap-2">
						<input
							id="fmt-total-spins"
							className={styles.control}
							type="number"
							min={0}
							inputMode="numeric"
							value={total}
							onChange={(event) => setTotal(event.target.value)}
						/>
						<AdminButton size="sm" tone="secondary" pending={busy === 'total'} type="submit">
							Lưu tổng lượt
						</AdminButton>
					</div>
				</div>
				<p className={styles.meta}>Ô &ldquo;Chúc may mắn&rdquo; = tổng lượt − đã quay − quà còn.</p>
				{shortfall > 0 ? (
					<p className="text-xs font-semibold text-error">
						Quà nhiều hơn lượt còn lại {shortfall} món: không có ô Chúc may mắn.
					</p>
				) : null}
			</form>

			<form className={pageStyles.controlStripCell} onSubmit={submitPin}>
				<div>
					<label htmlFor="fmt-booth-pin" className="text-xs font-semibold text-foreground">
						{overview.settings.hasPin ? 'Đổi mã PIN booth' : 'Đặt mã PIN booth'}
					</label>
					<div className="mt-2 flex items-center gap-2">
						<input
							id="fmt-booth-pin"
							className={styles.control}
							type="password"
							inputMode="numeric"
							autoComplete="new-password"
							placeholder="4–12 chữ số"
							value={pin}
							onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 12))}
						/>
						<AdminButton
							size="sm"
							tone="secondary"
							pending={busy === 'pin'}
							disabled={!/^\d{4,12}$/.test(pin)}
							type="submit"
						>
							Lưu PIN
						</AdminButton>
					</div>
				</div>
				<p className={styles.meta}>Máy ở booth nhập PIN một lần để mở khóa phiên.</p>
			</form>
		</section>
	);
}

type PrizePatch = Partial<Pick<AdminPrize, 'name' | 'remaining' | 'tier' | 'isActive'>>;

function PrizeRow({
	prize,
	busy,
	onSave,
}: {
	prize: AdminPrize;
	busy: boolean;
	onSave: (body: PrizePatch) => void;
}) {
	const [name, setName] = useState(prize.name);
	const [remaining, setRemaining] = useState(String(prize.remaining));
	const [tier, setTier] = useState<PrizeTier>(prize.tier);
	const [isActive, setIsActive] = useState(prize.isActive);

	const count = Number(remaining);
	const valid = name.trim().length > 0 && Number.isInteger(count) && count >= 0;
	const dirty =
		name !== prize.name ||
		count !== prize.remaining ||
		tier !== prize.tier ||
		isActive !== prize.isActive;

	function save() {
		const body: PrizePatch = {};
		if (name !== prize.name) body.name = name.trim();
		if (count !== prize.remaining) body.remaining = count;
		if (tier !== prize.tier) body.tier = tier;
		if (isActive !== prize.isActive) body.isActive = isActive;
		onSave(body);
	}

	return (
		<tr>
			<td>
				<input
					className={pageStyles.inlineInput}
					aria-label="Tên quà"
					value={name}
					onChange={(event) => setName(event.target.value)}
				/>
			</td>
			<td>
				<div className={pageStyles.stepper}>
					<button
						type="button"
						className={pageStyles.stepperBtn}
						aria-label={`Bớt 1 ${prize.name}`}
						disabled={busy || prize.remaining === 0}
						onClick={() => onSave({ remaining: prize.remaining - 1 })}
					>
						−
					</button>
					<input
						className={pageStyles.stepperInput}
						aria-label={`Số ${prize.name} còn lại`}
						type="number"
						min={0}
						inputMode="numeric"
						value={remaining}
						onChange={(event) => setRemaining(event.target.value)}
					/>
					<button
						type="button"
						className={pageStyles.stepperBtn}
						aria-label={`Thêm 1 ${prize.name}`}
						disabled={busy}
						onClick={() => onSave({ remaining: prize.remaining + 1 })}
					>
						+
					</button>
				</div>
			</td>
			<td>
				<select
					className={pageStyles.inlineSelect}
					aria-label="Độ hiếm"
					value={tier}
					onChange={(event) => setTier(event.target.value as PrizeTier)}
				>
					{PRIZE_TIERS.map((value) => (
						<option key={value} value={value}>
							{TIER_LABEL[value]}
						</option>
					))}
				</select>
			</td>
			<td>
				<label className="inline-flex cursor-pointer items-center gap-2 text-xs text-foreground-secondary">
					<input
						type="checkbox"
						className="h-4 w-4 accent-accent"
						aria-label={`Bật ${prize.name}`}
						checked={isActive}
						onChange={(event) => setIsActive(event.target.checked)}
					/>
					<span>{isActive ? 'Bật' : 'Tắt'}</span>
				</label>
			</td>
			<td className={styles.numeric}>
				<AdminButton
					size="sm"
					tone={dirty ? 'primary' : 'quiet'}
					pending={busy}
					disabled={!dirty || !valid}
					onClick={save}
				>
					Lưu
				</AdminButton>
			</td>
		</tr>
	);
}

function NewPrizeForm({
	busy,
	onCreate,
}: {
	busy: boolean;
	onCreate: (body: { name: string; remaining: number; tier: PrizeTier }) => void;
}) {
	const [name, setName] = useState('');
	const [remaining, setRemaining] = useState('1');
	const [tier, setTier] = useState<PrizeTier>('common');
	const count = Number(remaining);
	const valid = name.trim().length > 0 && Number.isInteger(count) && count >= 0;

	function submit(event: FormEvent) {
		event.preventDefault();
		if (!valid) return;
		onCreate({ name: name.trim(), remaining: count, tier });
		setName('');
		setRemaining('1');
	}

	return (
		<form
			className="flex flex-wrap items-end gap-3 border-t border-border bg-surface-secondary px-4 py-3"
			onSubmit={submit}
		>
			<label className={`${styles.field} min-w-52 flex-1`}>
				Thêm món quà mới
				<input
					className={styles.control}
					placeholder="Ví dụ: Móc khóa FMT"
					value={name}
					onChange={(event) => setName(event.target.value)}
				/>
			</label>
			<label className={`${styles.field} w-24`}>
				Số lượng
				<input
					className={styles.control}
					type="number"
					min={0}
					value={remaining}
					onChange={(event) => setRemaining(event.target.value)}
				/>
			</label>
			<label className={`${styles.field} w-36`}>
				Độ hiếm
				<select
					className={styles.control}
					value={tier}
					onChange={(event) => setTier(event.target.value as PrizeTier)}
				>
					{PRIZE_TIERS.map((value) => (
						<option key={value} value={value}>
							{TIER_LABEL[value]}
						</option>
					))}
				</select>
			</label>
			<AdminButton tone="secondary" icon="plus" pending={busy} disabled={!valid} type="submit">
				Thêm
			</AdminButton>
		</form>
	);
}
