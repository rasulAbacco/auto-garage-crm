// client/src/utils/garagePush.js
// New-booking alerts on the phone (Motor Desk Android and iPhone app), even when the app is closed.
// The server sends them through Firebase (server/services/garagePush.service.js) to every
// phone a garage OWNER is signed in on. Staff accounts get no booking alerts (same as the
// live pop-up). Does nothing in the browser.
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { API_URL, readStoredUser } from "./authStorage";

// Must match the server (CHANNEL_ID / SOUND), android/app/src/main/res/raw/booking_alert.mp3
// and ios/App/App/booking_alert.caf
export const BOOKING_CHANNEL = "bookings";
const SOUND = "booking_alert";

const PUSH_TOKEN_KEY = "md_push_token"; // this phone's Firebase token
const REGISTERED_KEY = "md_push_registered"; // "<userId>:<token>" last sent to the server

const isPhoneApp = () => Capacitor.isNativePlatform();
const platform = () => (Capacitor.getPlatform() === "ios" ? "ios" : "android");

const ownerId = () => {
  const user = readStoredUser();
  if (user?.type && user.type !== "owner") return null; // staff: no booking alerts
  return localStorage.getItem("token")
    ? user?.id || localStorage.getItem("userId")
    : null;
};

let started = false;

const sendToken = async (token) => {
  const id = ownerId();
  if (!id || !token) return;
  if (localStorage.getItem(REGISTERED_KEY) === `${id}:${token}`) return;
  try {
    const res = await fetch(`${API_URL}/api/garage-devices`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("token")}`,
        "ngrok-skip-browser-warning": "true",
      },
      body: JSON.stringify({ token, platform: platform() }),
    });
    if (res.ok) localStorage.setItem(REGISTERED_KEY, `${id}:${token}`);
  } catch {
    /* no internet: tried again on the next screen change */
  }
};

/**
 * Call after sign-in and on screen changes: asks for notification permission once,
 * creates the loud "Booking alerts" channel and saves this phone for the signed-in owner.
 */
export async function registerGaragePush() {
  if (!isPhoneApp() || !ownerId()) return;
  const saved = localStorage.getItem(PUSH_TOKEN_KEY);
  if (started) {
    if (saved) sendToken(saved);
    return;
  }
  started = true;
  try {
    // Android only: the loud channel (iPhone gets its sound from the alert itself)
    if (platform() === "android")
      await PushNotifications.createChannel({
        id: BOOKING_CHANNEL,
        name: "Booking alerts",
        description: "New booking requests from Motor Konnect customers",
        importance: 5, // shows on top of the screen and on the lock screen
        visibility: 1,
        sound: SOUND,
        vibration: true,
        lights: true,
      });
    let perm = await PushNotifications.checkPermissions();
    if (perm.receive === "prompt" || perm.receive === "prompt-with-rationale") {
      perm = await PushNotifications.requestPermissions();
    }
    if (perm.receive !== "granted") {
      started = false;
      return;
    }
    await PushNotifications.addListener("registration", ({ value }) => {
      localStorage.setItem(PUSH_TOKEN_KEY, value);
      sendToken(value);
    });
    await PushNotifications.addListener("registrationError", (err) =>
      console.warn("Push registration failed:", err?.error),
    );
    await PushNotifications.register();
  } catch (err) {
    started = false;
    console.warn("Push setup failed:", err?.message);
  }
}

/** Call at the START of sign-out (before the token is removed): this phone stops ringing. */
export function forgetGaragePhone() {
  if (!isPhoneApp()) return;
  const token = localStorage.getItem(PUSH_TOKEN_KEY);
  const auth = localStorage.getItem("token");
  localStorage.removeItem(REGISTERED_KEY);
  if (!token || !auth) return;
  fetch(`${API_URL}/api/garage-devices`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${auth}`,
      "ngrok-skip-browser-warning": "true",
    },
    body: JSON.stringify({ token }),
    keepalive: true,
  }).catch(() => {});
}

/**
 * Tap on a booking alert (also when it opened the app), or an alert while the app is open:
 * hands the booking to the pop-up. Returns a function that removes the listeners.
 */
export function onBookingPush(handle) {
  if (!Capacitor.isNativePlatform()) return () => {};
  const fromData = (data) => (data?.type === "new_booking" ? data : null);
  const subs = [
    PushNotifications.addListener("pushNotificationActionPerformed", (e) => {
      const b = fromData(e?.notification?.data);
      if (b) handle(b);
    }),
    PushNotifications.addListener("pushNotificationReceived", (n) => {
      const b = fromData(n?.data);
      if (b) handle(b);
    }),
  ];
  return () => subs.forEach((p) => p.then((s) => s.remove()).catch(() => {}));
}
