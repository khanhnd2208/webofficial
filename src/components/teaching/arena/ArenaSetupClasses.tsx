'use client';

import { McIcon } from '@/components/workspace/ui';
import { routes } from '@/config/routes';
import { presentAt } from '@/features/teaching/domain/recallArena';
import type { RecallArenaData, TeachingSessionRecord } from '@/features/teaching/types';

import { ArenaCpStatus } from './ArenaCpStatus';
import {
	addWholeClass,
	enrolledAt,
	removeClassGuests,
	sessionLabel,
	toggleClass,
	type ArenaConfig,
} from './arenaGame';
import styles from './arena.module.css';
import setup from './arenaSetup.module.css';

/**
 * The classes in the room and the session each one plays. A session without
 * attendance is not a dead end: the lecturer can open the roll call (this
 * screen reads it again on return) or let the whole class play as it is.
 */
export function ArenaSetupClasses({
	data,
	config,
	sessions,
	openingCpId,
	refreshing,
	onChange,
	onOpenCp,
	onFinalizeCp,
	onRefresh,
}: {
	data: RecallArenaData;
	config: ArenaConfig;
	sessions: TeachingSessionRecord[];
	openingCpId: string | null;
	refreshing: boolean;
	onChange: (next: ArenaConfig) => void;
	onOpenCp: (sessionId: string) => void;
	onFinalizeCp: (sessionId: string) => void;
	onRefresh: () => void;
}) {
	return (
		<section className={setup.section} aria-labelledby="arena-setup-classes">
			<div className={setup.sectionHead}>
				<h3 id="arena-setup-classes" className={setup.sectionTitle}>
					Lớp trong phòng
				</h3>
				{data.classes.length ? (
					<button
						type="button"
						className={setup.quietButton}
						disabled={refreshing}
						onClick={onRefresh}
						title="Lấy điểm danh mới nhất. Các lựa chọn và lịch sử gọi vẫn giữ."
					>
						<McIcon name="retry" size={16} />
						{refreshing ? 'Đang cập nhật…' : 'Cập nhật điểm danh'}
					</button>
				) : null}
			</div>
			{data.classes.length === 0 ? (
				<p className={styles.setupHint}>Môn này chưa có lớp nào đang hoạt động.</p>
			) : (
				<ul className={setup.list}>
					{data.classes.map((item) => {
						const checked = config.classIds.includes(item.id);
						const classSessions = sessions.filter((session) => session.classId === item.id);
						const session = classSessions.find(
							(entry) => entry.id === config.sessionByClass[item.id],
						);
						const present = session
							? data.players.filter((player) => presentAt(player, session)).length
							: 0;
						const enrolled = session ? enrolledAt(data.players, session) : [];
						const added = enrolled.filter((player) =>
							config.guestIds.includes(player.enrollmentId),
						).length;
						const isToday = classSessions.some(
							(entry) => entry.id === item.defaultSessionId && entry.heldOn === data.todayIso,
						);
						return (
							<li key={item.id} className={setup.classCard} data-checked={checked || undefined}>
								<label className={setup.classHead}>
									<input
										type="checkbox"
										checked={checked}
										onChange={() => onChange(toggleClass(config, data, item.id))}
									/>
									<span className={setup.className}>
										Lớp {item.classCode}
										<span className={styles.setupHint}>{item.term}</span>
									</span>
									{isToday ? <span className={setup.badge}>Hôm nay</span> : null}
								</label>
								{checked ? (
									<div className={setup.classBody}>
										<select
											className={setup.select}
											aria-label={`Buổi học của lớp ${item.classCode}`}
											value={config.sessionByClass[item.id] ?? ''}
											onChange={(event) =>
												onChange({
													...config,
													sessionByClass: {
														...config.sessionByClass,
														[item.id]: event.target.value,
													},
												})
											}
										>
											{classSessions.length === 0 ? (
												<option value="">Lớp chưa có buổi học</option>
											) : null}
											{classSessions.map((entry) => (
												<option key={entry.id} value={entry.id}>
													{sessionLabel(entry, item.tutorials)}
												</option>
											))}
										</select>
										{session && present > 0 ? (
											<div className={setup.classMeta}>
												<span className={styles.setupHint} data-tone="ok">
													{present} bạn có mặt
												</span>
												<ArenaCpStatus
													session={session}
													opening={openingCpId === session.id}
													onOpen={onOpenCp}
													onFinalize={onFinalizeCp}
												/>
											</div>
										) : null}
										{session && present === 0 ? (
											<div className={setup.classEmpty}>
												<p>
													{added ? (
														`${added} bạn vào trận mà chưa điểm danh.`
													) : (
														<>Chưa ai được điểm danh có mặt ở buổi này.</>
													)}
												</p>
												<span className={setup.rowActions}>
													<a
														className={styles.smallButton}
														href={routes.mySpaceTeachingClassTab(
															item.id,
															'attendance',
															session.weekNumber,
															session.tutorialClassId,
														)}
														target="_blank"
														rel="noreferrer"
														title="Mở trong tab mới. Quay lại đây, danh sách tự cập nhật."
													>
														Điểm danh
														<McIcon name="open_in_new" size={14} />
													</a>
													{added ? (
														<button
															type="button"
															className={styles.smallButton}
															onClick={() => onChange(removeClassGuests(config, data, item.id))}
														>
															Bỏ cả lớp ra
														</button>
													) : enrolled.length ? (
														<button
															type="button"
															className={styles.smallButton}
															onClick={() => onChange(addWholeClass(config, data, session))}
														>
															Cho cả lớp vào trận ({enrolled.length})
														</button>
													) : null}
												</span>
												{added ? (
													<ArenaCpStatus
														session={session}
														opening={openingCpId === session.id}
														onOpen={onOpenCp}
														onFinalize={onFinalizeCp}
													/>
												) : null}
											</div>
										) : null}
									</div>
								) : null}
							</li>
						);
					})}
				</ul>
			)}
		</section>
	);
}
