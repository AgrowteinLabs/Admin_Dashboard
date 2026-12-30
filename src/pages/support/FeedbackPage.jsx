import { useCallback, useEffect, useState } from "react";
import { MdReviews, MdCheck, MdRefresh, MdStar } from "react-icons/md";
import { toast } from "react-toastify";
import { getFeedback, updateFeedback } from "../../api/adminSupportApi";
import { extractErrorMessage } from "../../api/apiClient";
import PageHeader from "../../components/common/PageHeader";
import StatusBadge from "../../components/common/StatusBadge";
import Pagination from "../../components/common/Pagination";
import EmptyState from "../../components/common/EmptyState";

const LIMIT = 20;

const FeedbackPage = () => {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);

  const [status, setStatus] = useState("");
  const [rating, setRating] = useState("");

  const loadFeedback = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getFeedback({
        limit: LIMIT,
        offset,
        status,
        rating,
      });
      const list = res?.feedback || res?.data?.feedback || res?.data || (Array.isArray(res) ? res : []);
      const count = res?.total ?? res?.pagination?.total ?? res?.data?.total ?? list.length;
      setItems(Array.isArray(list) ? list : []);
      setTotal(Number(count) || 0);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to load feedback."));
    } finally {
      setLoading(false);
    }
  }, [offset, status, rating]);

  useEffect(() => {
    loadFeedback();
  }, [loadFeedback]);

  const handleToggleStatus = async (item) => {
    const nextStatus = item.status === "reviewed" ? "new" : "reviewed";
    try {
      await updateFeedback(item._id || item.id, { status: nextStatus });
      toast.success(`Marked as ${nextStatus}.`);
      loadFeedback();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to update feedback status."));
    }
  };

  return (
    <div>
      <PageHeader
        icon={<MdReviews aria-hidden="true" />}
        tone="communication"
        title="User Feedback"
        subtitle="Review user ratings and mark feedback as reviewed."
        actions={
          <button type="button" className="btn btn-secondary" onClick={loadFeedback}>
            <MdRefresh size={16} /> Refresh
          </button>
        }
      />

      <div className="filter-bar">
        <select
          value={status}
          onChange={(e) => {
            setOffset(0);
            setStatus(e.target.value);
          }}
        >
          <option value="">All Statuses</option>
          <option value="new">New</option>
          <option value="reviewed">Reviewed</option>
        </select>
        <select
          value={rating}
          onChange={(e) => {
            setOffset(0);
            setRating(e.target.value);
          }}
        >
          <option value="">All Ratings</option>
          {[5, 4, 3, 2, 1].map((r) => (
            <option key={r} value={r}>
              {r} Star{r > 1 ? "s" : ""}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="card loading-box">Loading feedback...</div>
      ) : items.length === 0 ? (
        <EmptyState title="No feedback found" description="No feedback matches your current filters." />
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Rating</th>
                  <th>Comment</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item._id || item.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>
                        {item.userId?.fullName || item.userId?.email || "User"}
                      </div>
                    </td>
                    <td>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 600 }}>
                        <MdStar size={16} style={{ color: "var(--orange-color)" }} />
                        {item.rating ?? "—"} / 5
                      </span>
                    </td>
                    <td style={{ maxWidth: 360 }}>{item.comment || item.message || "—"}</td>
                    <td>
                      <StatusBadge status={item.status || "new"} />
                    </td>
                    <td className="text-muted">
                      {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "—"}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${
                          item.status === "reviewed" ? "btn-secondary" : "btn-primary"
                        }`}
                        onClick={() => handleToggleStatus(item)}
                      >
                        <MdCheck size={14} />
                        {item.status === "reviewed" ? "Reopen" : "Mark Reviewed"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination offset={offset} limit={LIMIT} total={total} onPageChange={setOffset} />
        </>
      )}
    </div>
  );
};

export default FeedbackPage;
