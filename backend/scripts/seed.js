require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const dayjs = require("../src/utils/dayjs");
const crypto = require("crypto");
const validator = require("validator");

const Tenant = require("../models/Tenant");
const User = require("../models/User");
const Client = require("../models/Client");
const Employee = require("../models/Employee");
const Service = require("../models/Service");
const WorkSchedule = require("../models/WorkSchedule");
const Appointment = require("../models/Appointment");
const connectDB = require("../config/db");

const PASSWORD = "Password123!";
const ACTIVE_STATUSES = ["programada", "confirmada"];
const PAST_STATUSES = ["completada", "no_asistio", "cancelada"];
const CANCELLATION_REASONS = ["Cambio de planes", "Conflicto de agenda", "Solicitud del paciente"];

const isPhoneValid = (phone) => validator.isMobilePhone(String(phone || ""), "any", { strictMode: false });

const assertCatalog = ({ clients, employees, services }) => {
  for (const client of clients) {
    if (!validator.isEmail(client.email)) throw new Error(`Correo inválido en cliente: ${client.email}`);
    if (!isPhoneValid(client.phone)) throw new Error(`Teléfono inválido en cliente: ${client.fullName}`);
  }
  for (const employee of employees) {
    if (employee.email && !validator.isEmail(employee.email)) throw new Error(`Correo inválido en empleado: ${employee.email}`);
    if (employee.phone && !isPhoneValid(employee.phone)) throw new Error(`Teléfono inválido en empleado: ${employee.fullName}`);
    for (const name of employee.serviceNames) {
      if (!services.some((service) => service.name === name)) throw new Error(`Servicio no catalogado: ${name}`);
    }
    if (!employee.shift?.startTime || !employee.shift?.endTime || !employee.shift?.breakStart || !employee.shift?.breakEnd) {
      throw new Error(`Turno incompleto para ${employee.fullName}`);
    }
  }
};

const upsertDoc = async (Model, filter, values) => {
  let doc = await Model.findOne(filter);
  if (!doc) return Model.create({ ...values, publicId: crypto.randomUUID() });
  Object.assign(doc, values);
  if (!doc.publicId) doc.publicId = crypto.randomUUID();
  await doc.save();
  return doc;
};

const makeSchedules = (tenantId, employeeId, shift) =>
  Array.from({ length: 7 }, (_, dayOfWeek) => ({
    tenantId,
    employeeId,
    publicId: crypto.randomUUID(),
    dayOfWeek,
    startTime: shift.startTime,
    endTime: shift.endTime,
    breakStart: shift.breakStart,
    breakEnd: shift.breakEnd,
    isWorkingDay: dayOfWeek !== 0,
  }));

const toMinutes = (hhmm) => {
  const [hours, minutes] = String(hhmm).split(":").map(Number);
  return hours * 60 + minutes;
};

const buildSlots = (schedule, durationMinutes) => {
  const start = toMinutes(schedule.startTime);
  const end = toMinutes(schedule.endTime);
  const breakStart = schedule.breakStart ? toMinutes(schedule.breakStart) : null;
  const breakEnd = schedule.breakEnd ? toMinutes(schedule.breakEnd) : null;
  const slots = [];
  for (let cursor = start; cursor + durationMinutes <= end; cursor += 15) {
    const slotEnd = cursor + durationMinutes;
    const inBreak = breakStart !== null && breakEnd !== null && cursor < breakEnd && slotEnd > breakStart;
    if (!inBreak) slots.push({ start: cursor, end: slotEnd });
  }
  return slots;
};

const overlaps = (a, b) => a.start < b.end && a.end > b.start;

const dateKey = (date) => date.format("YYYY-MM-DD");

const buildRange = (now) => {
  const today = now.startOf("day");
  const weekStart = today.startOf("week");
  const weekEnd = today.endOf("week");
  const nextMonthStart = today.add(1, "month").startOf("month");
  const nextMonthEnd = nextMonthStart.endOf("month");

  const currentWeekDates = [];
  for (let date = weekStart; !date.isAfter(weekEnd) && !date.isAfter(nextMonthEnd); date = date.add(1, "day")) {
    if (date.day() !== 0) currentWeekDates.push(date);
  }

  const currentWeekKeys = new Set(currentWeekDates.map(dateKey));
  const nextMonthDates = [];
  for (let date = nextMonthStart; !date.isAfter(nextMonthEnd); date = date.add(1, "day")) {
    if (date.day() !== 0 && !currentWeekKeys.has(dateKey(date))) nextMonthDates.push(date);
  }

  return { now, today, weekStart, weekEnd, nextMonthStart, nextMonthEnd, currentWeekDates, nextMonthDates };
};

