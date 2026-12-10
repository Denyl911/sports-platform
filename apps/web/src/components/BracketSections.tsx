import { Bracket, type BracketMatch, cn } from "@sports/ui";
import { type BracketItem, groupBracketSections } from "../lib/bracket";

/**
 * La llave completa, seccionada: cuadro de ganadores, de perdedores y gran
 * final (o una sola sección en eliminación directa). La usan la etapa pública
 * y el fixture del admin para leer lo mismo.
 */
export function BracketSections({
	items,
	onMatchClick,
	className,
}: {
	items: BracketItem[];
	onMatchClick?: (match: BracketMatch) => void;
	className?: string;
}) {
	const sections = groupBracketSections(items);
	if (sections.length === 0) return null;

	return (
		<div className={cn("space-y-5", className)}>
			{sections.map((section) => (
				<div key={section.id}>
					{section.label && (
						<h4 className="mb-2 text-sm font-bold text-foreground">
							{section.label}
						</h4>
					)}
					<Bracket matches={section.matches} onMatchClick={onMatchClick} />
				</div>
			))}
		</div>
	);
}
