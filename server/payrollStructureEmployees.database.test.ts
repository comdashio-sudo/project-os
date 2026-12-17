import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";

// Q-100 (Q-38 batch 2, rebuilt on main): whoever sets salary structures (project.payroll.structure) chooses the employee from a narrow list —
// number and name of the active employees only — without the full employee register (project.hr.manage). On a real database, through the real
// router, as the restricted application role; synthetic data only. New procedure: on the old code employees.payroll.salaryStructure.employees
// does not exist, so every test below fails there.
const A = "a1000000-0000-4000-8000-0000000000a1";
const B = "a1000000-0000-4000-8000-0000000000b1";
const uid = (n: number) => `a1000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [E1, E2, E_LEFT, E_B] = [101, 102, 103, 104].map(uid);
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
let connection: fixtureDb.Connection;
const NAMES = ["structure", "register", "plain", "ownerB"] as const;
type Name = (typeof NAMES)[number];
const users = {} as Record<Name, number>;
const callerFor = (name: Name) => appRouter.createCaller({ user: { id: users[name], openId: `q100-${name}`, name: `Q100 ${name}`, email: `q100-${name}@q100.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: {} as TrpcContext["res"] } as TrpcContext);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const structure = (employeeId: string, tenantId = A) => ({ tenantId, employeeId, baseSalary: 7000, housingAllowance: 1500, transportAllowance: 500, hardshipAllowance: 0, gosiRate: 0.09, otherDeductions: 0, eosAccrualMode: "computed" as const, eosMonthlyAccrual: 0, currency: "SAR" });

