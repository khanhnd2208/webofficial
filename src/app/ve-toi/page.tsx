import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { ContactFormFromUrl } from '@/components/contact/ContactForm';
import { StructuredData } from '@/components/marketing';
import { COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT } from '@/components/site/cover/coverAtmosphere';
import { routes } from '@/config/routes';
import { SITE_NAME, SITE_ORIGIN, absoluteUrl } from '@/config/site';
import {
	aboutChapterAnchors,
	aboutCollaboration,
	aboutCompanion,
	aboutFormPrompts,
	aboutHero,
	aboutHeroActions,
	aboutProcess,
} from '@/content/about';
import { contactChannels, contactPage, corePositioning } from '@/content/publicMarketing';
import { getInquiryAvailability } from '@/lib/inquiryAvailability';

import AboutPortraitPlate from './AboutPortraitPlate';
import AboutShell from './AboutShell';
import CopyEmailButton from './CopyEmailButton';
import styles from './about.module.css';

export const metadata: Metadata = {
	title: 'Về tôi',
	description:
		'Nguyễn Duy Khánh, giảng viên Quản trị tại Trường Đại học Hà Nội. Cách làm việc, những việc có thể làm cùng nhau, kênh liên hệ trực tiếp và ô gửi lời nhắn.',
	alternates: { canonical: absoluteUrl(routes.contact) },
	openGraph: {
		title: `Về tôi — ${aboutHero.fullName}`,
		description:
			'Giảng viên Quản trị tại Trường Đại học Hà Nội. Đào tạo quản trị, ứng dụng AI vào công việc, thiết kế học tập và cách liên hệ trực tiếp.',
		url: absoluteUrl(routes.contact),
		siteName: SITE_NAME,
		locale: 'vi_VN',
		type: 'profile',
		images: [
			{
				url: absoluteUrl('/opengraph-image'),
				width: 1200,
				height: 630,
				alt: `${aboutHero.fullName} — ${aboutHero.manifesto}`,
			},
		],
	},
	twitter: {
		card: 'summary_large_image',
		images: [absoluteUrl('/opengraph-image')],
	},
};

