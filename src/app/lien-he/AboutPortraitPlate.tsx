'use client';

import Image from 'next/image';

import { aboutHeroActions } from '@/content/about';
import { introPage } from '@/content/publicMarketing';

import { useAboutAtmosphere } from './AboutShell';
import styles from './about.module.css';

/**
 * Framed literary bookplate displaying the pixel-aligned Dawn & Night journey illustration.
 * Syncs with the shared book atmosphere and offers a subtle celestial toggle in the plate margin.
 */
export default function AboutPortraitPlate() {
	const { atmosphere, toggleAtmosphere } = useAboutAtmosphere();
	const nextLabel =
		atmosphere === 'night' ? 'Chuyển sang ánh sáng ban ngày' : 'Chuyển sang khung cảnh đêm sao';

	return (
		<figure className={styles.portraitPlate}>
			<div className={styles.portraitMat}>
				<div className={styles.portraitFrame}>
					<Image
						src={introPage.mobileImage.src}
						alt={introPage.mobileImage.alt}
						fill
						sizes="(min-width: 1024px) 340px, (min-width: 768px) 240px, 112px"
						preload
						className={`${styles.portraitImage} ${styles.portraitDawn}`}
					/>
					<Image
						src={introPage.mobileNightImage.src}
						alt=""
						aria-hidden="true"
						fill
						sizes="(min-width: 1024px) 340px, (min-width: 768px) 240px, 112px"
						loading="eager"
						className={`${styles.portraitImage} ${styles.portraitNight}`}
					/>
				</div>
			</div>
			<figcaption className={styles.portraitCaptionBar}>
				<span className={styles.portraitCaptionText}>
					{aboutHeroActions.portraitCaption}
					<span className={styles.portraitLocation}> · {aboutHeroActions.portraitLocation}</span>
				</span>
				<button
					type="button"
					className={styles.portraitLightButton}
					onClick={toggleAtmosphere}
					aria-label={nextLabel}
					aria-pressed={atmosphere === 'night'}
					title={atmosphere === 'night' ? 'Đón nắng sớm' : 'Đón đêm sao'}
					data-testid="about-portrait-atmosphere"
				>
					<span aria-hidden="true">{atmosphere === 'night' ? '☼' : '☾'}</span>
				</button>
			</figcaption>
		</figure>
	);
}
