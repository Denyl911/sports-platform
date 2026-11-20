import {
	DECORATIVE,
	MapControls,
	MapMarker,
	MapPin,
	Map as MapView,
	MarkerContent,
	MarkerPopup,
	useMap,
} from "@sports/ui";
import * as React from "react";

// El mapa es mapcn sobre MapLibre (ADR 012): la librería carga dinámicamente
// en cliente y `Map` solo renderiza sus hijos cuando el mapa existe, así que
// este módulo es seguro en SSR. MapLibre ordena [lng, lat]; el dominio guarda
// lat/lng por separado.

const DEFAULT_CENTER: [number, number] = [-58.3816, -34.6037]; // Buenos Aires

/** El clic en el mapa elige la ubicación. Vive en un hijo porque `useMap`
 * necesita el contexto que `Map` provee. */
function MapClickHandler({
	onLocationSelect,
}: {
	onLocationSelect: (lat: number, lng: number) => void;
}) {
	const { map } = useMap();
	const select = React.useRef(onLocationSelect);
	select.current = onLocationSelect;
	React.useEffect(() => {
		if (!map) return;
		const handleClick = (e: { lngLat: { lat: number; lng: number } }) =>
			select.current(e.lngLat.lat, e.lngLat.lng);
		map.on("click", handleClick);
		return () => {
			map.off("click", handleClick);
		};
	}, [map]);
	return null;
}

/** `Map` toma center/zoom solo al montar; cuando las coordenadas llegan
 * después (la ficha de edición las carga async), este hijo recentra. */
function Recenter({
	latitude,
	longitude,
}: {
	latitude?: number | null;
	longitude?: number | null;
}) {
	const { map } = useMap();
	React.useEffect(() => {
		if (!map || latitude == null || longitude == null) return;
		map.easeTo({ center: [longitude, latitude], zoom: 15, duration: 600 });
	}, [map, latitude, longitude]);
	return null;
}

export function VenueMap({
	latitude,
	longitude,
	name,
	onLocationSelect,
	height = "300px",
}: {
	latitude?: number | null;
	longitude?: number | null;
	name?: string;
	onLocationSelect?: (lat: number, lng: number) => void;
	height?: string;
}) {
	const located = latitude != null && longitude != null;
	const center: [number, number] = located
		? [longitude, latitude]
		: DEFAULT_CENTER;

	return (
		<div
			style={{ height }}
			className="w-full overflow-hidden rounded-xl border border-(--line)"
		>
			<MapView
				center={center}
				zoom={located ? 15 : 10}
				className="h-full w-full"
			>
				<MapControls />
				{onLocationSelect && (
					<MapClickHandler onLocationSelect={onLocationSelect} />
				)}
				<Recenter latitude={latitude} longitude={longitude} />
				{located && (
					<MapMarker
						longitude={longitude}
						latitude={latitude}
						draggable={onLocationSelect != null}
						onDrag={(lngLat) => onLocationSelect?.(lngLat.lat, lngLat.lng)}
					>
						<MarkerContent>
							<MapPin
								{...DECORATIVE}
								className="size-6 fill-(--lagoon) stroke-(--foam) drop-shadow-md"
							/>
						</MarkerContent>
						<MarkerPopup>
							<p className="text-sm font-bold text-(--sea-ink)">
								{name || "Ubicación"}
							</p>
							<p className="text-xs text-(--sea-ink-soft)">
								{latitude.toFixed(6)}, {longitude.toFixed(6)}
							</p>
						</MarkerPopup>
					</MapMarker>
				)}
			</MapView>
		</div>
	);
}