export default function ContactPage() {
	const availability = getInquiryAvailability();

	return (
		<>
			<script dangerouslySetInnerHTML={{ __html: COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT }} />
			<StructuredData
				data={[
					{
						'@context': 'https://schema.org',
						'@type': 'ContactPage',
						name: `Về tôi — ${aboutHero.fullName}`,
						url: absoluteUrl(routes.contact),
						description: corePositioning.full,
						inLanguage: 'vi-VN',
					},
					{
						'@context': 'https://schema.org',
						'@type': 'Person',
						name: aboutHero.fullName,
						url: SITE_ORIGIN,
						jobTitle: aboutHero.role,
						worksFor: {
							'@type': 'CollegeOrUniversity',
							name: aboutHero.organisation,
						},
						sameAs: contactChannels
							.filter((channel) => channel.href.startsWith('http'))
							.map((channel) => channel.href),
					},
				]}
			/>
			<AboutShell>
				<section className={styles.heroBand} aria-labelledby="about-hero-title">
					<div className={styles.container}>
						<div className={styles.metaRow}>
							<p className={styles.eyebrow}>
								<span className={styles.eyebrowStar} aria-hidden="true">
									✦
								</span>
								<span>{aboutHeroActions.eyebrow}</span>
							</p>
							<Link href={routes.home} className={styles.backLink} data-testid="about-back-home">
								<span aria-hidden="true">←</span>
								<span>{aboutHeroActions.backToHome}</span>
							</Link>
						</div>

						<div className={styles.heroGrid}>
							<header className={styles.heroIdentity}>
								<h1 id="about-hero-title" className={styles.heroTitle}>
									{aboutHero.fullName}
								</h1>
								<p className={styles.heroRole}>
									{aboutHero.role} · {aboutHero.organisation}
								</p>
							</header>

							<div className={styles.heroBody}>
								<ul className={styles.heroPillars} aria-label="Lĩnh vực trọng tâm">
									{aboutHero.pillars.map((pillar, index) => (
										<li key={pillar} className={styles.heroPillarItem}>
											{index > 0 ? (
												<span className={styles.heroPillarDot} aria-hidden="true">
													·
												</span>
											) : null}
											<span>{pillar}</span>
										</li>
									))}
								</ul>

								<svg className={styles.inkSprig} viewBox="0 0 88 12" fill="none" aria-hidden="true">
									<path
										d="M2 7.5 C 22 4.5, 42 4.5, 62 7 C 72 8.2, 80 7.2, 86 5.5"
										stroke="currentColor"
										strokeWidth="1"
										strokeLinecap="round"
									/>
									<path
										d="M42 5.2 C 45 2.2, 49 1.8, 51 3.4 C 48.5 5.4, 44.5 5.6, 42 5.2 Z"
										fill="currentColor"
										opacity="0.55"
									/>
								</svg>

								<p className={styles.manifesto}>{aboutHero.manifesto}</p>

								<div className={styles.introCopy}>
									{contactPage.intro.map((paragraph) => (
										<p key={paragraph}>{paragraph}</p>
									))}
								</div>

								<div className={styles.heroActions}>
									<a
										href="#contact-form"
										className={styles.primaryCta}
										data-testid="about-hero-message-cta"
									>
										<span className={styles.primaryCtaSeal} aria-hidden="true" />
										<span>{aboutHeroActions.primaryCta}</span>
										<span className={styles.primaryCtaArrow} aria-hidden="true">
											→
										</span>
									</a>
									<a href="#kenh-lien-he" className={styles.secondaryCta}>
										{aboutHeroActions.channelsCta}
									</a>
									<Link href={routes.learnCourses} className={styles.quietCta}>
										{aboutHeroActions.learningCta}
										<span aria-hidden="true">→</span>
									</Link>
								</div>
							</div>

							<div className={styles.heroPlate}>
								<AboutPortraitPlate />
							</div>
						</div>

						<nav aria-label="Các phần trong trang" className={styles.chapterStrip}>
							<ol className={styles.chapterStripList}>
								{aboutChapterAnchors.map((anchor) => (
									<li key={anchor.id}>
										<a href={`#${anchor.id}`} className={styles.chapterStripLink}>
											<span className={styles.chapterStripIndex} aria-hidden="true">
												{anchor.index}
											</span>
											<span>{anchor.label}</span>
										</a>
									</li>
								))}
							</ol>
						</nav>
					</div>
				</section>

				<section id={aboutCollaboration.id} aria-labelledby="dich-vu-title" className={styles.band}>
					<div className={styles.container}>
						<div className={styles.sectionHeader}>
							<div className={styles.sectionHeadingGroup}>
								<p className={styles.sectionEyebrow}>
									<span className={styles.sectionNumber} aria-hidden="true">
										01
									</span>
									<span>Hợp tác</span>
								</p>
								<h2 id="dich-vu-title" className={styles.sectionTitle}>
									{contactPage.collaborationTitle}
								</h2>
							</div>
							<p className={styles.sectionLead}>{contactPage.collaborationLead}</p>
						</div>

						<dl className={styles.collabGrid}>
							{aboutCollaboration.items.map((item) => (
								<div key={item.id} className={styles.collabItem}>
									<div className={styles.collabIndexRow} aria-hidden="true">
										<span className={styles.collabIndex}>{item.index}</span>
										<span className={styles.collabRule} />
									</div>
									<dt className={styles.collabTitle}>{item.title}</dt>
									<dd className={styles.collabBody}>
										<p className={styles.collabDescription}>{item.description}</p>
										<p className={styles.collabAudience}>{item.audience}</p>
										<Link
											href={`${routes.contact}?type=${item.inquiryType}#contact-form`}
											className={styles.collabCta}
											data-testid={`collab-cta-${item.id}`}
										>
											{item.ctaLabel}
											<span aria-hidden="true">→</span>
										</Link>
									</dd>
								</div>
							))}
						</dl>

						<div className={styles.processBlock}>
							<div className={styles.processHeader}>
								<p className={styles.processEyebrow}>{aboutProcess.eyebrow}</p>
								<p className={styles.processPrinciple}>{aboutProcess.principle}</p>
							</div>
							<ol className={styles.processSteps}>
								{aboutProcess.steps.map((step) => (
									<li key={step.index} className={styles.processStep}>
										<span className={styles.processStepIndex} aria-hidden="true">
											{step.index}
										</span>
										<div>
											<p className={styles.processStepTitle}>{step.title}</p>
											<p className={styles.processStepBody}>{step.body}</p>
										</div>
									</li>
								))}
							</ol>
						</div>
					</div>
				</section>

				<section id="kenh-lien-he" aria-labelledby="kenh-lien-he-title" className={styles.band}>
					<div className={styles.container}>
						<div className={styles.sectionHeader}>
							<div className={styles.sectionHeadingGroup}>
								<p className={styles.sectionEyebrow}>
									<span className={styles.sectionNumber} aria-hidden="true">
										02
									</span>
									<span>Kết nối</span>
								</p>
								<h2 id="kenh-lien-he-title" className={styles.sectionTitle}>
									{contactPage.channelsTitle}
								</h2>
							</div>
							<p className={styles.sectionLead}>{contactPage.channelsLead}</p>
						</div>

						<ul className={styles.channelsList} aria-label="Kênh liên hệ">
							{contactChannels.map((channel) => {
								const external = channel.href.startsWith('http');
								return (
									<li key={channel.id} className={styles.channelCell}>
										<a
											href={channel.href}
											data-testid={`contact-${channel.id}`}
											className={styles.channelLink}
											{...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
										>
											<span className={styles.channelTop}>
												<span className={styles.channelLabel}>{channel.label}</span>
												<span
													aria-hidden="true"
													className={styles.channelArrow}
													data-external={external ? '' : undefined}
												>
													{external ? '↗' : '→'}
												</span>
											</span>
											<span className={styles.channelValue}>{channel.value}</span>
											<span className={styles.channelDesc}>{channel.description}</span>
											{'note' in channel ? (
												<span className={styles.channelNote}>{channel.note}</span>
											) : null}
										</a>
										{channel.id === 'email' ? (
											<div className={styles.channelFoot}>
												<CopyEmailButton email={channel.value} />
											</div>
										) : null}
									</li>
								);
							})}
						</ul>
					</div>
				</section>

				<section id="contact-form" aria-labelledby="contact-form-title" className={styles.band}>
					<div className={styles.container}>
						<div className={styles.formSpread}>
							<div className={styles.formAside}>
								<p className={styles.sectionEyebrow}>
									<span className={styles.sectionNumber} aria-hidden="true">
										03
									</span>
									<span>Thư ngỏ</span>
								</p>
								<h2 id="contact-form-title" className={styles.sectionTitle}>
									{contactPage.formTitle}
								</h2>
								<p className={styles.formLead}>{contactPage.formLead}</p>

								<div className={styles.promptCard}>
									<p className={styles.promptEyebrow}>{aboutFormPrompts.eyebrow}</p>
									<ul className={styles.promptList}>
										{aboutFormPrompts.items.map((prompt) => (
											<li key={prompt} className={styles.promptItem}>
												<span className={styles.promptBullet} aria-hidden="true">
													✦
												</span>
												<span>{prompt}</span>
											</li>
										))}
									</ul>
									<p className={styles.formReassurance}>{aboutFormPrompts.reassurance}</p>
								</div>
							</div>

							<div className={styles.letterSheet}>
								<Suspense
									fallback={
										<div
											className="h-80 animate-pulse bg-canvas"
											aria-label="Đang chuẩn bị biểu mẫu"
										/>
									}
								>
									<ContactFormFromUrl
										formEnabled={availability.enabled}
										disabledReason={availability.disabledReason}
									/>
								</Suspense>
							</div>
						</div>
					</div>
				</section>

				<section aria-labelledby="about-companion-title" className={styles.companionBand}>
					<div className={styles.container}>
						<div className={styles.companionCard}>
							<div className={styles.companionText}>
								<p className={styles.companionEyebrow}>{aboutCompanion.eyebrow}</p>
								<h2 id="about-companion-title" className={styles.companionTitle}>
									{aboutCompanion.title}
								</h2>
								<p className={styles.companionDesc}>{aboutCompanion.description}</p>
							</div>
							<div className={styles.companionActions}>
								<Link
									href={routes.learnCourses}
									className={styles.companionPrimary}
									data-testid="about-companion-courses"
								>
									{aboutCompanion.coursesCta}
									<span aria-hidden="true">→</span>
								</Link>
								<Link
									href={routes.classes}
									className={styles.companionSecondary}
									data-testid="about-companion-classes"
								>
									{aboutCompanion.classesCta}
								</Link>
							</div>
						</div>
					</div>
				</section>
			</AboutShell>
		</>
	);
}
