// More photos (up to 5) and customer reviews for one marketplace service.
// Shown on the service page in the Motor Konnect app: photos as a slider at the top,
// reviews as a slider at the bottom.
import { useEffect, useRef, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { FiImage, FiPlus, FiRefreshCw, FiStar, FiTrash2, FiMessageSquare } from "react-icons/fi";
import { tk, btnBase, errText } from "./marketplaceUi";

const API_URL = import.meta.env.VITE_API_BASE_URL ?? "";
const MAX_PHOTOS = 5;
const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });

function Stars({ value, onChange, size = 16 }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onChange}
          onClick={() => onChange?.(n)}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          className={onChange ? "cursor-pointer" : "cursor-default"}
        >
          <FiStar
            size={size}
            className={n <= value ? "fill-amber-400 text-amber-400" : "text-slate-300"}
          />
        </button>
      ))}
    </div>
  );
}

export default function ServiceExtrasPanel({ serviceId, isDark }) {
  const t = tk(isDark);
  const fileRef = useRef(null);
  const [gallery, setGallery] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(""); // "upload" | "review" | url | review id
  const [form, setForm] = useState({ customerName: "", rating: 5, comment: "" });

  const base = `${API_URL}/api/marketplace/services/${encodeURIComponent(serviceId)}`;

  useEffect(() => {
    let off = false;
    setLoading(true);
    axios
      .get(`${base}/extras`, auth())
      .then(({ data }) => {
        if (off) return;
        setGallery(data.data?.gallery || []);
        setReviews(data.data?.reviews || []);
      })
      .catch((e) => !off && toast.error(errText(e, "Could not load photos and reviews")))
      .finally(() => !off && setLoading(false));
    return () => {
      off = true;
    };
  }, [base]);

  const room = MAX_PHOTOS - gallery.length;

  const upload = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    if (files.length > room) {
      toast.error(`You can add ${room} more photo${room === 1 ? "" : "s"} (up to ${MAX_PHOTOS}).`);
      return;
    }
    const fd = new FormData();
    files.forEach((f) => fd.append("images", f));
    setBusy("upload");
    try {
      const { data } = await axios.post(`${base}/gallery`, fd, auth());
      setGallery(data.data?.gallery || []);
      toast.success(files.length > 1 ? "Photos added" : "Photo added");
    } catch (e) {
      toast.error(errText(e, "Could not upload the photos"));
    } finally {
      setBusy("");
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const removePhoto = async (url) => {
    setBusy(url);
    try {
      const { data } = await axios.delete(`${base}/gallery`, { ...auth(), data: { url } });
      setGallery(data.data?.gallery || []);
    } catch (e) {
      toast.error(errText(e, "Could not remove the photo"));
    } finally {
      setBusy("");
    }
  };

  const addReview = async (e) => {
    e.preventDefault();
    if (!form.customerName.trim() || !form.comment.trim()) {
      toast.error("Enter the customer's name and the review");
      return;
    }
    setBusy("review");
    try {
      const { data } = await axios.post(`${base}/reviews`, form, auth());
      setReviews((r) => [data.data, ...r]);
      setForm({ customerName: "", rating: 5, comment: "" });
      toast.success("Review added");
    } catch (e2) {
      toast.error(errText(e2, "Could not save the review"));
    } finally {
      setBusy("");
    }
  };

  const removeReview = async (id) => {
    setBusy(`r${id}`);
    try {
      await axios.delete(`${API_URL}/api/marketplace/reviews/${id}`, auth());
      setReviews((r) => r.filter((x) => x.id !== id));
    } catch (e) {
      toast.error(errText(e, "Could not remove the review"));
    } finally {
      setBusy("");
    }
  };

  const labelCls = `text-[12px] font-black uppercase tracking-[0.15em] ${t.muted}`;
  const inputCls = `w-full rounded-xl border-2 px-3 py-2 text-[14px] font-medium outline-none transition ${t.input}`;

  return (
    <div className={`grid gap-4 border-t-2 pt-4 lg:col-span-2 lg:grid-cols-2 ${t.line}`}>
      {/* photos */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className={`flex items-center gap-1.5 ${labelCls}`}>
            <FiImage size={12} /> More photos ({gallery.length}/{MAX_PHOTOS})
          </p>
          <span className={`text-[12px] ${t.muted}`}>Shown as a slider in the app</span>
        </div>

        {loading ? (
          <div className={`h-24 animate-pulse rounded-xl border-2 ${t.inner}`} />
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {gallery.map((url) => (
              <div key={url} className={`group relative aspect-square overflow-hidden rounded-xl border-2 ${t.line}`}>
                <img src={url} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => removePhoto(url)}
                  disabled={!!busy}
                  aria-label="Remove photo"
                  className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-lg bg-black/60 text-white hover:bg-red-600"
                >
                  {busy === url ? <FiRefreshCw size={12} className="animate-spin" /> : <FiTrash2 size={12} />}
                </button>
              </div>
            ))}
            {room > 0 && (
              <button
                type="button"
                disabled={!!busy}
                onClick={() => fileRef.current?.click()}
                className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed text-[12px] font-bold ${t.line} ${t.muted} hover:opacity-80`}
              >
                {busy === "upload" ? <FiRefreshCw size={16} className="animate-spin" /> : <FiPlus size={18} />}
                {busy === "upload" ? "Uploading" : "Add"}
              </button>
            )}
          </div>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => upload(e.target.files)}
        />
      </div>

      {/* reviews */}
      <div className="space-y-3">
        <p className={`flex items-center gap-1.5 ${labelCls}`}>
          <FiMessageSquare size={12} /> Customer reviews ({reviews.length})
        </p>

        <form onSubmit={addReview} className={`space-y-2 rounded-xl border-2 p-3 ${t.inner}`}>
          <div className="flex flex-wrap items-center gap-2">
            <input
              className={`${inputCls} min-w-0 flex-1`}
              placeholder="Customer name"
              maxLength={60}
              value={form.customerName}
              onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))}
            />
            <Stars value={form.rating} onChange={(rating) => setForm((f) => ({ ...f, rating }))} size={18} />
          </div>
          <textarea
            rows={2}
            maxLength={600}
            className={`${inputCls} resize-none`}
            placeholder="What the customer said…"
            value={form.comment}
            onChange={(e) => setForm((f) => ({ ...f, comment: e.target.value }))}
          />
          <button type="submit" disabled={!!busy} className={`${btnBase} h-9 w-full border-2 ${t.btnGhost}`}>
            {busy === "review" ? <FiRefreshCw size={12} className="animate-spin" /> : <FiPlus size={12} />}
            Add review
          </button>
        </form>

        {!loading && reviews.length > 0 && (
          <ul className="max-h-60 space-y-2 overflow-y-auto pr-1">
            {reviews.map((r) => (
              <li key={r.id} className={`rounded-xl border-2 p-3 ${t.line}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={`truncate text-[14px] font-black ${t.heading}`}>{r.customerName}</span>
                    <Stars value={r.rating} size={12} />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeReview(r.id)}
                    disabled={!!busy}
                    aria-label="Remove review"
                    className="text-slate-400 hover:text-red-600"
                  >
                    {busy === `r${r.id}` ? <FiRefreshCw size={12} className="animate-spin" /> : <FiTrash2 size={14} />}
                  </button>
                </div>
                <p className={`mt-1 text-[14px] ${t.body}`}>{r.comment}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
