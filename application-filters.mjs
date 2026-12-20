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

export const careerGoalStatuses = ['Not Started', 'In Progress', 'Completed'];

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

export function getCareerDashboardSummary(applicationRecords, goals) {
	const applicationsByStatus = Object.fromEntries(
		applicationStatuses.map(([status]) => [
			status,
			applicationRecords.filter((record) => record.status === status).length,
		]),
	);
	const completedGoals = goals.filter((goal) => goal.status === 'Completed').length;
	const totalGoals = goals.length;

	return {
		applications: {
			total: applicationRecords.length,
			byStatus: applicationsByStatus,
		},
		goals: {
			total: totalGoals,
			completed: completedGoals,
			incomplete: totalGoals - completedGoals,
			completionPercentage: totalGoals === 0
				? 0
				: Math.round((completedGoals / totalGoals) * 100),
		},
	};
}
