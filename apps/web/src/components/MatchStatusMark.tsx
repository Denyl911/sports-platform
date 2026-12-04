import {
	MATCH_STATUS_LABELS,
	type MatchStatus,
	StatusMark,
	type StatusMarkStatus,
} from "@sports/ui";

const STATUS_MARK: Record<MatchStatus, StatusMarkStatus> = {
	scheduled: "pending",
	in_progress: "running",
	paused: "running",
	finished: "done",
	cancelled: "cancelled",
	walkover: "done",
};

/** El estado del partido como marca animada, con la etiqueta del dominio. */
export function MatchStatusMark({
	status,
	size = 16,
}: {
	status: MatchStatus;
	size?: number;
}) {
	return (
		<StatusMark
			status={STATUS_MARK[status]}
			label={MATCH_STATUS_LABELS[status]}
			size={size}
			fontSize={12}
			strokeWidth={2}
		/>
	);
}
