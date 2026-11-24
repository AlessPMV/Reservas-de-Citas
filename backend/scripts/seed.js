require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const dayjs = require("dayjs");

const Tenant = require("../models/Tenant");
const User = require("../models/User");
const Client = require("../models/Client");
const Employee = require("../models/Employee");
const Service = require("../models/Service");
const WorkSchedule = require("../models/WorkSchedule");
const Appointment = require("../models/Appointment");
const connectDB = require("../config/db");

const PASSWORD = "Password123!";

const mkDate = (offsetDays, hhmm) => {
  const d = dayjs().startOf("day").add(offsetDays, "day");
  const [h, m] = hhmm.split(":").map(Number);
  return d.hour(h).minute(m).second(0).millisecond(0);
};

const defaultSchedules = (employeeId, tenantId) => {
  const days = [1,2,3,4,5,6]; // Mon-Sat
  return days.map((dayOfWeek) => ({
    tenantId, employeeId, dayOfWeek,
    startTime: "09:00", endTime: "18:00",
    breakStart: "13:00", breakEnd: "14:00",
    isWorkingDay: true,
  })).concat([{ tenantId, employeeId, dayOfWeek: 0, startTime: "09:00", endTime: "18:00", isWorkingDay: false }]);
};

async function seedOrg({ tenantData, users, employees, services, clients, appointments }) {
  let tenant = await Tenant.findOne({ slug: tenantData.slug });
  if (!tenant) tenant = await Tenant.create(tenantData);
  else await Tenant.updateOne({ _id: tenant._id }, { $set: tenantData });

  const tenantId = tenant._id;
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  const serviceDocs = [];
  for (const s of services) {
    const doc = await Service.findOneAndUpdate(
      { tenantId, name: s.name },
      { $set: { ...s, tenantId } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    serviceDocs.push(doc);
  }

  const employeeDocs = [];
  for (const e of employees) {
    const serviceIds = e.serviceNames.map((n) => serviceDocs.find((s) => s.name === n)._id);
    const doc = await Employee.findOneAndUpdate(
      { tenantId, email: e.email },
      { $set: { tenantId, fullName: e.fullName, specialty: e.specialty, email: e.email, phone: e.phone, serviceIds, isActive: true } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    employeeDocs.push(doc);
    await WorkSchedule.deleteMany({ tenantId, employeeId: doc._id });
    await WorkSchedule.insertMany(defaultSchedules(doc._id, tenantId));
  }

  const clientDocs = [];
  for (const c of clients) {
    const doc = await Client.findOneAndUpdate(
      { tenantId, email: c.email },
      { $set: { ...c, tenantId, isActive: true } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    clientDocs.push(doc);
  }

  const userDocs = [];
  for (const u of users) {
    const linkedEmployee = u.linkedEmployeeEmail ? employeeDocs.find((e) => e.email === u.linkedEmployeeEmail) : null;
    const linkedClient = u.linkedClientEmail ? clientDocs.find((c) => c.email === u.linkedClientEmail) : null;
    const doc = await User.findOneAndUpdate(
      { tenantId, email: u.email },
      { $set: { tenantId, fullName: u.fullName, email: u.email, passwordHash, role: u.role, isActive: true,
        linkedEmployeeId: linkedEmployee?._id, linkedClientId: linkedClient?._id } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    userDocs.push(doc);
  }

  // Replace seed appointments for idempotency (only those with seedTag in notes)
  await Appointment.deleteMany({ tenantId, notes: /^SEED:/ });

  for (const a of appointments) {
    const client = clientDocs.find((c) => c.email === a.clientEmail);
    const employee = employeeDocs.find((e) => e.email === a.employeeEmail);
    const service = serviceDocs.find((s) => s.name === a.serviceName);
    const start = mkDate(a.offsetDays, a.startTime);
    const end = start.add(service.durationMinutes, "minute");
    await Appointment.create({
      tenantId, clientId: client._id, employeeId: employee._id, serviceId: service._id,
      date: start.format("YYYY-MM-DD"), startTime: start.toDate(), endTime: end.toDate(),
      status: a.status, priceSnapshot: service.price,
      cancellationReason: a.cancellationReason, cancellationObservation: a.cancellationObservation,
      notes: `SEED:${a.seedTag}`,
    });
  }

  return { tenant, counts: { users: userDocs.length, employees: employeeDocs.length, services: serviceDocs.length, clients: clientDocs.length, appointments: appointments.length } };
}

async function main() {
  await connectDB();

  const orgA = await seedOrg({
    tenantData: { name: "Clínica Dental Sonrisa", slug: "clinica-dental-sonrisa", businessType: "Clínica dental", email: "contacto@sonrisa.test", phone: "999111222", minCancellationHours: 2, isActive: true },
    services: [
      { name: "Limpieza dental", description: "Profilaxis", durationMinutes: 45, price: 80, color: "#2563eb" },
      { name: "Consulta odontológica", description: "Evaluación", durationMinutes: 30, price: 60, color: "#16a34a" },
    ],
    employees: [
      { fullName: "Dra. Ana Pérez", specialty: "Odontología general", email: "ana.pro@sonrisa.test", phone: "900100001", serviceNames: ["Limpieza dental", "Consulta odontológica"] },
    ],
    clients: [
      { fullName: "Carlos Cliente", email: "carlos.cliente@sonrisa.test", phone: "900200001", documentId: "DNI1001" },
      { fullName: "Lucía Paciente", email: "lucia.paciente@sonrisa.test", phone: "900200002", documentId: "DNI1002" },
    ],
    users: [
      { fullName: "Admin Sonrisa", email: "admin@sonrisa.test", role: "admin" },
      { fullName: "Recepción Sonrisa", email: "recepcion@sonrisa.test", role: "recepcionista" },
      { fullName: "Dra. Ana Pérez", email: "ana.pro@sonrisa.test", role: "profesional", linkedEmployeeEmail: "ana.pro@sonrisa.test" },
      { fullName: "Carlos Cliente", email: "carlos.cliente@sonrisa.test", role: "cliente", linkedClientEmail: "carlos.cliente@sonrisa.test" },
    ],
    appointments: [
      { clientEmail: "carlos.cliente@sonrisa.test", employeeEmail: "ana.pro@sonrisa.test", serviceName: "Consulta odontológica", offsetDays: 1, startTime: "10:00", status: "programada", seedTag: "A1" },
      { clientEmail: "lucia.paciente@sonrisa.test", employeeEmail: "ana.pro@sonrisa.test", serviceName: "Limpieza dental", offsetDays: 2, startTime: "11:00", status: "confirmada", seedTag: "A2" },
      { clientEmail: "carlos.cliente@sonrisa.test", employeeEmail: "ana.pro@sonrisa.test", serviceName: "Limpieza dental", offsetDays: -2, startTime: "09:00", status: "completada", seedTag: "A3" },
      { clientEmail: "lucia.paciente@sonrisa.test", employeeEmail: "ana.pro@sonrisa.test", serviceName: "Consulta odontológica", offsetDays: 3, startTime: "12:00", status: "cancelada", cancellationReason: "Cambio de planes", seedTag: "A4" },
      { clientEmail: "carlos.cliente@sonrisa.test", employeeEmail: "ana.pro@sonrisa.test", serviceName: "Consulta odontológica", offsetDays: -1, startTime: "15:00", status: "no_asistio", seedTag: "A5" },
    ],
  });

  const orgB = await seedOrg({
    tenantData: { name: "Barbería Estilo Urbano", slug: "barberia-estilo-urbano", businessType: "Barbería", email: "contacto@urbano.test", phone: "988777666", minCancellationHours: 2, isActive: true },
    services: [
      { name: "Corte clásico", description: "Corte de cabello", durationMinutes: 30, price: 25, color: "#f59e0b" },
      { name: "Afeitado", description: "Afeitado tradicional", durationMinutes: 30, price: 20, color: "#ef4444" },
    ],
    employees: [
      { fullName: "Luis Barbero", specialty: "Barbería", email: "luis.pro@urbano.test", phone: "900300001", serviceNames: ["Corte clásico", "Afeitado"] },
    ],
    clients: [
      { fullName: "Mario Cliente", email: "mario.cliente@urbano.test", phone: "900400001", documentId: "DNI2001" },
      { fullName: "Pedro Cliente", email: "pedro.cliente@urbano.test", phone: "900400002", documentId: "DNI2002" },
    ],
    users: [
      { fullName: "Admin Urbano", email: "admin@urbano.test", role: "admin" },
      { fullName: "Recepción Urbano", email: "recepcion@urbano.test", role: "recepcionista" },
      { fullName: "Luis Barbero", email: "luis.pro@urbano.test", role: "profesional", linkedEmployeeEmail: "luis.pro@urbano.test" },
      { fullName: "Mario Cliente", email: "mario.cliente@urbano.test", role: "cliente", linkedClientEmail: "mario.cliente@urbano.test" },
    ],
    appointments: [
      { clientEmail: "mario.cliente@urbano.test", employeeEmail: "luis.pro@urbano.test", serviceName: "Corte clásico", offsetDays: 1, startTime: "09:00", status: "programada", seedTag: "B1" },
      { clientEmail: "pedro.cliente@urbano.test", employeeEmail: "luis.pro@urbano.test", serviceName: "Afeitado", offsetDays: 2, startTime: "10:00", status: "confirmada", seedTag: "B2" },
      { clientEmail: "mario.cliente@urbano.test", employeeEmail: "luis.pro@urbano.test", serviceName: "Afeitado", offsetDays: -3, startTime: "11:00", status: "completada", seedTag: "B3" },
      { clientEmail: "pedro.cliente@urbano.test", employeeEmail: "luis.pro@urbano.test", serviceName: "Corte clásico", offsetDays: 4, startTime: "12:00", status: "cancelada", cancellationReason: "No puede asistir", seedTag: "B4" },
      { clientEmail: "mario.cliente@urbano.test", employeeEmail: "luis.pro@urbano.test", serviceName: "Corte clásico", offsetDays: -1, startTime: "16:00", status: "no_asistio", seedTag: "B5" },
    ],
  });

  console.log("Seed completado.");
  for (const [label, org] of [["Org A", orgA], ["Org B", orgB]]) {
    console.log(`\n${label}: ${org.tenant.name} (${org.tenant.slug}) tenantId=${org.tenant._id}`);
    console.table(org.counts);
  }
  console.log(`\nContraseña para todos los usuarios seed: ${PASSWORD}`);
  console.log("Usuarios Org A: admin@sonrisa.test, recepcion@sonrisa.test, ana.pro@sonrisa.test, carlos.cliente@sonrisa.test");
  console.log("Usuarios Org B: admin@urbano.test, recepcion@urbano.test, luis.pro@urbano.test, mario.cliente@urbano.test");

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("Seed error:", err);
  try { await mongoose.disconnect(); } catch {}
  process.exit(1);
});