const buildAppointmentDates = (count, range) => {
  const todayKeyValue = dateKey(range.today);
  const todayWorkingDate = range.currentWeekDates.find((date) => dateKey(date) === todayKeyValue);
  const dates = [];

  if (todayWorkingDate) {
    for (let i = 0; i < 3; i += 1) dates.push(todayWorkingDate);
  }

  for (const date of range.currentWeekDates) {
    if (dateKey(date) !== todayKeyValue) dates.push(date);
  }

  const currentWeekTarget = Math.min(8, count);
  let fillIndex = 0;
  while (dates.length < currentWeekTarget && range.currentWeekDates.length > 0) {
    dates.push(range.currentWeekDates[fillIndex % range.currentWeekDates.length]);
    fillIndex += 1;
  }

  const currentWeek = dates.slice(0, currentWeekTarget);
  const remaining = count - currentWeek.length;
  const nextMonth = [];
  const denominator = Math.max(remaining - 1, 1);
  const lastMonthIndex = Math.max(range.nextMonthDates.length - 1, 0);
  for (let i = 0; i < remaining; i += 1) {
    const monthIndex = Math.round((i * lastMonthIndex) / denominator);
    nextMonth.push(range.nextMonthDates[monthIndex % range.nextMonthDates.length]);
  }

  return [...currentWeek, ...nextMonth];
};

const buildAppointmentDocs = ({ tenantId, count, tagPrefix, range, clientDocs, employeeDocs, serviceDocs, scheduleDocs }) => {
  const scheduleMap = new Map();
  for (const schedule of scheduleDocs) {
    const employeeKey = String(schedule.employeeId);
    if (!scheduleMap.has(employeeKey)) scheduleMap.set(employeeKey, new Map());
    scheduleMap.get(employeeKey).set(schedule.dayOfWeek, schedule);
  }

  const serviceById = new Map(serviceDocs.map((service) => [String(service._id), service]));
  const employeeServices = new Map(
    employeeDocs.map((employee) => [
      String(employee._id),
      (employee.serviceIds || []).map((id) => serviceById.get(String(id))).filter(Boolean),
    ])
  );
  const occupied = new Map();
  const nowMinutes = range.now.hour() * 60 + range.now.minute();
  const appointmentDates = buildAppointmentDates(count, range);

  return appointmentDates.map((date, index) => {
    let selected = null;

    for (let employeeAttempt = 0; employeeAttempt < employeeDocs.length && !selected; employeeAttempt += 1) {
      const employee = employeeDocs[(index + employeeAttempt) % employeeDocs.length];
      const assignedServices = employeeServices.get(String(employee._id)) || [];
      const employeeKey = String(employee._id);
      const dayKey = dateKey(date);
      const busyKey = `${employeeKey}|${dayKey}`;
      const busy = occupied.get(busyKey) || [];
      const schedule = scheduleMap.get(employeeKey)?.get(date.day());

      if (!schedule || schedule.isWorkingDay === false || assignedServices.length === 0) continue;

      for (let serviceAttempt = 0; serviceAttempt < assignedServices.length && !selected; serviceAttempt += 1) {
        const service = assignedServices[(index + serviceAttempt) % assignedServices.length];
        const slots = buildSlots(schedule, service.durationMinutes);
        const laterSlots = slots.filter((slot) => slot.start >= nowMinutes + 15);
        const orderedSlots = date.isSame(range.today, "day") ? [...laterSlots, ...slots.filter((slot) => !laterSlots.includes(slot))] : slots;

        for (const slot of orderedSlots) {
          const interval = { start: slot.start, end: slot.end };
          if (busy.some((existing) => overlaps(existing, interval))) continue;
          occupied.set(busyKey, [...busy, interval]);
          selected = { employee, service, slot };
          break;
        }
      }
    }

    if (!selected) throw new Error(`No se pudo asignar la cita seed ${index + 1} sin solapamiento`);

    const start = date.clone().hour(Math.floor(selected.slot.start / 60)).minute(selected.slot.start % 60).second(0).millisecond(0);
    const end = start.add(selected.service.durationMinutes, "minute");
    const status = date.isBefore(range.today) ? PAST_STATUSES[index % PAST_STATUSES.length] : ACTIVE_STATUSES[index % ACTIVE_STATUSES.length];

    return {
      tenantId,
      publicId: crypto.randomUUID(),
      clientId: clientDocs[index % clientDocs.length]._id,
      employeeId: selected.employee._id,
      serviceId: selected.service._id,
      date: dateKey(date),
      startTime: start.toDate(),
      endTime: end.toDate(),
      status,
      priceSnapshot: selected.service.price,
      cancellationReason: status === "cancelada" ? CANCELLATION_REASONS[index % CANCELLATION_REASONS.length] : undefined,
      cancellationObservation: status === "no_asistio" ? "No confirmó su asistencia" : undefined,
      notes: `SEED:${tagPrefix}-${String(index + 1).padStart(2, "0")}`,
      isActive: true,
    };
  });
};

