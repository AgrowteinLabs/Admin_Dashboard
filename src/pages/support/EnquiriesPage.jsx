import { useCallback, useEffect, useState } from "react";
import { MdSupportAgent, MdEditNote, MdRefresh } from "react-icons/md";
import { toast } from "react-toastify";
import { getEnquiries, updateEnquiry } from "../../api/adminSupportApi";
import { extractErrorMessage } from "../../api/apiClient";
import PageHeader from "../../components/common/PageHeader";
import StatusBadge from "../../components/common/StatusBadge";
import Pagination from "../../components/common/Pagination";
import Modal from "../../components/common/Modal";
import EmptyState from "../../components/common/EmptyState";

const LIMIT = 20;

const EnquiriesPage = () => {
  const [enquiries, setEnquiries] = useState([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);

  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");

  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ status: "open", adminNotes: "" });
  const [saving, setSaving] = useState(false);

  const loadEnquiries = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getEnquiries({
        limit: LIMIT,
        offset,
        status,
        q: q.trim(),
      });
      const list = res?.enquiries || res?.data?.enquiries || res?.data || (Array.isArray(res) ? res : []);
      const count = res?.total ?? res?.pagination?.total ?? res?.data?.total ?? list.length;
      setEnquiries(Array.isArray(list) ? list : []);
      setTotal(Number(count) || 0);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to load enquiries."));
    } finally {
      setLoading(false);
    }
  }, [offset, status, q]);

  useEffect(() => {
    loadEnquiries();
  }, [loadEnquiries]);

  const openManage = (item) => {
    setSelected(item);
    setForm({
      status: item.status || "open",
      adminNotes: item.adminNotes || "",
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await updateEnquiry(selected._id || selected.id, form);
      toast.success("Enquiry updated.");
      setSelected(null);
      loadEnquiries();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to update enquiry."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        icon={<MdSupportAgent aria-hidden="true" />}
        tone="communication"
        title="Support Enquiries"
        subtitle="Review enquiries, update their status, and record follow-up notes."
        actions={
          <button type="button" className="btn btn-secondary" onClick={loadEnquiries}>
            <MdRefresh size={16} /> Refresh
          </button>
        }
      />

      <div className="filter-bar">
        <input
          type="text"
          className="search-input"
          placeholder="Search enquiries..."
          value={q}
          onChange={(e) => {
            setOffset(0);
            setQ(e.target.value);
          }}
        />
        <select
          value={status}
          onChange={(e) => {
            setOffset(0);
            setStatus(e.target.value);
          }}
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      {loading ? (
        <div className="card loading-box">Loading enquiries...</div>
      ) : enquiries.length === 0 ? (
        <EmptyState title="No enquiries found" description="No enquiries match your current filters." />
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>User / Contact</th>
                  <th>Subject / Message</th>
                  <th>Status</th>
                  <th>Admin Notes</th>
                  <th>Created</th>
                  <th style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {enquiries.map((item) => (
                  <tr key={item._id || item.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>
                        {item.userId?.fullName || item.name || item.email || "—"}
                      </div>
                      <div className="text-muted" style={{ fontSize: 12 }}>
                        {item.userId?.email || item.email || item.phoneNumber || ""}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{item.subject || "Enquiry"}</div>
                      <div className="text-muted" style={{ fontSize: 12, maxWidth: 320 }}>
                        {item.message || item.description || "—"}
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={item.status || "open"} />
                    </td>
                    <td className="text-muted" style={{ maxWidth: 220 }}>
                      {item.adminNotes || "—"}
                    </td>
                    <td className="text-muted">
                      {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "—"}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openManage(item)}
                      >
                        <MdEditNote size={15} /> Update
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

      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Update Enquiry"
      >
        <form onSubmit={handleSave} className="form-grid">
          <div className="form-field">
            <label>Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="open">open</option>
              <option value="in_progress">in_progress</option>
              <option value="resolved">resolved</option>
            </select>
          </div>
          <div className="form-field">
            <label>Admin Notes</label>
            <textarea
              rows={4}
              value={form.adminNotes}
              onChange={(e) => setForm({ ...form, adminNotes: e.target.value })}
              placeholder="Internal resolution notes..."
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setSelected(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default EnquiriesPage;
