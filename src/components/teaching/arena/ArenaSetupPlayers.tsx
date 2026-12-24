'use client';

import { useMemo, useState, type FormEvent } from 'react';

import { McIcon } from '@/components/workspace/ui';
import { arenaCpSession, presentAt, type ArenaGroup } from '@/features/teaching/domain/recallArena';
import { LEARNING_EXPERIENCE_SHORT_NAME } from '@/features/teaching/domain/learningExperience';
import type {
	RecallArenaData,
	RecallArenaPlayer,
	TeachingSessionRecord,
} from '@/features/teaching/types';

import { ArenaCpStatus } from './ArenaCpStatus';
import {
	fullName,
	importArenaNames,
	matchesPlayerSearch,
	newManualPlayer,
	type ArenaConfig,
} from './arenaGame';
import styles from './arena.module.css';
import setup from './arenaSetup.module.css';

const GROUP_TAG = LEARNING_EXPERIENCE_SHORT_NAME;
const SEARCH_LIMIT = 8;

/**
 * Who plays. Everyone marked in the room starts ticked. One search box finds
 * a student in the list, or in another class of the course to add as a
 * make-up student, whose CP still goes to their own class. Guests who are
 * not in the course are typed in behind two buttons.
 */
export function ArenaSetupPlayers({
	data,
	config,
	sessions,
	hosts,
	roster,
	openingCpId,
	onChange,
	onOpenCp,
	onFinalizeCp,
}: {
	data: RecallArenaData;
	config: ArenaConfig;
	sessions: TeachingSessionRecord[];
	hosts: TeachingSessionRecord[];
	roster: RecallArenaPlayer[];
	openingCpId: string | null;
	onChange: (next: ArenaConfig) => void;
	onOpenCp: (sessionId: string) => void;
	onFinalizeCp: (sessionId: string) => void;
}) {
	const [query, setQuery] = useState('');
	const [bulkNames, setBulkNames] = useState('');
	const [bulkGroup, setBulkGroup] = useState<ArenaGroup>('CHALLENGE');
	const [bulkStatus, setBulkStatus] = useState('');
	const [adding, setAdding] = useState<'one' | 'list' | null>(null);
	const [manualName, setManualName] = useState('');
	const [manualGroup, setManualGroup] = useState<ArenaGroup>('CHALLENGE');
	const [editingId, setEditingId] = useState<string | null>(null);
	const classCode = useMemo(
		() => new Map(data.classes.map((item) => [item.id, item.classCode])),
		[data.classes],
	);
	const inGame = new Set(roster.map((player) => player.enrollmentId));
	const guests = new Set(config.guestIds);
	const excluded = new Set(config.excludedIds);
	const inRoom = (player: RecallArenaPlayer) => hosts.some((session) => presentAt(player, session));

	// Everyone the lecturer can tick here: the room, plus guests, grouped by class.
	const listed = data.players.filter((player) => inRoom(player) || guests.has(player.enrollmentId));
	const searching = Boolean(query.trim());
	const byClass = data.classes
		.map((item) => ({
			item,
			players: listed.filter(
				(player) =>
					player.classId === item.id && (!searching || matchesPlayerSearch(player, query)),
			),
		}))
		.filter((group) => group.players.length > 0);

	const listedIds = new Set(listed.map((player) => player.enrollmentId));
	const results = searching
		? data.players
				.filter((player) => !listedIds.has(player.enrollmentId))
				.filter((player) => matchesPlayerSearch(player, query))
				.slice(0, SEARCH_LIMIT)
		: [];

	function add(player: RecallArenaPlayer) {
		onChange({
			...config,
			guestIds:
				inRoom(player) || guests.has(player.enrollmentId)
					? config.guestIds
					: [...config.guestIds, player.enrollmentId],
			excludedIds: config.excludedIds.filter((id) => id !== player.enrollmentId),
		});
		setQuery('');
	}

	function importNames(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const result = importArenaNames(bulkNames, bulkGroup, data.players, config, roster);
		if (result.enrolled || result.guestsAdded) onChange(result.config);
		setBulkNames(result.remaining.join('\n'));
		setBulkStatus(
			[
				`Đã thêm ${result.enrolled + result.guestsAdded} người`,
				result.guestsAdded ? `${result.guestsAdded} khách chơi thử` : '',
				result.duplicates ? `${result.duplicates} mục đã có` : '',
				result.ambiguous
					? `${result.ambiguous} tên trùng trong môn, hãy tìm theo mã sinh viên`
					: '',
				result.tooLong ? `${result.tooLong} tên dài quá 80 ký tự` : '',
			]
				.filter(Boolean)
				.join(' · '),
		);
	}

	function saveManual(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const name = manualName.trim().replace(/\s+/g, ' ');
		if (!name) return;
		const manualPlayers = editingId
			? config.manualPlayers.map((player) =>
					player.id === editingId ? { ...player, name, group: manualGroup } : player,
				)
			: [...config.manualPlayers, newManualPlayer(name, manualGroup)];
		onChange({ ...config, manualPlayers });
		closeManual();
	}

	function closeManual() {
		setManualName('');
		setManualGroup('CHALLENGE');
		// The form stays open for the next guest; an edit is done after one.
		if (editingId) setAdding(null);
		setEditingId(null);
	}

	function editManual(id: string) {
		const player = config.manualPlayers.find((item) => item.id === id);
		if (!player) return;
		setManualName(player.name);
		setManualGroup(player.group);
		setEditingId(id);
		setAdding('one');
	}

	function toggle(player: RecallArenaPlayer) {
		const id = player.enrollmentId;
		// A make-up student leaves the list; a student of a class in the room stays, unticked.
		if (guests.has(id) && !inRoom(player) && !config.classIds.includes(player.classId)) {
			onChange({ ...config, guestIds: config.guestIds.filter((item) => item !== id) });
			return;
		}
		onChange({
			...config,
			excludedIds: excluded.has(id)
				? config.excludedIds.filter((item) => item !== id)
				: [...config.excludedIds, id],
		});
	}

	/** Tick or untick a whole class at once, to pick a few students quickly. */
	function setAll(players: readonly RecallArenaPlayer[], ticked: boolean) {
		const ids = new Set(players.map((player) => player.enrollmentId));
		const others = config.excludedIds.filter((id) => !ids.has(id));
		onChange({ ...config, excludedIds: ticked ? others : [...others, ...ids] });
	}

	function guestNote(player: RecallArenaPlayer) {
		const target = arenaCpSession(player, hosts, sessions);
		if (!target) {
			return (
				<span className={styles.setupHint} data-tone="bad">
					Chưa có buổi phù hợp để ghi CP cho bạn này ở lớp {classCode.get(player.classId)}.
				</span>
			);
		}
		return (
			<span className={setup.guestNote}>
				<span className={styles.setupHint}>
					{config.classIds.includes(player.classId) ? 'Chưa điểm danh' : 'Học bù'} · CP ghi vào lớp{' '}
					{classCode.get(player.classId)}, tuần {target.weekNumber}
				</span>
				{target.participationOpen ? null : (
					<ArenaCpStatus
						session={target}
						opening={openingCpId === target.id}
						onOpen={onOpenCp}
						onFinalize={onFinalizeCp}
					/>
				)}
			</span>
		);
	}

	return (
		<div className={setup.section}>
			<div className={setup.sectionHead}>
				<h3 className={setup.sectionTitle}>{roster.length} bạn trong trận</h3>
				<span className={setup.rowActions}>
					<button
						type="button"
						className={styles.smallButton}
						aria-expanded={adding === 'one'}
						onClick={() => setAdding(adding === 'one' ? null : 'one')}
					>
						<McIcon name="add" size={16} />
						Thêm khách
					</button>
					<button
						type="button"
						className={styles.smallButton}
						aria-expanded={adding === 'list'}
						onClick={() => setAdding(adding === 'list' ? null : 'list')}
					>
						Dán danh sách tên
					</button>
				</span>
			</div>

			{adding === 'one' ? (
				<form className={setup.addBox} onSubmit={saveManual}>
					<label className={setup.searchLabel} htmlFor="arena-manual-name">
						{editingId ? 'Sửa khách' : 'Thêm người không có trong danh sách'}
					</label>
					<div className={setup.manualFields}>
						<input
							id="arena-manual-name"
							className={setup.searchInput}
							placeholder="Họ và tên"
							autoComplete="off"
							value={manualName}
							onChange={(event) => setManualName(event.target.value)}
							maxLength={80}
							required
						/>
						<select
							className={setup.select}
							aria-label="Nhóm của người ngoài danh sách"
							value={manualGroup}
							onChange={(event) => setManualGroup(event.target.value as ArenaGroup)}
						>
							<option value="CHALLENGE">{GROUP_TAG.CHALLENGE}</option>
							<option value="SUPPORT">{GROUP_TAG.SUPPORT}</option>
						</select>
						<button type="submit" className={styles.smallButton} disabled={!manualName.trim()}>
							{editingId ? 'Lưu sửa' : 'Thêm vào trận'}
						</button>
						{editingId ? (
							<button type="button" className={styles.textButton} onClick={closeManual}>
								Hủy
							</button>
						) : null}
					</div>
					<p className={styles.setupHint}>Khách chơi thử, không ghi CP hay Gift.</p>
				</form>
			) : null}

			{adding === 'list' ? (
				<form className={setup.addBox} onSubmit={importNames}>
					<label className={setup.searchLabel} htmlFor="arena-bulk-names">
						Danh sách họ và tên
					</label>
					<textarea
						id="arena-bulk-names"
						className={`${setup.searchInput} ${setup.bulkInput}`}
						aria-describedby="arena-bulk-help"
						rows={4}
						value={bulkNames}
						onChange={(event) => {
							setBulkNames(event.target.value);
							setBulkStatus('');
						}}
					/>
					<p id="arena-bulk-help" className={styles.setupHint}>
						Mỗi dòng một tên. Tên trùng với một bạn trong môn sẽ được gắn với bạn đó; tên lạ vào
						trận như khách chơi thử.
					</p>
					<div className={setup.manualFields}>
						<label className={setup.inline}>
							<span className={setup.inlineLabel}>Nhóm cho khách</span>
							<select
								className={setup.select}
								value={bulkGroup}
								onChange={(event) => setBulkGroup(event.target.value as ArenaGroup)}
							>
								<option value="CHALLENGE">{GROUP_TAG.CHALLENGE}</option>
								<option value="SUPPORT">{GROUP_TAG.SUPPORT}</option>
							</select>
						</label>
						<button type="submit" className={styles.smallButton} disabled={!bulkNames.trim()}>
							Thêm danh sách
						</button>
					</div>
					{bulkStatus ? (
						<p className={styles.setupHint} role="status">
							{bulkStatus}
						</p>
					) : null}
				</form>
			) : null}

			<input
				id="arena-player-search"
				type="search"
				className={setup.searchInput}
				aria-label="Tìm trong trận hoặc thêm bạn học bù từ lớp khác"
				placeholder="Tìm tên hoặc mã sinh viên, kể cả bạn học bù ở lớp khác"
				autoComplete="off"
				value={query}
				onChange={(event) => setQuery(event.target.value)}
			/>
			{results.length ? (
				<section className={setup.playerGroup} aria-label="Bạn chưa ở trong trận">
					<h4 className={setup.groupTitle}>Chưa ở trong trận</h4>
					<ul className={setup.results} aria-label="Kết quả tìm sinh viên">
						{results.map((player) => (
							<li key={player.enrollmentId}>
								<button type="button" className={setup.result} onClick={() => add(player)}>
									<span>
										{fullName(player)}
										<span className={styles.setupHint}>
											{' '}
											· Lớp {classCode.get(player.classId)} · {player.studentCode}
										</span>
									</span>
									<span className={setup.addTag}>
										<McIcon name="add" size={16} />
										Thêm
									</span>
								</button>
							</li>
						))}
					</ul>
				</section>
			) : null}
			{searching && !results.length && !byClass.length ? (
				<p className={styles.setupHint}>Không tìm thấy sinh viên nào trong môn.</p>
			) : null}

			{config.manualPlayers.length > 0 && !searching ? (
				<section className={setup.playerGroup} aria-label="Người ngoài danh sách">
					<h4 className={setup.groupTitle}>
						Khách <span className={styles.count}>{config.manualPlayers.length}</span>
					</h4>
					<ul className={setup.playerList}>
						{config.manualPlayers.map((player) => (
							<li key={player.id} className={setup.player}>
								<div className={setup.playerHead}>
									<span className={setup.playerName}>{player.name}</span>
									<span className={setup.groupTag}>{GROUP_TAG[player.group]}</span>
									<button
										type="button"
										className={styles.linkButton}
										onClick={() => editManual(player.id)}
									>
										Sửa
									</button>
									<button
										type="button"
										className={styles.linkButton}
										onClick={() => {
											onChange({
												...config,
												manualPlayers: config.manualPlayers.filter((item) => item.id !== player.id),
											});
											if (editingId === player.id) closeManual();
										}}
									>
										Xóa
									</button>
								</div>
							</li>
						))}
					</ul>
				</section>
			) : null}

			{listed.length === 0 && config.manualPlayers.length === 0 && !searching ? (
				<p className={setup.empty}>
					Chưa có ai trong trận. Chọn lớp ở tab “Trận đấu”, hoặc tìm sinh viên ở ô trên.
				</p>
			) : null}
			{byClass.map(({ item, players }) => {
				const ticked = players.filter((player) => inGame.has(player.enrollmentId)).length;
				const all = ticked === players.length;
				return (
					<section key={item.id} className={setup.playerGroup} aria-label={`Lớp ${item.classCode}`}>
						<div className={setup.sectionHead}>
							<h4 className={setup.groupTitle}>
								Lớp {item.classCode}
								<span className={styles.count}>
									{ticked}/{players.length}
								</span>
							</h4>
							{searching ? null : (
								<button
									type="button"
									className={setup.quietButton}
									onClick={() => setAll(players, !all)}
								>
									{all ? 'Bỏ chọn cả lớp' : 'Chọn cả lớp'}
								</button>
							)}
						</div>
						<ul className={setup.playerList}>
							{players.map((player) => (
								<li
									key={player.enrollmentId}
									className={setup.player}
									data-off={!inGame.has(player.enrollmentId) || undefined}
								>
									<label className={setup.playerHead}>
										<input
											type="checkbox"
											checked={inGame.has(player.enrollmentId)}
											onChange={() => toggle(player)}
										/>
										<span className={setup.playerName}>{fullName(player)}</span>
										{player.group ? (
											<span className={setup.groupTag}>{GROUP_TAG[player.group]}</span>
										) : null}
									</label>
									{inRoom(player) || !inGame.has(player.enrollmentId) ? null : guestNote(player)}
								</li>
							))}
						</ul>
					</section>
				);
			})}
		</div>
	);
}
