// services/appPush.service.js
//
// Phone notification (with the Motor Konnect tune) when a customer's booking changes.
// Sent to the Motor Konnect server, which finds the app user by phone.
//
// .env (both needed; without them nothing is sent and the CRM works exactly as before):
//   MOTOR_KONNECT_API_URL=https://moto-clients.onrender.com
//   MOTOR_KONNECT_NOTIFY_KEY=<same value as NOTIFY_API_KEY on the Motor Konnect server>
import axios from "axios";

const TEXT = {
  ACCEPTED: (s, g) => ["Booking confirmed", `${g ? `${g} accepted` : "Your garage accepted"} your booking for ${s}.`],
  CONFIRMED: (s, g) => ["Booking confirmed", `${g ? `${g} accepted` : "Your garage accepted"} your booking for ${s}.`],
  REJECTED: (s) => ["Booking not accepted", `Your booking for ${s} could not be accepted. Please try another garage.`],
  TIMEOUT: (s) => ["Booking not accepted", `The garage didn't answer your booking for ${s} in time. Please try another garage.`],
  IN_PROGRESS: (s) => ["Service started", `Work on your ${s} has started.`],
  COMPLETED: (s) => ["Service completed", `Your ${s} is complete.`],
  CANCELLED: (s) => ["Booking cancelled", `Your booking for ${s} was cancelled.`],
};

/** Never throws and never delays the caller */
export const pushBookingUpdate = (phone, booking) => {
  const url = String(process.env.MOTOR_KONNECT_API_URL || "").replace(/\/+$/, "");
  const key = process.env.MOTOR_KONNECT_NOTIFY_KEY || "";
  const make = TEXT[String(booking?.status || "").toUpperCase()];
  if (!url || !key || !phone || !make) return;
  const service = booking.serviceName || booking.service?.name || "your service";
  const [title, body] = make(service, booking.garage?.companyName || booking.garageName);
  axios
    .post(
      `${url}/api/notify`,
      { phone, title, body, screen: "bookings", bookingId: booking.id },
      { headers: { "X-Notify-Key": key }, timeout: 60000 },
    )
    .catch((err) => console.error("App push (booking) failed:", err.response?.status || err.code || err.message));
};
