
import {
    randomUUID,
    randomBytes,
    scryptSync
} from "crypto";

export type UserRole = "VISITOR" | "STAFF" | "ADMIN";

export type TokenStatus =
    | "WAITING"
    | "CALLED"
    | "COMPLETED"
    | "SKIPPED"
    | "CANCELLED";

export const users: any[] = [];
export const queues: any[] = [];
export const tokens: any[] = [];
export const staff: any[] = [];
export const counters: any[] = [];
export const assignments: any[] = [];
export const notifications: any[] = [];
export const history: any[] = [];

export const sessions = new Map<string, string>();

export function createId() {
    return randomUUID();
}

function createPasswordHash(password: string, salt: string) {
    return scryptSync(password, salt, 64).toString("hex");
}

export function createDemoData() {
    if (queues.length) return;

    // DEMO QUEUES
    queues.push(
        {
            id: createId(),
            name: "Accounts Office",
            description: "Fee and payment services",
            status: "OPEN",
            day: new Date().toISOString().slice(0, 10)
        },
        {
            id: createId(),
            name: "Examination Cell",
            description: "Exam forms and results",
            status: "OPEN",
            day: new Date().toISOString().slice(0, 10)
        },
        {
            id: createId(),
            name: "Student Support",
            description: "General student assistance",
            status: "OPEN",
            day: new Date().toISOString().slice(0, 10)
        }
    );

    // DEMO STAFF ACCOUNT
    const salt = randomBytes(16).toString("hex");

    const staffUser = {
        id: createId(),
        full_name: "Demo Staff",
        email: "staff@campusq.demo",
        password_hash: createPasswordHash("Staff@12345", salt),
        salt,
        student_id: null,
        role: "STAFF",
        created_at: new Date().toISOString()
    };

    users.push(staffUser);

    // STAFF RECORD
    const staffId = createId();

    staff.push({
        id: staffId,
        user_id: staffUser.id,
        employee_id: "EMP001",
        department: "Accounts",
        is_active: true
    });

    // COUNTER
    const counterId = createId();

    counters.push({
        id: counterId,
        counter_name: "Counter 1",
        location: "Accounts Office",
        is_active: true
    });

    // ASSIGN STAFF TO ACCOUNTS OFFICE QUEUE
    assignments.push({
        id: createId(),
        staff_id: staffId,
        queue_id: queues[0].id,
        counter_id: counterId
    });
}
