/**
 * Copy y estructura del sitio SaaS: planes y preguntas frecuentes viven acá
 * para que la landing y una futura página de precios digan lo mismo.
 *
 * La facturación todavía no existe como dominio: los planes son estructura
 * de producto con precios placeholder, no un compromiso comercial. Cuando se
 * modele la suscripción, esta lista se alimenta del contrato real.
 */

export interface PricingPlan {
	id: string;
	name: string;
	price: string;
	period?: string;
	description: string;
	features: string[];
	cta: string;
	highlighted?: boolean;
	badge?: string;
}

export const PRICING_PLANS: PricingPlan[] = [
	{
		id: "community",
		name: "Comunidad",
		price: "Gratis",
		description: "Para arrancar un torneo y probar la plataforma.",
		features: [
			"Un torneo activo",
			"Equipos e inscripciones sin límite",
			"Fixture, llaves y tabla general",
			"Marcador en vivo",
		],
		cta: "Empezar gratis",
	},
	{
		id: "club",
		name: "Club",
		price: "Consultar",
		description: "Para clubes y organizadores que juegan todo el año.",
		features: [
			"Torneos y ediciones ilimitados",
			"Roles por torneo: organizador, árbitro, estadístico",
			"Invitaciones con QR y revisión de planteles",
			"Soporte prioritario",
		],
		cta: "Crear cuenta",
		highlighted: true,
		badge: "Recomendado",
	},
	{
		id: "league",
		name: "Liga",
		price: "A medida",
		description: "Para ligas, federaciones y competencias multi-sede.",
		features: [
			"Todo lo de Club",
			"Varios organizadores por competencia",
			"Sedes y canchas múltiples",
			"Acompañamiento en la puesta en marcha",
		],
		cta: "Crear cuenta",
	},
];

export interface FaqItem {
	question: string;
	answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
	{
		question: "¿Necesito instalar algo?",
		answer:
			"No. El panel del organizador y el sitio público corren en el navegador, en escritorio y en móvil.",
	},
	{
		question: "¿Sirve para varios deportes?",
		answer:
			"Sí. El deporte define sus periodos, si admite empates y cómo puntúa la tabla: fútbol, básquet, vóley, béisbol, tenis, sóftbol y más.",
	},
	{
		question: "¿Cómo invito a los equipos?",
		answer:
			"Cada etapa genera un link de invitación (con QR) para que el capitán cargue su equipo y su plantel. Vos revisás y validás la inscripción.",
	},
	{
		question: "¿Qué formatos de competencia soporta?",
		answer:
			"Liguilla, eliminación directa, doble eliminación, suizo y cruces manuales. También podés combinar etapas: grupos y después playoffs.",
	},
	{
		question: "¿Puedo seguir un torneo sin cuenta?",
		answer:
			"Sí. El fixture, las tablas, las llaves y el marcador en vivo son públicos; la cuenta es para organizar o capturar.",
	},
	{
		question: "¿Quién puede cargar el marcador?",
		answer:
			"El organizador del torneo asigna árbitros y estadísticos. Cada rol tiene su alcance: el árbitro mueve el marcador y el estadístico registra eventos y periodos.",
	},
];
