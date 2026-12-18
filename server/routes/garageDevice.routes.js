// Garage owners' phones for new-booking alerts (services/garagePush.service.js)
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { saveDevice, removeDevice } from "../services/garagePush.service.js";

const router = express.Router();
router.post("/", protect, saveDevice);
router.delete("/", protect, removeDevice);
export default router;
