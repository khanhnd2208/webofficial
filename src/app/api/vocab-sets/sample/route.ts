/* ════════════════════════════════════════════════════════════════════════
   GET /api/vocab-sets/sample
   Returns a sample .xlsx file that admins can use as an upload template.
   ════════════════════════════════════════════════════════════════════════ */
import { NextResponse } from 'next/server';

import { withAdmin } from '@/lib/apiUtils';
import { buildSampleWorkbook } from '@/lib/vocab/parseVocabFile';

export const GET = withAdmin(async () => {
	const buffer = await buildSampleWorkbook();

	const blob = new Blob([buffer], {
		type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
	});

	return new NextResponse(blob, {
		status: 200,
		headers: {
			'Content-Disposition': 'attachment; filename="sample-vocab.xlsx"',
			'Cache-Control': 'private, max-age=86400',
		},
	});
});
