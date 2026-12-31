import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { Icon } from '@/components/ui/Icon';
import { routes } from '@/config/routes';

import styles from './booking.module.css';

const PICTURES = {
	cups: { src: '/brand/booking/cuoc-hen.webp', size: 608 },
	notebook: { src: '/brand/booking/loi-nhan.webp', size: 480 },
	letter: { src: '/brand/booking/thu-xac-nhan.webp', size: 496 },
	quiet: { src: '/brand/booking/cho-lich.webp', size: 400 },
} as const;

export type Picture = keyof typeof PICTURES;

/** The two leaves: whose page this is on the left, what to do on the right. */
export default function BookingFrame({
	title,
	marked,
	lead,
	picture,
	showMineLink,
	children,
}: {
	title: string;
	/** The end of the title, underlined by hand. */
	marked: string;
	lead: string;
	picture: Picture;
	showMineLink: boolean;
	children: ReactNode;
}) {
	const { src, size } = PICTURES[picture];
	return (
		<div className={styles.frame}>
			<div className={styles.leaves}>
				<div className={styles.intro}>
					<p className={styles.kicker}>Trò chuyện cùng Duy Khánh</p>
					<h1 className={styles.title}>
						{title} <span className={styles.marked}>{marked}</span>
					</h1>
					<p className={styles.lead}>{lead}</p>
					<Image
						key={src}
						src={src}
						width={size}
						height={size}
						alt=""
						preload
						sizes="(max-width: 840px) 115px, 290px"
						className={styles.picture}
					/>
					<ul className={styles.facts}>
						<li>
							<Icon name="schedule" size={18} />
							Từ 30 phút
						</li>
						<li>
							<Icon name="globe" size={18} />
							Online hoặc trực tiếp
						</li>
					</ul>
				</div>
				<div className={styles.panel}>{children}</div>
			</div>
			<div className={styles.foot}>
				<span>Giờ Việt Nam (UTC+7)</span>
				{showMineLink ? (
					<Link href={routes.myBooking} className={styles.quietLink}>
						Lịch hẹn của tôi
					</Link>
				) : null}
			</div>
		</div>
	);
}