async function seedOrg({ tenantData, users, employees, services, clients, appointmentCount, tagPrefix, range }) {
  assertCatalog({ clients, employees, services });

  const tenant = await upsertDoc(Tenant, { slug: tenantData.slug }, tenantData);
  const tenantId = tenant._id;
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  await Promise.all([
    User.deleteMany({ tenantId }),
    Client.deleteMany({ tenantId }),
    Employee.deleteMany({ tenantId }),
    Service.deleteMany({ tenantId }),
    WorkSchedule.deleteMany({ tenantId }),
    Appointment.deleteMany({ tenantId }),
  ]);
  await Appointment.init();

  const serviceDocs = [];
  for (const service of services) {
    const { previousNames, ...values } = service;
    serviceDocs.push(await upsertDoc(Service, { tenantId, name: values.name }, { ...values, tenantId, isActive: true }));
  }

  const employeeDocs = [];
  const scheduleDocs = [];
  for (const employee of employees) {
    const serviceIds = employee.serviceNames.map((name) => serviceDocs.find((service) => service.name === name)?._id).filter(Boolean);
    const doc = await upsertDoc(
      Employee,
      { tenantId, email: employee.email },
      {
        tenantId,
        fullName: employee.fullName,
        specialty: employee.specialty,
        email: employee.email,
        phone: employee.phone,
        serviceIds,
        isActive: true,
      }
    );
    employeeDocs.push(doc);
    await WorkSchedule.deleteMany({ tenantId, employeeId: doc._id });
    const schedules = makeSchedules(tenantId, doc._id, employee.shift);
    await WorkSchedule.insertMany(schedules);
    scheduleDocs.push(...schedules);
  }

  const clientDocs = [];
  for (const client of clients) {
    clientDocs.push(await upsertDoc(Client, { tenantId, email: client.email }, { ...client, tenantId, isActive: true }));
  }

  const userDocs = [];
  for (const user of users) {
    const linkedEmployee = user.linkedEmployeeEmail ? employeeDocs.find((employee) => employee.email === user.linkedEmployeeEmail) : null;
    const linkedClient = user.linkedClientEmail ? clientDocs.find((client) => client.email === user.linkedClientEmail) : null;
    userDocs.push(
      await upsertDoc(
        User,
        { tenantId, email: user.email },
        {
          tenantId,
          fullName: user.fullName,
          email: user.email,
          passwordHash,
          role: user.role,
          linkedEmployeeId: linkedEmployee?._id,
          linkedClientId: linkedClient?._id,
          isActive: true,
        }
      )
    );
  }

  const appointments = buildAppointmentDocs({
    tenantId,
    count: appointmentCount,
    tagPrefix,
    range,
    clientDocs,
    employeeDocs,
    serviceDocs,
    scheduleDocs,
  });
  await Appointment.insertMany(appointments);

  return {
    tenant,
    counts: {
      users: userDocs.length,
      employees: employeeDocs.length,
      services: serviceDocs.length,
      clients: clientDocs.length,
      appointments: appointments.length,
    },
  };
}

