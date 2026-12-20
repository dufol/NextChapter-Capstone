const assert = require('node:assert/strict');
const { test } = require('node:test');

async function loadApplicationFilters() {
	return import('../../application-filters.mjs');
}

test('offers All Applications and all six supported statuses', async () => {
	const { applicationFilterOptions } = await loadApplicationFilters();

	assert.deepEqual(applicationFilterOptions, [
		['all', 'All Applications'],
		['saved', 'Saved'],
		['applied', 'Applied'],
		['interviewing', 'Interviewing'],
		['offer', 'Offer'],
		['rejected', 'Rejected'],
		['withdrawn', 'Withdrawn'],
	]);
});

test('All Applications returns every record and summary counts', async () => {
	const { getApplicationFilterResult } = await loadApplicationFilters();
	const records = [
		{ id: '1', status: 'saved' },
		{ id: '2', status: 'applied' },
		{ id: '3', status: 'interviewing' },
		{ id: '4', status: 'interviewing' },
		{ id: '5', status: 'offer' },
		{ id: '6', status: 'rejected' },
		{ id: '7', status: 'withdrawn' },
	];

	assert.deepEqual(getApplicationFilterResult(records, 'all'), {
		matchingRecords: records,
		matchingCount: 7,
		totalCount: 7,
		summary: { total: 7, interviewing: 2, offers: 1 },
	});
});

test('filters each supported status without changing full-list summary counts', async () => {
	const { applicationStatuses, getApplicationFilterResult } = await loadApplicationFilters();
	const records = [
		{ id: '1', status: 'saved' },
		{ id: '2', status: 'applied' },
		{ id: '3', status: 'interviewing' },
		{ id: '4', status: 'interviewing' },
		{ id: '5', status: 'offer' },
		{ id: '6', status: 'rejected' },
		{ id: '7', status: 'withdrawn' },
	];
	const fullSummary = { total: 7, interviewing: 2, offers: 1 };

	for (const [status] of applicationStatuses) {
		const result = getApplicationFilterResult(records, status);
		assert.ok(result.matchingRecords.length > 0, `${status} should have a matching record`);
		assert.ok(result.matchingRecords.every((record) => record.status === status));
		assert.equal(result.matchingCount, result.matchingRecords.length);
		assert.equal(result.totalCount, records.length);
		assert.deepEqual(result.summary, fullSummary);
	}
});

test('returns an empty match set while retaining the total and summary', async () => {
	const { getApplicationFilterResult } = await loadApplicationFilters();
	const records = [
		{ id: '1', status: 'saved' },
		{ id: '2', status: 'interviewing' },
		{ id: '3', status: 'offer' },
	];

	assert.deepEqual(getApplicationFilterResult(records, 'rejected'), {
		matchingRecords: [],
		matchingCount: 0,
		totalCount: 3,
		summary: { total: 3, interviewing: 1, offers: 1 },
	});

	assert.deepEqual(getApplicationFilterResult([], 'rejected'), {
		matchingRecords: [],
		matchingCount: 0,
		totalCount: 0,
		summary: { total: 0, interviewing: 0, offers: 0 },
	});
});

test('summarizes all application stages independently of the selected filter', async () => {
	const { getApplicationFilterResult, getCareerDashboardSummary } = await loadApplicationFilters();
	const records = [
		{ id: '1', status: 'saved' },
		{ id: '2', status: 'applied' },
		{ id: '3', status: 'interviewing' },
		{ id: '4', status: 'offer' },
		{ id: '5', status: 'rejected' },
		{ id: '6', status: 'withdrawn' },
	];
	const filtered = getApplicationFilterResult(records, 'offer');

	assert.equal(filtered.matchingCount, 1);
	assert.deepEqual(getCareerDashboardSummary(records, []), {
		applications: {
			total: 6,
			byStatus: {
				saved: 1,
				applied: 1,
				interviewing: 1,
				offer: 1,
				rejected: 1,
				withdrawn: 1,
			},
		},
		goals: {
			total: 0,
			completed: 0,
			incomplete: 0,
			completionPercentage: 0,
		},
	});
});

test('summarizes goal completion and updates when the records change', async () => {
	const { getCareerDashboardSummary } = await loadApplicationFilters();
	const goals = [
		{ status: 'Completed' },
		{ status: 'In Progress' },
		{ status: 'Not Started' },
	];

	assert.deepEqual(getCareerDashboardSummary([], goals).goals, {
		total: 3,
		completed: 1,
		incomplete: 2,
		completionPercentage: 33,
	});
	assert.deepEqual(getCareerDashboardSummary([], goals.slice(0, 1)).goals, {
		total: 1,
		completed: 1,
		incomplete: 0,
		completionPercentage: 100,
	});
});

test('dashboard application counts update after status changes and deletion', async () => {
	const { getCareerDashboardSummary } = await loadApplicationFilters();
	const records = [
		{ id: '1', status: 'saved' },
		{ id: '2', status: 'interviewing' },
	];
	const changed = [
		{ ...records[0], status: 'applied' },
	];

	assert.equal(getCareerDashboardSummary(records, []).applications.byStatus.saved, 1);
	assert.deepEqual(getCareerDashboardSummary(changed, []).applications, {
		total: 1,
		byStatus: {
			saved: 0,
			applied: 1,
			interviewing: 0,
			offer: 0,
			rejected: 0,
			withdrawn: 0,
		},
	});
});
