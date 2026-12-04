/**
 * Seed de super administrador.
 *
 * A diferencia de `seed-admin.ts` (credenciales de desarrollo por defecto),
 * este script exige las variables de entorno y no lleva credenciales en el
 * repo:
 *
 *   SUPER_ADMIN_EMAIL      (obligatoria)
 *   SUPER_ADMIN_PASSWORD   (obligatoria, mínimo 8)
 *   SUPER_ADMIN_FULL_NAME  (opcional, default "Super Admin")
 *
 * Es idempotente: si el email ya existe, lo actualiza a rol `super_admin`,
 * activo y con la contraseña indicada; si no, lo crea. La base la elige
 * `DATABASE_URL`, como cualquier otro comando.
 *
 * Uso:
 *   bun run db:seed:super-admin
 */
import { db } from "@sports/db";
import { users } from "@sports/db/tables";

const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.SUPER_ADMIN_PASSWORD;
const fullName = process.env.SUPER_ADMIN_FULL_NAME?.trim() || "Super Admin";

if (!email || !password) {
	console.error(
		"Faltan SUPER_ADMIN_EMAIL y SUPER_ADMIN_PASSWORD. No hay credenciales por defecto.",
	);
	process.exit(1);
}

if (password.length < 8) {
	console.error("SUPER_ADMIN_PASSWORD debe tener al menos 8 caracteres.");
	process.exit(1);
}

const passwordHash = await Bun.password.hash(password);

const [user] = await db
	.insert(users)
	.values({
		email,
		passwordHash,
		fullName,
		role: "super_admin",
		isActive: true,
	})
	.onConflictDoUpdate({
		target: users.email,
		set: { passwordHash, fullName, role: "super_admin", isActive: true },
	})
	.returning({ id: users.id, email: users.email, role: users.role });

console.log(
	`✓ Super admin asegurado: ${user.email} (id: ${user.id}, rol: ${user.role})`,
);
process.exit(0);