async function backfillPublicIds() {
  for (const Model of [Tenant, User, Client, Employee, Service, WorkSchedule, Appointment]) {
    const pending = await Model.find({ $or: [{ publicId: { $exists: false } }, { publicId: null }, { publicId: "" }] }).select("_id");
    for (const doc of pending) {
      await Model.updateOne({ _id: doc._id }, { $set: { publicId: crypto.randomUUID() } });
    }
  }
}

async function main() {
  await connectDB();
  const range = buildRange(dayjs());

  const orgA = await seedOrg({
    tenantData: {
      name: "Clínica Dental Sonrisa",
      slug: "clinica-dental-sonrisa",
      businessType: "Clínica dental",
      email: "contacto@sonrisa.test",
      phone: "999111222",
      minCancellationHours: 2,
      isActive: true,
    },
    services: [
      { name: "Consulta odontológica", description: "Evaluación clínica y diagnóstico", durationMinutes: 30, price: 60, color: "#16a34a" },
      { name: "Limpieza dental ultrasónica", description: "Profilaxis con ultrasonido", durationMinutes: 45, price: 90, color: "#2563eb", previousNames: ["Limpieza dental"] },
      { name: "Resina estética", description: "Restauración de resina compuesta", durationMinutes: 45, price: 120, color: "#0891b2" },
      { name: "Blanqueamiento dental", description: "Blanqueamiento profesional", durationMinutes: 60, price: 250, color: "#7c3aed" },
      { name: "Endodoncia", description: "Tratamiento de conducto", durationMinutes: 60, price: 320, color: "#dc2626" },
      { name: "Extracción simple", description: "Exodoncia de pieza simple", durationMinutes: 45, price: 140, color: "#ea580c" },
      { name: "Control de ortodoncia", description: "Revisión y ajuste de aparatos", durationMinutes: 30, price: 80, color: "#059669" },
      { name: "Radiografía panorámica", description: "Imagen panorámica dental", durationMinutes: 30, price: 100, color: "#475569" },
    ],
    employees: [
      {
        fullName: "Dra. Ana Pérez",
        specialty: "Odontología general",
        email: "ana.pro@sonrisa.test",
        phone: "900100001",
        serviceNames: ["Consulta odontológica", "Limpieza dental ultrasónica", "Resina estética", "Extracción simple", "Radiografía panorámica"],
        shift: { startTime: "09:00", endTime: "18:00", breakStart: "13:00", breakEnd: "14:00" },
      },
      {
        fullName: "Dr. Luis Ramírez",
        specialty: "Endodoncia",
        email: "luis.ramirez@sonrisa.test",
        phone: "900100002",
        serviceNames: ["Consulta odontológica", "Endodoncia", "Extracción simple", "Radiografía panorámica"],
        shift: { startTime: "08:00", endTime: "17:00", breakStart: "12:00", breakEnd: "13:00" },
      },
      {
        fullName: "Dra. Camila Torres",
        specialty: "Ortodoncia",
        email: "camila.torres@sonrisa.test",
        phone: "900100003",
        serviceNames: ["Consulta odontológica", "Control de ortodoncia", "Limpieza dental ultrasónica", "Radiografía panorámica"],
        shift: { startTime: "10:00", endTime: "19:00", breakStart: "14:00", breakEnd: "15:00" },
      },
      {
        fullName: "Dr. Javier Mendoza",
        specialty: "Estética dental",
        email: "javier.mendoza@sonrisa.test",
        phone: "900100004",
        serviceNames: ["Consulta odontológica", "Blanqueamiento dental", "Resina estética", "Limpieza dental ultrasónica"],
        shift: { startTime: "09:00", endTime: "18:00", breakStart: "13:00", breakEnd: "14:00" },
      },
      {
        fullName: "Dra. Valentina Rojas",
        specialty: "Cirugía oral",
        email: "valentina.rojas@sonrisa.test",
        phone: "900100005",
        serviceNames: ["Consulta odontológica", "Extracción simple", "Endodoncia", "Radiografía panorámica"],
        shift: { startTime: "08:00", endTime: "16:00", breakStart: "12:00", breakEnd: "13:00" },
      },
    ],
    clients: [
      { fullName: "Carlos Cliente", email: "carlos.cliente@sonrisa.test", phone: "900200001", documentId: "DNI1001" },
      { fullName: "Lucía Paciente", email: "lucia.paciente@sonrisa.test", phone: "900200002", documentId: "DNI1002" },
      { fullName: "Miguel Ángel Vargas", email: "miguel.vargas@sonrisa.test", phone: "987654321", documentId: "DNI1003" },
      { fullName: "Andrea Fernández", email: "andrea.fernandez@sonrisa.test", phone: "987654322", documentId: "DNI1004" },
      { fullName: "Jorge Salazar", email: "jorge.salazar@sonrisa.test", phone: "987654323", documentId: "DNI1005" },
      { fullName: "María José Ríos", email: "maria.rios@sonrisa.test", phone: "987654324", documentId: "DNI1006" },
      { fullName: "Pedro Núñez", email: "pedro.nunez@sonrisa.test", phone: "987654325", documentId: "DNI1007" },
      { fullName: "Rocío Campos", email: "rocio.campos@sonrisa.test", phone: "987654326", documentId: "DNI1008" },
      { fullName: "Diego Herrera", email: "diego.herrera@sonrisa.test", phone: "987654327", documentId: "DNI1009" },
      { fullName: "Sofía Medina", email: "sofia.medina@sonrisa.test", phone: "987654328", documentId: "DNI1010" },
      { fullName: "Alejandro Cruz", email: "alejandro.cruz@sonrisa.test", phone: "987654329", documentId: "DNI1011" },
      { fullName: "Valeria Aguilar", email: "valeria.aguilar@sonrisa.test", phone: "987654330", documentId: "DNI1012" },
      { fullName: "Fernando Porto", email: "fernando.porto@sonrisa.test", phone: "987654331", documentId: "DNI1013" },
      { fullName: "Isabel Arroyo", email: "isabel.arroyo@sonrisa.test", phone: "987654332", documentId: "DNI1014" },
    ],
    users: [
      { fullName: "Admin Sonrisa", email: "admin@sonrisa.test", role: "admin" },
      { fullName: "Recepción Sonrisa", email: "recepcion@sonrisa.test", role: "recepcionista" },
      { fullName: "Dra. Ana Pérez", email: "ana.pro@sonrisa.test", role: "profesional", linkedEmployeeEmail: "ana.pro@sonrisa.test" },
      { fullName: "Carlos Cliente", email: "carlos.cliente@sonrisa.test", role: "cliente", linkedClientEmail: "carlos.cliente@sonrisa.test" },
    ],
    appointmentCount: 30,
    tagPrefix: "DENT",
    range,
  });

  const orgB = await seedOrg({
    tenantData: {
      name: "Barbería Estilo Urbano",
      slug: "barberia-estilo-urbano",
      businessType: "Barbería",
      email: "contacto@urbano.test",
      phone: "988777666",
      minCancellationHours: 2,
      isActive: true,
    },
    services: [
      { name: "Corte clásico", description: "Corte de cabello", durationMinutes: 30, price: 25, color: "#f59e0b" },
      { name: "Afeitado", description: "Afeitado tradicional", durationMinutes: 30, price: 20, color: "#ef4444" },
    ],
    employees: [
      {
        fullName: "Luis Barbero",
        specialty: "Barbería",
        email: "luis.pro@urbano.test",
        phone: "900300001",
        serviceNames: ["Corte clásico", "Afeitado"],
        shift: { startTime: "09:00", endTime: "18:00", breakStart: "13:00", breakEnd: "14:00" },
      },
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
    appointmentCount: 5,
    tagPrefix: "URB",
    range,
  });

  await backfillPublicIds();

  console.log("Seed completado.");
  console.log(`Rango de citas: ${dateKey(range.weekStart)} a ${dateKey(range.nextMonthEnd)}`);
  for (const [label, org] of [["Org A", orgA], ["Org B", orgB]]) {
    console.log(`\n${label}: ${org.tenant.name} (${org.tenant.slug}) tenantId=${org.tenant._id}`);
    console.table(org.counts);
  }
  console.log(`\nTotal citas seed: ${orgA.counts.appointments + orgB.counts.appointments}`);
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
