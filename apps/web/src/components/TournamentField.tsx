import { useTournaments } from "@sports/api-client/hooks";
import { Field, Select } from "@sports/ui";
import { api } from "../lib/api";

export interface TournamentOption {
	id: string;
	name: string;
}

/** Torneos del admin, para elegir el tenant de un alta de catálogo. */
export function useAdminTournaments(): TournamentOption[] {
	const { data } = useTournaments(api);
	return (
		(
			data as
				| { items: Array<{ id: string; name: string }>; total: number }
				| undefined
		)?.items ?? []
	);
}

export function TournamentField({
	id,
	tournaments,
	value,
	onChange,
	className,
	error,
}: {
	id: string;
	tournaments: TournamentOption[];
	value: string;
	onChange: (value: string) => void;
	className?: string;
	error?: string | null;
}) {
	return (
		<Field label="Torneo" htmlFor={id} className={className} error={error}>
			<Select
				id={id}
				value={value}
				onChange={(event) => onChange(event.target.value)}
				required
			>
				{tournaments.map((tournament) => (
					<option key={tournament.id} value={tournament.id}>
						{tournament.name}
					</option>
				))}
			</Select>
		</Field>
	);
}
