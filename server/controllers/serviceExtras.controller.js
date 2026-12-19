// Extra photos (up to 5) and customer reviews for a garage's marketplace service.
// Both are shown on the service page in the Motor Konnect app.
import prisma from "../models/prismaClient.js";
import { resolveService } from "../services/marketplace.service.js";
import { uploadToR2 } from "../utils/r2Upload.js";

export const MAX_GALLERY = 5;
const MAX_REVIEWS = 30;

// Finds (or creates, switched off) this garage's row for the service.
// `id` is the catalogue service id the pricing page uses.
const garageServiceFor = async (userId, id) => {
  const service = await resolveService(String(id));
  if (!service) throw Object.assign(new Error("Service not found"), { status: 404 });
  return prisma.garageMarketplaceService.upsert({
    where: { userId_serviceId: { userId: Number(userId), serviceId: service.id } },
    update: {},
    create: { userId: Number(userId), serviceId: service.id, isActive: false },
  });
};

const reviewOut = (r) => ({
  id: r.id,
  customerName: r.customerName,
  rating: r.rating,
  comment: r.comment,
  createdAt: r.createdAt,
});

const fail = (res, err, fallback) =>
  res.status(err.status || 500).json({ success: false, message: err.status ? err.message : fallback });

// GET /api/marketplace/services/:id/extras
export const getExtras = async (req, res) => {
  try {
    const gs = await garageServiceFor(req.user.id, req.params.id);
    const reviews = await prisma.garageServiceReview.findMany({
      where: { garageServiceId: gs.id },
      orderBy: { createdAt: "desc" },
    });
    res.json({ success: true, data: { gallery: gs.gallery, reviews: reviews.map(reviewOut) } });
  } catch (err) {
    console.error("getExtras:", err.message);
    fail(res, err, "Could not load photos and reviews");
  }
};

// POST /api/marketplace/services/:id/gallery   (form field "images", up to 5 files)
export const addGalleryImages = async (req, res) => {
  try {
    const files = req.files || [];
    if (!files.length) return res.status(400).json({ success: false, message: "Choose at least one photo" });
    const gs = await garageServiceFor(req.user.id, req.params.id);
    const room = MAX_GALLERY - gs.gallery.length;
    if (room <= 0)
      return res.status(400).json({ success: false, message: `You can add up to ${MAX_GALLERY} photos. Remove one first.` });
    if (files.length > room)
      return res.status(400).json({
        success: false,
        message: `Only ${room} more photo${room === 1 ? "" : "s"} can be added (up to ${MAX_GALLERY}).`,
      });

    const urls = [];
    for (const f of files) {
      const { url } = await uploadToR2({
        buffer: f.buffer,
        mimeType: f.mimetype,
        folder: `services/${req.params.id}/gallery/${req.user.id}`,
      });
      urls.push(url);
    }
    const updated = await prisma.garageMarketplaceService.update({
      where: { id: gs.id },
      data: { gallery: [...gs.gallery, ...urls] },
    });
    res.json({ success: true, data: { gallery: updated.gallery } });
  } catch (err) {
    console.error("addGalleryImages:", err.message);
    fail(res, err, "Could not upload the photos");
  }
};

// DELETE /api/marketplace/services/:id/gallery   body { url }
export const removeGalleryImage = async (req, res) => {
  try {
    const url = String(req.body?.url || "");
    const gs = await garageServiceFor(req.user.id, req.params.id);
    const updated = await prisma.garageMarketplaceService.update({
      where: { id: gs.id },
      data: { gallery: gs.gallery.filter((u) => u !== url) },
    });
    res.json({ success: true, data: { gallery: updated.gallery } });
  } catch (err) {
    console.error("removeGalleryImage:", err.message);
    fail(res, err, "Could not remove the photo");
  }
};

// POST /api/marketplace/services/:id/reviews   body { customerName, rating, comment }
export const addReview = async (req, res) => {
  try {
    const customerName = String(req.body?.customerName || "").trim().slice(0, 60);
    const comment = String(req.body?.comment || "").trim().slice(0, 600);
    const rating = Math.round(Number(req.body?.rating));
    if (!customerName) return res.status(400).json({ success: false, message: "Enter the customer's name" });
    if (!comment) return res.status(400).json({ success: false, message: "Enter the review text" });
    if (!(rating >= 1 && rating <= 5))
      return res.status(400).json({ success: false, message: "Rating must be 1 to 5 stars" });

    const gs = await garageServiceFor(req.user.id, req.params.id);
    const count = await prisma.garageServiceReview.count({ where: { garageServiceId: gs.id } });
    if (count >= MAX_REVIEWS)
      return res.status(400).json({ success: false, message: `Up to ${MAX_REVIEWS} reviews per service. Remove one first.` });

    const review = await prisma.garageServiceReview.create({
      data: { garageServiceId: gs.id, customerName, rating, comment },
    });
    res.json({ success: true, data: reviewOut(review) });
  } catch (err) {
    console.error("addReview:", err.message);
    fail(res, err, "Could not save the review");
  }
};

// DELETE /api/marketplace/reviews/:reviewId
export const removeReview = async (req, res) => {
  try {
    const reviewId = Number(req.params.reviewId);
    const review = await prisma.garageServiceReview.findUnique({
      where: { id: reviewId },
      include: { garageService: { select: { userId: true } } },
    });
    // Only the garage that owns the service can remove its reviews
    if (!review || review.garageService.userId !== Number(req.user.id))
      return res.status(404).json({ success: false, message: "Review not found" });
    await prisma.garageServiceReview.delete({ where: { id: reviewId } });
    res.json({ success: true });
  } catch (err) {
    console.error("removeReview:", err.message);
    fail(res, err, "Could not remove the review");
  }
};
