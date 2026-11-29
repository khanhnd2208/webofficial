export default function DiscoverCoursesLoading() {
	return (
		<main className="editorial-surface" aria-busy="true" aria-label="Đang tải khóa học">
			<div className="editorial-surface__container animate-pulse">
				<div className="h-3.5 w-24 rounded bg-ink/10" />
				<div className="mt-4 h-9 max-w-md rounded bg-ink/10" />
				<div className="mt-3 h-5 max-w-xl rounded bg-ink/10" />
				<div className="mt-8 grid grid-cols-1 gap-x-10 gap-y-10 md:grid-cols-2">
					<div className="border-t border-hairline pt-6">
						<div className="aspect-video w-full rounded-lg bg-paper" />
						<div className="mt-4 h-6 w-3/4 rounded bg-ink/10" />
						<div className="mt-2 h-4 w-full rounded bg-ink/10" />
					</div>
					<div className="border-t border-hairline pt-6">
						<div className="aspect-video w-full rounded-lg bg-paper" />
						<div className="mt-4 h-6 w-3/4 rounded bg-ink/10" />
						<div className="mt-2 h-4 w-full rounded bg-ink/10" />
					</div>
				</div>
			</div>
		</main>
	);
}
