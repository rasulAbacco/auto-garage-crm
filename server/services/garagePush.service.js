// garagePush.service.js
// New booking -> push to the garage owner's phones (Motor Desk app) through Firebase Cloud
// Messaging, so it rings even when the app is closed. The live socket pop-up is unchanged;
// this only adds the phone alert.
//
// Server env (Render -> Environment), never in the repo:
//   FIREBASE_SERVICE_ACCOUNT   the Firebase service-account key (the whole JSON on one line),
//                              Firebase console -> Project settings -> Service accounts
// Without it no pushes are sent and everything else works as before.
import { PrismaClient } from "@prisma/client";
import { GoogleAuth } from "google-auth-library";

const prisma = new PrismaClient();

// Must match the channel and sound the app creates (client/src/utils/garagePush.js)
const CHANNEL_ID = "bookings";
const SOUND = "booking_alert";

let auth = null;
let projectId = null;
let warned = false;

const loadCredentials = () => {
  if (auth) return true;
  const raw = String(process.env.FIREBASE_SERVICE_ACCOUNT || "").trim();
  if (!raw) {
    if (!warned) console.warn("Garage push off: FIREBASE_SERVICE_ACCOUNT is not set");
    warned = true;
    return false;
  }
  try {
    const credentials = JSON.parse(raw);
    projectId = credentials.project_id;
    auth = new GoogleAuth({
      credentials,
      scopes: ["https://www.googleapis.com/auth/firebase.messaging"],
    });
    return true;
  } catch {
    if (!warned) console.error("Garage push off: FIREBASE_SERVICE_ACCOUNT is not valid JSON");
    warned = true;
    return false;
  }
};

const rupees = (n) =>
  n == null || Number.isNaN(Number(n)) ? "" : ` · ₹${Number(n).toLocaleString("en-IN")}`;

const sendOne = async (accessToken, token, payload) => {
  const res = await fetch(
    `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: {
          token,
          notification: {
            title: "New booking request",
            body: `${payload.serviceName || "Service booking"}${rupees(payload.finalPrice)} · respond within 30 seconds`,
          },
          // Everything the app's pop-up needs (strings only)
          data: Object.fromEntries(
            Object.entries({ type: "new_booking", ...payload })
              .filter(([, v]) => v != null)
              .map(([k, v]) => [k, String(v)]),
          ),
          android: {
            priority: "HIGH",
            ttl: "30s", // useless after the response window
            notification: {
              channel_id: CHANNEL_ID,
              sound: SOUND,
              notification_priority: "PRIORITY_MAX",
              visibility: "PUBLIC",
              default_vibrate_timings: true,
              tag: `booking-${payload.id}`,
            },
          },
          // iPhone: loud, time-sensitive (comes through Focus), gone after the response window
          apns: {
            headers: {
              "apns-priority": "10",
              "apns-push-type": "alert",
              "apns-expiration": String(Math.floor(Date.now() / 1000) + 30),
              "apns-collapse-id": `booking-${payload.id}`,
            },
            payload: {
              aps: {
                sound: `${SOUND}.caf`,
                "interruption-level": "time-sensitive",
              },
            },
          },
        },
      }),
      signal: AbortSignal.timeout(10000),
    },
  );
  if (res.ok) return "sent";
  const body = await res.json().catch(() => ({}));
  const code = body?.error?.details?.find((d) => d.errorCode)?.errorCode || body?.error?.status;
  // App removed / token replaced -> forget this phone
  if (res.status === 404 || code === "UNREGISTERED" || code === "INVALID_ARGUMENT") return "gone";
  console.error("Garage push failed:", res.status, code || "");
  return "failed";
};

/** Fire and forget: never throws, never delays the booking. */
export const pushNewBooking = async (garageId, payload) => {
  try {
    const userId = Number(garageId);
    if (!Number.isInteger(userId) || !loadCredentials()) return;
    const devices = await prisma.garageDevice.findMany({ where: { userId }, select: { token: true } });
    if (!devices.length) return;
    const accessToken = await auth.getAccessToken();
    const results = await Promise.all(
      devices.map((d) => sendOne(accessToken, d.token, payload).catch(() => "failed")),
    );
    const gone = devices.filter((_, i) => results[i] === "gone").map((d) => d.token);
    if (gone.length) await prisma.garageDevice.deleteMany({ where: { token: { in: gone } } });
    console.log(`📲 Booking ${payload.id} pushed to ${results.filter((r) => r === "sent").length}/${devices.length} phone(s)`);
  } catch (err) {
    console.error("Garage push error:", err.message);
  }
};

// ---------- phone registration (routes/garageDevice.routes.js) ----------
const TOKEN_RE = /^[A-Za-z0-9_:\-.]{20,4096}$/;

/** POST /api/garage-devices { token, platform } — garage owners only */
export const saveDevice = async (req, res) => {
  try {
    if (req.user?.type !== "owner") return res.status(403).json({ message: "Only garage owners get booking alerts" });
    const token = String(req.body?.token || "");
    if (!TOKEN_RE.test(token)) return res.status(400).json({ message: "Invalid device token" });
    const platform = req.body?.platform === "ios" ? "ios" : "android";
    // A phone belongs to whoever signed in on it last
    await prisma.garageDevice.upsert({
      where: { token },
      update: { userId: req.user.id, platform },
      create: { token, userId: req.user.id, platform },
    });
    res.json({ success: true });
  } catch (err) {
    console.error("Save garage device error:", err.message);
    res.status(500).json({ message: "Could not save this phone for alerts" });
  }
};

/** DELETE /api/garage-devices { token } — on sign-out */
export const removeDevice = async (req, res) => {
  try {
    const token = String(req.body?.token || "");
    if (token) await prisma.garageDevice.deleteMany({ where: { token, userId: req.user.id } });
    res.json({ success: true });
  } catch (err) {
    console.error("Remove garage device error:", err.message);
    res.status(500).json({ message: "Could not remove this phone" });
  }
};
