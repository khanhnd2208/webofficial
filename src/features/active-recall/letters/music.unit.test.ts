import { describe, expect, it } from 'vitest';

import { youtubeEmbedUrl, youtubeVideoId } from './music';

describe('youtubeVideoId', () => {
	it.each([
		['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
		['https://youtube.com/watch?v=dQw4w9WgXcQ&t=30s&list=PL1', 'dQw4w9WgXcQ'],
		['youtu.be/dQw4w9WgXcQ?si=abc', 'dQw4w9WgXcQ'],
		['https://m.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
		['https://music.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
		['https://www.youtube.com/embed/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
		['https://www.youtube.com/shorts/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
	])('reads %s', (link, id) => {
		expect(youtubeVideoId(link)).toBe(id);
	});

	it.each([
		'',
		'   ',
		'not a link',
		'https://vimeo.com/123',
		'https://evil.com/watch?v=dQw4w9WgXcQ',
		'https://youtube.com/watch?v=short',
	])('rejects %s', (link) => {
		expect(youtubeVideoId(link)).toBeNull();
	});

	it('builds a looping autoplay embed on the privacy-enhanced host', () => {
		const url = new URL(youtubeEmbedUrl('dQw4w9WgXcQ'));
		expect(url.host).toBe('www.youtube-nocookie.com');
		expect(url.searchParams.get('autoplay')).toBe('1');
		expect(url.searchParams.get('playlist')).toBe('dQw4w9WgXcQ');
	});
});
