
const d = new Date("2026-05-14");
d.setHours(0,0,0,0);

const endTime = new Date(d);
endTime.setHours(20, 0, 0, 0); // 8:00 PM

const slotTime = "19:30"; // 7:30 PM
const duration = 60; // 1 hour

const slotStart = new Date(d);
const [sh, sm] = slotTime.split(':').map(Number);
slotStart.setHours(sh, sm, 0, 0);

const slotEnd = new Date(slotStart);
slotEnd.setMinutes(slotEnd.getMinutes() + duration);

console.log("Slot Start:", slotStart.toLocaleTimeString());
console.log("Slot End:", slotEnd.toLocaleTimeString());
console.log("End Time:", endTime.toLocaleTimeString());
console.log("Slot End > End Time?", slotEnd > endTime);