async function clear() {
  for (const tenant of [A, B]) {
    for (const table of ["audit_logs", "salary_structures", "employees"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [tenant]);
    await connection.query("DELETE FROM membership_roles WHERE membershipId IN (SELECT id FROM memberships WHERE tenantId = ?)", [tenant]);
    await connection.query("DELETE FROM role_permissions WHERE roleId IN (SELECT id FROM roles WHERE tenantId = ?)", [tenant]);
    for (const table of ["roles", "memberships", "tenant_entitlements", "subscriptions"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [tenant]);
    await connection.query("DELETE FROM companies WHERE id = ?", [tenant]);
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'q100-%'");
}

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("Q-100: the employee list for salary structures, by project.payroll.structure", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query(`INSERT INTO users (openId, name, email, role) VALUES ${NAMES.map(() => "(?, ?, ?, 'user')").join(",")}`, NAMES.flatMap(name => [`q100-${name}`, `Q100 ${name}`, `q100-${name}@q100.example.test`]));
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'q100-%'");
    for (const name of NAMES) users[name] = rows.find(row => row.openId === `q100-${name}`)!.id;
    const codes = ["project.read", "project.hr.manage", "project.payroll.structure"];
    for (const permission of codes) await connection.query("INSERT IGNORE INTO permissions (id, code, name, productCode) VALUES (UUID(), ?, ?, 'PROJECT')", [permission, permission]);
    const grant = (role: string, list: string[]) => connection.query(`INSERT INTO role_permissions (roleId, permissionId) SELECT ?, id FROM permissions WHERE code IN (${list.map(() => "?").join(",")})`, [role, ...list]);
    for (const [tenant, tag] of [[A, "a"], [B, "b"]] as const) {
      await connection.query("INSERT INTO companies (id, legalName, slug) VALUES (?, ?, ?)", [tenant, `Q100 Synthetic ${tag.toUpperCase()}`, `q100-payroll-${tag}`]);
      await connection.query("INSERT INTO subscriptions (id, tenantId, packageCode, status, startsAt) VALUES (?, ?, 'ALL-IN-ONE', 'active', NOW())", [`q100-sub-${tag}`, tenant]);
      await connection.query("INSERT INTO tenant_entitlements (id, tenantId, subscriptionId, productCode, active, startsAt) VALUES (?, ?, ?, 'PROJECT', true, NOW())", [`q100-ent-${tag}`, tenant, `q100-sub-${tag}`]);
    }
    // company A: a payroll officer with structures only, an HR officer with the register only, a member with read only
    await connection.query("INSERT INTO roles (id, tenantId, code, name, productCode) VALUES ('q100-r-structure', ?, 'Q100_STRUCTURE', 'Structure only', 'PROJECT'), ('q100-r-register', ?, 'Q100_REGISTER', 'Register only', 'PROJECT'), ('q100-r-plain', ?, 'Q100_PLAIN', 'Read only', 'PROJECT')", [A, A, A]);
    await grant("q100-r-structure", ["project.read", "project.payroll.structure"]);
    await grant("q100-r-register", ["project.read", "project.hr.manage"]);
    await grant("q100-r-plain", ["project.read"]);
    // company B: its own owner holds everything there — and nothing in A
    await connection.query("INSERT INTO roles (id, tenantId, code, name, productCode) VALUES ('q100-r-b', ?, 'Q100_B_ALL', 'B all', 'PROJECT')", [B]);
    await grant("q100-r-b", codes);
    await connection.query("INSERT INTO memberships (id, tenantId, userId, status) VALUES ('q100-m-structure', ?, ?, 'active'), ('q100-m-register', ?, ?, 'active'), ('q100-m-plain', ?, ?, 'active'), ('q100-m-b', ?, ?, 'active')", [A, users.structure, A, users.register, A, users.plain, B, users.ownerB]);
    await connection.query("INSERT INTO membership_roles (id, membershipId, roleId, scopeType) VALUES ('q100-mr-structure', 'q100-m-structure', 'q100-r-structure', 'company'), ('q100-mr-register', 'q100-m-register', 'q100-r-register', 'company'), ('q100-mr-plain', 'q100-m-plain', 'q100-r-plain', 'company'), ('q100-mr-b', 'q100-m-b', 'q100-r-b', 'company')");
    await connection.query("INSERT INTO employees (id, tenantId, employeeNumber, fullName, jobTitle, department, hireDate, employmentStatus, nationality, createdByUserId) VALUES (?, ?, 'Q100-02', 'Synthetic Two', 'Mason', 'Site', '2025-01-01', 'active', 'Synthetic', ?), (?, ?, 'Q100-01', 'Synthetic One', 'Foreman', 'Site', '2024-01-01', 'active', 'Synthetic', ?), (?, ?, 'Q100-09', 'Synthetic Left', 'Driver', 'Site', '2023-01-01', 'terminated', 'Synthetic', ?), (?, ?, 'Q100-B1', 'Synthetic Other Co', 'Mason', 'Site', '2024-01-01', 'active', 'Synthetic', ?)", [E2, A, users.register, E1, A, users.register, E_LEFT, A, users.register, E_B, B, users.ownerB]);
  }, 60_000);
  afterAll(async () => { await clear(); await connection.end(); });

  it("POSITIVE: project.payroll.structure alone lists the active employees — number and name only, in number order — and not the full register", async () => {
    const list = await callerFor("structure").employees.payroll.salaryStructure.employees({ tenantId: A });
    expect(list).toEqual([{ id: E1, employeeNumber: "Q100-01", fullName: "Synthetic One" }, { id: E2, employeeNumber: "Q100-02", fullName: "Synthetic Two" }]);
    for (const row of list) expect(Object.keys(row).sort()).toEqual(["employeeNumber", "fullName", "id"]);
    expect(await code(callerFor("structure").employees.list({ tenantId: A }))).toBe("PROJECT_OS_PERMISSION_DENIED");
  });

  it("POSITIVE + atomic audit: the chosen employee's structure saves, with its audit row in the same transaction", async () => {
    const [before] = await connection.query<{ count: number }[]>("SELECT COUNT(*) AS count FROM audit_logs WHERE tenantId = ? AND action = 'payroll.salary_structure_created'", [A]);
    await callerFor("structure").employees.payroll.salaryStructure.save(structure(E1));
    const [[saved]] = await connection.query<{ count: number }[]>("SELECT COUNT(*) AS count FROM salary_structures WHERE tenantId = ? AND employeeId = ?", [A, E1]);
    const [audit] = await connection.query<{ actorUserId: number; entityType: string }[]>("SELECT actorUserId, entityType FROM audit_logs WHERE tenantId = ? AND action = 'payroll.salary_structure_created'", [A]);
    expect(Number(saved.count)).toBe(1);
    expect(audit.length).toBe(Number(before[0].count) + 1);
    expect(audit.at(-1)).toMatchObject({ actorUserId: users.structure, entityType: "salary_structure" });
  });

  it("NEGATIVE: the register alone (project.hr.manage) or read alone is refused the structure list with a translated code — and a refused save writes nothing", async () => {
    expect(await code(callerFor("register").employees.payroll.salaryStructure.employees({ tenantId: A }))).toBe("PROJECT_OS_PERMISSION_DENIED");
    expect(await code(callerFor("plain").employees.payroll.salaryStructure.employees({ tenantId: A }))).toBe("PROJECT_OS_PERMISSION_DENIED");
    const [[auditBefore]] = await connection.query<{ count: number }[]>("SELECT COUNT(*) AS count FROM audit_logs WHERE tenantId = ?", [A]);
    expect(await code(callerFor("register").employees.payroll.salaryStructure.save(structure(E2)))).toBe("PROJECT_OS_PERMISSION_DENIED");
    const [[structures]] = await connection.query<{ count: number }[]>("SELECT COUNT(*) AS count FROM salary_structures WHERE tenantId = ? AND employeeId = ?", [A, E2]);
    const [[auditAfter]] = await connection.query<{ count: number }[]>("SELECT COUNT(*) AS count FROM audit_logs WHERE tenantId = ?", [A]);
    expect(Number(structures.count)).toBe(0);
    expect(Number(auditAfter.count)).toBe(Number(auditBefore.count));
  });

  it("ISOLATION: another company's owner is refused A's list; each company sees only its own employees; A's officer cannot save on B's employee", async () => {
    expect(await code(callerFor("ownerB").employees.payroll.salaryStructure.employees({ tenantId: A }))).toBe("PROJECT_OS_TENANT_ACCESS_DENIED");
    expect(await code(callerFor("structure").employees.payroll.salaryStructure.employees({ tenantId: B }))).toBe("PROJECT_OS_TENANT_ACCESS_DENIED");
    const listB = await callerFor("ownerB").employees.payroll.salaryStructure.employees({ tenantId: B });
    expect(listB.map(row => row.id)).toEqual([E_B]);
    expect(await code(callerFor("structure").employees.payroll.salaryStructure.save(structure(E_B)))).toBe("PROJECT_OS_EMPLOYEE_NOT_FOUND");
  });
});
