const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
	'youtube.com',
	'www.youtube.com',
	'm.youtube.com',
	'music.youtube.com',
	'youtube-nocookie.com',
	'www.youtube-nocookie.com',
]);

/**
 * The video id of a YouTube link (watch, youtu.be, embed, shorts, live,
 * YouTube Music), or null when the link is not one.
 */
export function youtubeVideoId(link: string | null | undefined): string | null {
	const raw = link?.trim();
	if (!raw) return null;
	let url: URL;
	try {
		url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
	} catch {
		return null;
	}
	const host = url.hostname.toLowerCase();
	let id: string | null = null;
	if (host === 'youtu.be') {
		id = url.pathname.split('/')[1] ?? null;
	} else if (YOUTUBE_HOSTS.has(host)) {
		if (url.pathname === '/watch') id = url.searchParams.get('v');
		else {
			const [, kind, value] = url.pathname.split('/');
			if (kind === 'embed' || kind === 'shorts' || kind === 'live' || kind === 'v') id = value;
		}
	}
	return id && VIDEO_ID.test(id) ? id : null;
}

/** Embed address that starts playing at once and loops the one song. */
export function youtubeEmbedUrl(videoId: string) {
	const params = new URLSearchParams({
		autoplay: '1',
		playsinline: '1',
		loop: '1',
		playlist: videoId,
		rel: '0',
		enablejsapi: '1',
	});
	return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
}
