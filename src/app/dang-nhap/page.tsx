import type { Metadata } from 'next';
import { cookies, headers } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import InAppBrowserNotice from './in-app-browser-notice';
import SignInWithGoogleButton from './sign-in-with-google-button';
import SwitchAccountButton from './switch-account-button';
import NotebookStill from '@/components/site/cover/NotebookStill';
import { Handwriting, LeaderRow } from '@/components/site/cover/Spread';
import { afterSignOutPath } from '@/config/navigation';
import { routes } from '@/config/routes';
import { SITE_NAME } from '@/config/site';
import { learningPage, loginPage } from '@/content/publicMarketing';
import { auth } from '@/lib/auth';
import { AUTH_CALLBACK_URL_COOKIE } from '@/lib/auth.config';
import { authErrorMessage } from '@/lib/auth/errors';
import {
	destinationLabel,
	loginRedirectTarget,
	sameSiteReferrerPath,
} from '@/lib/auth/safeRedirect';

export const metadata: Metadata = {
	title: 'Đăng nhập',
	description: `Đăng nhập ${SITE_NAME} bằng Google để mở tài khoản của bạn.`,
	robots: { index: false, follow: false },
};

export default async function LoginPage({
	searchParams,
}: {
	searchParams?: Promise<{ from?: string; error?: string; callbackUrl?: string; chon?: string }>;
}) {
	const [sp, session, headerList, cookieStore] = await Promise.all([
		searchParams,
		auth(),
		headers(),
		cookies(),
	]);
	// A failed Google round trip lands here with only `?error=`; the destination it was heading
	// to is still in the Auth.js callback cookie, so retrying keeps the original page.
	const pendingCallback = sp?.error ? cookieStore.get(AUTH_CALLBACK_URL_COOKIE)?.value : null;
	const referrer = sameSiteReferrerPath(
		headerList.get('referer'),
		headerList.get('x-forwarded-host') ?? headerList.get('host'),
	);
	const from = loginRedirectTarget(sp?.callbackUrl, sp?.from, pendingCallback, referrer);

	// Signed in and sent here with a destination (a gate, a retry after a Google error): go on.
	// Without one (the page opened directly or from history) say who is signed in instead of
	// bouncing them somewhere they did not ask for.
	if (session?.user && (sp?.from || sp?.callbackUrl || sp?.error)) {
		redirect(from);
	}

	const errorMessage = authErrorMessage(sp?.error);
	const backLabel = destinationLabel(from);
	// "Quay lại" must not lead a signed-out visitor straight back here.
	const backHref = session?.user ? from : afterSignOutPath(from);
	const backText = (href: string) =>
		href === routes.home ? 'trang chủ' : (destinationLabel(href) ?? 'trang trước');

	return (
		<NotebookStill
			spread="login"
			left={
				session?.user ? (
					<section data-testid="login-signed-in">
						<p className="notebook-byline">Tài khoản</p>
						<h1 className="notebook-chapter-title">Bạn đã đăng nhập</h1>
						<p className="notebook-body break-words">
							Đang dùng {session.user.email}
							{session.user.role === 'admin' ? ' với quyền admin' : ''}.
						</p>
						<div className="notebook-login-action">
							<Link
								href={from}
								data-testid="login-continue"
								className="notebook-link notebook-message-link"
							>
								<span className="notebook-marked">Tiếp tục tới {backText(from)}</span>
							</Link>
						</div>
						<div className="notebook-login-action">
							<SwitchAccountButton loginHref={`${routes.login}?from=${encodeURIComponent(from)}`} />
						</div>
					</section>
				) : (
					<>
						<p className="notebook-byline">Tài khoản</p>
						<h1 className="notebook-chapter-title">Đăng nhập</h1>
						<p className="notebook-body">
							{loginPage.lead}
							{backLabel ? ` Xong, bạn sẽ trở lại ${backLabel}.` : null}
						</p>
						{errorMessage ? (
							<div role="alert" className="notebook-notice">
								<p>
									<strong>Không đăng nhập được.</strong> {errorMessage}
								</p>
								<p>
									Bạn thử lại bên dưới. Nếu vẫn lỗi, hãy dùng đúng tài khoản Google đã liên kết.
								</p>
							</div>
						) : null}
						<InAppBrowserNotice />
						<div className="notebook-login-action">
							<SignInWithGoogleButton redirectTo={from} chooseAccount={sp?.chon === '1'} />
						</div>
						<p className="notebook-aside">
							{loginPage.privacy} <Link href={routes.policyPrivacy}>Chính sách bảo mật</Link>
						</p>
						<p className="notebook-aside notebook-single-only">{loginPage.classHint}</p>
						<nav className="notebook-foot" aria-label="Quay lại">
							<Link href={backHref} data-testid="login-back">
								← Quay lại {backText(backHref)}
							</Link>
						</nav>
					</>
				)
			}
			right={
				<>
					<h2 className="notebook-heading">{loginPage.open.title}</h2>
					<p className="notebook-body">{loginPage.open.classes}</p>
					<ul className="notebook-rows">
						<li>
							<Link className="notebook-row" href={routes.learnCourses}>
								<LeaderRow
									label={loginPage.open.courses}
									end={<span className="notebook-row-arrow">→</span>}
								/>
							</Link>
						</li>
					</ul>
					<h2 className="notebook-heading">{loginPage.account.title}</h2>
					<p className="notebook-body">
						{loginPage.account.before}
						<span className="notebook-marked">{loginPage.account.marked}</span>
						{loginPage.account.after}
					</p>
					<div className="notebook-note notebook-closing">
						<Handwriting text={learningPage.closingNote} ink="going-on" />
					</div>
				</>
			}
		/>
	);
}
