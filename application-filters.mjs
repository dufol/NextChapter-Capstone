export const applicationStatuses = [
	['saved', 'Saved'],
	['applied', 'Applied'],
	['interviewing', 'Interviewing'],
	['offer', 'Offer'],
	['rejected', 'Rejected'],
	['withdrawn', 'Withdrawn'],
];

export const applicationFilterOptions = [
	['all', 'All Applications'],
	...applicationStatuses,
];

export function getApplicationFilterResult(records, selectedStatus) {
	const matchingRecords = selectedStatus === 'all'
		? records
		: records.filter((record) => record.status === selectedStatus);

	return {
		matchingRecords,
		matchingCount: matchingRecords.length,
		totalCount: records.length,
		summary: {
			total: records.length,
			interviewing: records.filter((record) => record.status === 'interviewing').length,
			offers: records.filter((record) => record.status === 'offer').length,
		},
	};
}
